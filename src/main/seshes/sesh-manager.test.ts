import { EventEmitter } from 'node:events'
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NO_BACKGROUND_WORK, type AgentActivity, type LaunchResult, type OpenSesh, type Sesh } from '../../shared/sesh'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import type { HostTerminalInfo, TerminalMeta } from '../host/protocol'
import type { TerminalExit, TerminalOptions } from '../terminals/terminal'
import { useTempDir } from '../test/temp-dir'
import { until } from '../test/until'
import type { SavedSesh } from '../restore/workspace'
import { SeshManager, type KnownConversation, type LiveNames, type SeshManagerOptions } from './sesh-manager'
import { SeshStore } from './sesh-store'

const tempDir = useTempDir()

/** Stands in for the terminal host: records what was started and closed, and lets a test end a process. */
class FakeTerminals extends EventEmitter<{
  exit: [seshId: string, exit: TerminalExit]
  input: [tabId: string, data: string]
}> {
  readonly started = new Map<string, TerminalOptions & { meta?: TerminalMeta }>()
  readonly closed: string[] = []
  left = false
  failNextStart?: Error

  start(seshId: string, options: TerminalOptions & { meta?: TerminalMeta }): void {
    if (this.failNextStart) throw this.failNextStart
    this.started.set(seshId, options)
  }

  close(seshId: string): void {
    this.closed.push(seshId)
  }

  leave(): void {
    this.left = true
  }

  exit(seshId: string, exit: TerminalExit): void {
    this.emit('exit', seshId, exit)
  }

  type(tabId: string, data: string): void {
    this.emit('input', tabId, data)
  }
}

/** Stands in for the agent's saved conversations. */
class FakeConversations extends EventEmitter<{ changed: [] }> {
  readonly known = new Map<string, KnownConversation>()
  readonly saved = new Set<string>()
  readonly runningElsewhere = new Set<string>()

  find(conversationId: string): KnownConversation | undefined {
    return this.known.get(conversationId)
  }

  exists(conversationId: string): Promise<boolean> {
    return Promise.resolve(this.saved.has(conversationId))
  }

  isRunningElsewhere(conversationId: string): boolean {
    return this.runningElsewhere.has(conversationId)
  }

  onChanged(listener: () => void): void {
    this.on('changed', listener)
  }

  /** The agent saved a conversation, in a folder, maybe with a title. */
  save(conversation: KnownConversation): void {
    this.known.set(conversation.id, conversation)
    this.saved.add(conversation.id)
    this.emit('changed')
  }
}

/** Stands in for the names the user gives running conversations. */
class FakeLiveNames implements LiveNames {
  readonly names = new Map<string, string>()
  listener?: () => void

  nameOf(conversationId: string): string | undefined {
    return this.names.get(conversationId)
  }

  start(listener: () => void): void {
    this.listener ??= listener
  }

  stop(): void {
    this.listener = undefined
  }

  /** The user names a conversation in its running agent. */
  rename(conversationId: string, name: string): void {
    this.names.set(conversationId, name)
    this.listener?.()
  }
}

interface Setup {
  manager: SeshManager
  conversations: FakeConversations
  liveNames: FakeLiveNames
  store: SeshStore
  terminals: FakeTerminals
  changes: OpenSesh[][]
  folder: string
  seshesDir: string
  released: string[]
  admitted: string[]
  options: SeshManagerOptions
}

const managers: SeshManager[] = []
afterEach(() => {
  for (const manager of managers.splice(0)) manager.shutdown()
})

function setup(agent: 'present' | 'missing' = 'present'): Setup {
  const root = mkdtempSync(path.join(tempDir(), `${agent}-`))
  const agentPath = path.join(root, 'bin', 'claude')
  if (agent === 'present') {
    mkdirSync(path.dirname(agentPath), { recursive: true })
    writeFileSync(agentPath, '#!/bin/sh\n')
    chmodSync(agentPath, 0o755)
  }
  const folder = path.join(root, 'work')
  mkdirSync(folder, { recursive: true })
  const store = new SeshStore(path.join(root, 'user-data'), vi.fn())
  const terminals = new FakeTerminals()
  const seshesDir = path.join(root, 'user-data', 'seshes')
  const conversations = new FakeConversations()
  const liveNames = new FakeLiveNames()
  const released: string[] = []
  const admitted: string[] = []
  const options: SeshManagerOptions = {
    store,
    settings: { get: () => DEFAULT_SETTINGS },
    terminals,
    seshesDir,
    conversations,
    liveNames,
    env: { SESH_CLAUDE_PATH: agentPath, CLAUDECODE: '1', PATH: '/usr/bin' },
    shell: (_folder, shellId) => ({
      id: shellId ?? 'sh',
      name: shellId ?? 'sh',
      command: { file: shellId ?? '/bin/sh', args: [] },
      env: { EXTRA: '1' },
      ...(shellId === 'wsl' ? { busyUnknown: true } : {}),
    }),
    openChannel: {
      envFor: (seshId, env) => ({ ...env, SESH_OPEN_TOKEN: `token-${seshId}` }),
      release: (seshId) => released.push(seshId),
      admit: (seshId) => admitted.push(seshId),
    },
  }
  const manager = new SeshManager(options)
  managers.push(manager)
  const changes: OpenSesh[][] = []
  manager.on('changed', (open) => changes.push(open))
  return {
    manager,
    conversations,
    liveNames,
    store,
    terminals,
    changes,
    folder,
    seshesDir,
    released,
    admitted,
    options,
  }
}

/** The file a sesh's agent hooks append their events to. */
function eventsFile(seshesDir: string, seshId: string): string {
  return path.join(seshesDir, seshId, 'conversation-events.jsonl')
}

/** Appends an event, as the sesh's agent hooks do. */
function hook(seshesDir: string, seshId: string, record: object): void {
  appendFileSync(eventsFile(seshesDir, seshId), JSON.stringify(record) + '\n')
}

function activityOf(manager: SeshManager, seshId: string): AgentActivity | undefined {
  return manager.list().find(({ sesh }) => sesh.id === seshId)?.activity
}

function started(result: LaunchResult): string {
  if (result.outcome !== 'opened') throw new Error(result.outcome)
  return result.seshId
}

describe('SeshManager', () => {
  it('starts a sesh: record first, then the agent in the folder with the conversation id', () => {
    const { manager, store, terminals, changes, folder } = setup()
    const seshId = started(manager.start(folder))
    const sesh = store.get(seshId)
    expect(sesh).toMatchObject({ folder, open: true, pastConversationIds: [] })
    const options = terminals.started.get(seshId)
    expect(options?.cwd).toBe(folder)
    expect(options?.command.args).toContain(sesh?.conversationId)
    expect(options?.env.CLAUDECODE).toBeUndefined()
    expect(manager.list()).toEqual([
      {
        sesh,
        status: { state: 'running' },
        terminals: [],
        markdown: [],
        shownTabId: seshId,
        activity: 'idle',
        background: NO_BACKGROUND_WORK,
      },
    ])
    expect(changes).toHaveLength(1)
    expect(manager.runningCount()).toBe(1)
  })

  it('tells the agent what the instructions say for its folder, and writes them again on request', () => {
    const fixture = setup()
    let text = 'first'
    const seen: string[] = []
    const manager = new SeshManager({
      ...fixture.options,
      agentInstructions: (folder) => {
        seen.push(folder)
        return text
      },
    })
    managers.push(manager)
    const seshId = started(manager.start(fixture.folder))
    const file = path.join(fixture.seshesDir, seshId, 'agent-instructions.md')
    expect(readFileSync(file, 'utf8')).toBe('first')
    text = 'second'
    manager.refreshInstructions()
    expect(readFileSync(file, 'utf8')).toBe('second')
    expect(seen).toEqual([fixture.folder, fixture.folder])
  })

  it('refuses a folder that is gone and an agent that is missing, leaving nothing behind', () => {
    const gone = setup()
    const result = gone.manager.start(path.join(gone.folder, 'missing'))
    expect(result).toMatchObject({ outcome: 'problem', problem: { kind: 'folder-unavailable' } })

    const noAgent = setup('missing')
    expect(noAgent.manager.start(noAgent.folder)).toMatchObject({
      outcome: 'problem',
      problem: { kind: 'agent-not-found' },
    })
    for (const { store, changes } of [gone, noAgent]) {
      expect(store.all()).toEqual([])
      expect(changes).toEqual([])
    }
  })

  it('cleans up when the agent cannot be started', () => {
    const { manager, store, terminals, folder, seshesDir } = setup()
    terminals.failNextStart = new Error('spawn failed')
    const result = manager.start(folder)
    expect(result).toMatchObject({ outcome: 'problem', problem: { kind: 'launch-failed' } })
    expect(store.all()).toEqual([])
    expect(existsSync(seshesDir) ? readdirSync(seshesDir) : []).toEqual([])
  })

  it('shows how a conversation ended', () => {
    const { manager, terminals, folder } = setup()
    const quit = started(manager.start(folder))
    const crashed = started(manager.start(folder))
    terminals.exit(quit, { exitCode: 0 })
    terminals.exit(crashed, { exitCode: 0, signal: 9 })
    expect(manager.list().map(({ status }) => status)).toEqual([
      { state: 'ended', exitCode: 0, unexpected: false },
      { state: 'ended', exitCode: 0, unexpected: true },
    ])
    expect(manager.runningCount()).toBe(0)
  })

  it('closes a sesh: ends its terminal and keeps the record, marked closed', () => {
    const { manager, store, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    manager.close(seshId)
    expect(terminals.closed).toEqual([seshId])
    expect(manager.list()).toEqual([])
    expect(store.get(seshId)?.open).toBe(false)
    terminals.exit(seshId, { exitCode: 1 })
    expect(manager.list()).toEqual([])
  })

  it('follows a new conversation in the same terminal', () => {
    const { manager, store, folder, seshesDir } = setup()
    const seshId = started(manager.start(folder))
    const first = store.get(seshId)?.conversationId
    const eventsFile = path.join(seshesDir, seshId, 'conversation-events.jsonl')
    writeFileSync(
      eventsFile,
      JSON.stringify({ session_id: 'c2', hook_event_name: 'SessionStart', source: 'clear' }) + '\n',
    )
    manager.close(seshId)
    expect(store.get(seshId)).toMatchObject({ conversationId: 'c2', pastConversationIds: [first] })
  })

  describe('agent activity', () => {
    it('follows the turns of the agent until the user looks', async () => {
      const { manager, folder, seshesDir } = setup()
      const seshId = started(manager.start(folder))
      hook(seshesDir, seshId, { hook_event_name: 'UserPromptSubmit' })
      await until(() => activityOf(manager, seshId) === 'working')
      hook(seshesDir, seshId, { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })
      await until(() => activityOf(manager, seshId) === 'question')
      manager.markSeen(seshId)
      expect(activityOf(manager, seshId)).toBe('question')
      hook(seshesDir, seshId, { hook_event_name: 'PostToolUse' })
      hook(seshesDir, seshId, { hook_event_name: 'Stop' })
      await until(() => activityOf(manager, seshId) === 'done')
      expect(manager.list()[0]?.activity).toBe('done')
      manager.markSeen(seshId)
      expect(activityOf(manager, seshId)).toBe('idle')
    })

    it('sees a finished turn at once while the user looks at the sesh', async () => {
      const { manager, folder, seshesDir, options } = setup()
      options.isLookingAt = () => true
      const seshId = started(manager.start(folder))
      hook(seshesDir, seshId, { hook_event_name: 'UserPromptSubmit' })
      await until(() => activityOf(manager, seshId) === 'working')
      hook(seshesDir, seshId, { hook_event_name: 'Stop' })
      await until(() => manager.list()[0]?.activity === 'idle')
    })

    it('stops working when the user interrupts from the conversation, not from a terminal', async () => {
      const { manager, folder, seshesDir, terminals } = setup()
      const seshId = started(manager.start(folder))
      hook(seshesDir, seshId, { hook_event_name: 'UserPromptSubmit' })
      await until(() => activityOf(manager, seshId) === 'working')
      terminals.type(`${seshId}/t1`, '\x1b')
      expect(activityOf(manager, seshId)).toBe('working')
      terminals.type(seshId, '\x1b')
      expect(activityOf(manager, seshId)).toBe('idle')

      // A tool event written before the interrupt but read after it, then the next message.
      hook(seshesDir, seshId, { hook_event_name: 'PostToolUse' })
      hook(seshesDir, seshId, { hook_event_name: 'Notification', notification_type: 'permission_prompt' })
      await until(() => activityOf(manager, seshId) === 'question')
      terminals.type(seshId, '\r')
      expect(activityOf(manager, seshId)).toBe('working')
    })

    it('needs the user once per finished turn, question or unexpected end, not when quitting', async () => {
      const { manager, folder, seshesDir, terminals } = setup()
      const attention: string[] = []
      manager.on('attention', (_seshId, { kind }) => attention.push(kind))
      const seshId = started(manager.start(folder))
      hook(seshesDir, seshId, { hook_event_name: 'UserPromptSubmit' })
      hook(seshesDir, seshId, { hook_event_name: 'PermissionRequest' })
      hook(seshesDir, seshId, { hook_event_name: 'Notification', notification_type: 'permission_prompt' })
      hook(seshesDir, seshId, { hook_event_name: 'PostToolUse' })
      hook(seshesDir, seshId, { hook_event_name: 'Stop' })
      await until(() => activityOf(manager, seshId) === 'done')
      expect(attention).toEqual(['permission', 'done'])

      terminals.exit(seshId, { exitCode: 1 })
      expect(attention).toEqual(['permission', 'done', 'ended'])
      const other = started(manager.start(folder))
      manager.shutdown()
      terminals.exit(other, { exitCode: 1 })
      expect(attention).toHaveLength(3)
    })

    it("keeps a sesh's Do not disturb with it, and removes it again", () => {
      const { manager, folder, store } = setup()
      const seshId = started(manager.start(folder))
      const period = { since: 1000, until: 2000 }
      manager.setDoNotDisturb(seshId, period)
      expect(store.get(seshId)?.doNotDisturb).toEqual(period)
      expect(manager.list()[0]?.sesh.doNotDisturb).toEqual(period)
      expect(manager.withDoNotDisturb().map(({ id }) => id)).toEqual([seshId])
      manager.setDoNotDisturb(seshId, undefined)
      expect(store.get(seshId)).not.toHaveProperty('doNotDisturb')
      expect(manager.withDoNotDisturb()).toEqual([])
    })

    it('keeps the choice to keep the PC awake with the sesh', () => {
      const { manager, folder, store } = setup()
      const seshId = started(manager.start(folder))
      manager.setKeepAwake(seshId, true)
      expect(store.get(seshId)?.keepAwake).toBe(true)
      expect(manager.list()[0]?.sesh.keepAwake).toBe(true)
      manager.setKeepAwake(seshId, false)
      expect(store.get(seshId)?.keepAwake).toBe(false)
    })

    describe('declared waits', () => {
      const inAnHour = (): { until: number; startedAt: number; reason: string } => ({
        until: Date.now() + 3_600_000,
        startedAt: Date.now(),
        reason: 'CI run',
      })

      it('keeps a wait with the sesh, shows it with the background work, and ends it when asked', () => {
        const { manager, folder, store, changes } = setup()
        const seshId = started(manager.start(folder))
        const wait = inAnHour()
        expect(manager.declareWait(seshId, wait)).toBe(true)
        expect(store.get(seshId)?.wait).toEqual(wait)
        expect(changes.at(-1)?.[0]?.background.wait).toEqual(wait)
        const next = { ...inAnHour(), reason: 'deploy' }
        manager.declareWait(seshId, next)
        expect(store.get(seshId)?.wait).toEqual(next)
        expect(manager.endWait(seshId)).toBe(true)
        expect(store.get(seshId)?.wait).toBeUndefined()
        expect(changes.at(-1)?.[0]?.background.wait).toBeUndefined()
        expect(manager.endWait(seshId)).toBe(false)
      })

      it('ends a wait when its time is up', () => {
        vi.useFakeTimers()
        try {
          const { manager, folder, store } = setup()
          const seshId = started(manager.start(folder))
          manager.declareWait(seshId, { until: Date.now() + 60_000, startedAt: Date.now() })
          vi.advanceTimersByTime(59_000)
          expect(store.get(seshId)?.wait).toBeDefined()
          vi.advanceTimersByTime(1_000)
          expect(store.get(seshId)?.wait).toBeUndefined()
        } finally {
          vi.useRealTimers()
        }
      })

      it('ends a wait when the conversation ends or the sesh closes, and takes none while it is not running', () => {
        const { manager, folder, store, terminals } = setup()
        const ended = started(manager.start(folder))
        manager.declareWait(ended, inAnHour())
        terminals.exit(ended, { exitCode: 0 })
        expect(store.get(ended)?.wait).toBeUndefined()
        expect(manager.declareWait(ended, inAnHour())).toBe(false)
        expect(store.get(ended)?.wait).toBeUndefined()

        const closed = started(manager.start(folder))
        manager.declareWait(closed, inAnHour())
        manager.close(closed)
        expect(store.get(closed)?.wait).toBeUndefined()
      })

      it('ends a wait when the conversation stops with its host', () => {
        const { manager, folder, store, terminals } = setup()
        const seshId = started(manager.start(folder))
        manager.declareWait(seshId, inAnHour())
        terminals.exit(seshId, { exitCode: -1, hostLost: true })
        expect(store.get(seshId)?.wait).toBeUndefined()
      })
    })

    describe('background work', () => {
      const tasks = [
        { id: 'a1', type: 'subagent', status: 'running', description: 'Review' },
        { id: 'a2', type: 'subagent', status: 'running', description: 'Search' },
        { id: 'b1', type: 'shell', status: 'running', description: 'npm test', command: 'npm test' },
        { id: 'm1', type: 'memory save', status: 'running', description: 'Saving' },
      ]
      const backgroundOf = (manager: SeshManager) => manager.list()[0]?.background

      it('counts what a finished turn left running, until each helper agent stops', async () => {
        const { manager, folder, seshesDir } = setup()
        const seshId = started(manager.start(folder))
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.agents === 2)
        expect(backgroundOf(manager)).toMatchObject({ agents: 2, commands: 1, other: 0 })

        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a1' })
        await until(() => backgroundOf(manager)?.agents === 1)
        // A helper agent working in the foreground, or one stopping twice, takes nothing off.
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'f1' })
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a1' })
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a2' })
        await until(() => backgroundOf(manager)?.agents === 0)
        expect(backgroundOf(manager)).toMatchObject({ agents: 0, commands: 1, other: 0 })

        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: [] })
        await until(() => backgroundOf(manager)?.commands === 0)
      })

      it('is cleared by a new conversation and by the end of one, not by compacting', async () => {
        const { manager, folder, seshesDir, terminals } = setup()
        const seshId = started(manager.start(folder))
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.agents === 2)
        hook(seshesDir, seshId, { hook_event_name: 'SessionStart', source: 'compact' })
        hook(seshesDir, seshId, { hook_event_name: 'SessionStart', source: 'clear' })
        await until(() => backgroundOf(manager)?.agents === 0)

        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.agents === 2)
        terminals.exit(seshId, { exitCode: 0 })
        expect(backgroundOf(manager)).toEqual(NO_BACKGROUND_WORK)
      })

      it('stops counting a background command once its shell has ended', async () => {
        const fixture = setup()
        let shells = 1
        fixture.options.shellsRunning = () => Promise.resolve(shells)
        fixture.options.shellCheckMs = 10
        const { manager, folder, seshesDir } = fixture
        const seshId = started(manager.start(folder))
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.commands === 1)
        shells = 0
        await until(() => backgroundOf(manager)?.commands === 0)
        expect(backgroundOf(manager)?.agents).toBe(2)

        // A helper agent stopping keeps the count of shells; a new list counts them again.
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a1' })
        await until(() => backgroundOf(manager)?.agents === 1)
        expect(backgroundOf(manager)?.commands).toBe(0)
        shells = 1
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.agents === 2 && backgroundOf(manager)?.commands === 1)
      })

      it("ignores a helper's work while the agent is free, and goes back to free once its question is answered", async () => {
        const { manager, folder, seshesDir, terminals } = setup()
        const seshId = started(manager.start(folder))
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => backgroundOf(manager)?.agents === 2)
        hook(seshesDir, seshId, { hook_event_name: 'PreToolUse', tool_name: 'Bash', agent_id: 'a1' })
        hook(seshesDir, seshId, { hook_event_name: 'PermissionRequest', tool_name: 'Bash', agent_id: 'a1' })
        await until(() => activityOf(manager, seshId) === 'question')
        terminals.type(seshId, '\r')
        expect(activityOf(manager, seshId)).toBe('done')

        // Answered with a number key, which sends no Enter: the helper's tool running ends the question.
        hook(seshesDir, seshId, { hook_event_name: 'PermissionRequest', tool_name: 'Bash', agent_id: 'a1' })
        await until(() => activityOf(manager, seshId) === 'question')
        terminals.type(seshId, '1')
        hook(seshesDir, seshId, { hook_event_name: 'PostToolUse', tool_name: 'Bash', agent_id: 'a1' })
        await until(() => activityOf(manager, seshId) === 'done')
      })

      it('needs nothing from the user when background work ends, and shows only when nothing else does', async () => {
        const { manager, folder, seshesDir } = setup()
        const attention: string[] = []
        manager.on('attention', (_id, { kind }) => attention.push(kind))
        const seshId = started(manager.start(folder))
        hook(seshesDir, seshId, { hook_event_name: 'Stop', background_tasks: tasks })
        await until(() => activityOf(manager, seshId) === 'done')
        expect(attention).toEqual(['done'])
        manager.markSeen(seshId)
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a1' })
        await until(() => backgroundOf(manager)?.agents === 1)
        hook(seshesDir, seshId, { hook_event_name: 'SubagentStop', agent_id: 'a2' })
        await until(() => backgroundOf(manager)?.agents === 0)
        expect(attention).toEqual(['done'])
      })
    })

    it('is idle once the conversation ends', async () => {
      const { manager, folder, seshesDir, terminals } = setup()
      const seshId = started(manager.start(folder))
      hook(seshesDir, seshId, { hook_event_name: 'UserPromptSubmit' })
      await until(() => activityOf(manager, seshId) === 'working')
      terminals.exit(seshId, { exitCode: 0 })
      expect(activityOf(manager, seshId)).toBe('idle')
    })
  })

  it('opens nothing by itself, and marks every sesh closed when restoring nothing', async () => {
    const root = tempDir()
    const userData = path.join(root, 'user-data')
    const earlier: Sesh = {
      id: 'old',
      folder: root,
      conversationId: 'c1',
      pastConversationIds: [],
      createdAt: '',
      lastActiveAt: '',
      open: true,
    }
    new SeshStore(userData, vi.fn()).add(earlier)
    const store = new SeshStore(userData, vi.fn())
    const manager = new SeshManager({
      store,
      settings: { get: () => DEFAULT_SETTINGS },
      terminals: new FakeTerminals(),
      seshesDir: path.join(userData, 'seshes'),
      conversations: new FakeConversations(),
      liveNames: new FakeLiveNames(),
      env: {},
      shell: (_folder, shellId) => ({
        id: shellId ?? 'sh',
        name: shellId ?? 'sh',
        command: { file: shellId ?? '/bin/sh', args: [] },
        env: { EXTRA: '1' },
      }),
    })
    managers.push(manager)
    expect(manager.list()).toEqual([])
    expect(store.get('old')?.open).toBe(true)
    await manager.restore([], [], false)
    expect(store.get('old')?.open).toBe(false)
  })
})

describe('SeshManager terminals', () => {
  it('opens terminals in the folder as new tabs and shows each, numbered from 1', () => {
    const { manager, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    const first = manager.openTerminal(seshId)
    expect(first).toBe(`${seshId}/t1`)
    expect(terminals.started.get(first)).toMatchObject({ command: { file: '/bin/sh' }, cwd: folder })
    expect(terminals.started.get(first)?.env.CLAUDECODE).toBeUndefined()
    expect(terminals.started.get(first)?.env.EXTRA).toBe('1')
    const second = manager.openTerminal(seshId, '/bin/zsh')
    expect(terminals.started.get(second)?.command.file).toBe('/bin/zsh')
    expect(manager.list()[0]).toMatchObject({
      terminals: [
        { id: first, number: 1, shell: 'sh' },
        { id: second, number: 2, shell: '/bin/zsh' },
      ],
      shownTabId: second,
    })
    expect(manager.hasTab(first) && manager.hasTab(seshId)).toBe(true)
    expect(manager.hasTab(`${seshId}/t9`)).toBe(false)
  })

  it('remembers the shown tab, and shows the conversation when the shown terminal closes', () => {
    const { manager, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    const first = manager.openTerminal(seshId)
    const second = manager.openTerminal(seshId)
    manager.showTab(first)
    expect(manager.shownTabOf(seshId)).toBe(first)
    manager.closeTerminal(second)
    expect(manager.shownTabOf(seshId)).toBe(first)
    manager.closeTerminal(first)
    expect(terminals.closed).toEqual([second, first])
    expect(manager.list()[0]).toMatchObject({ terminals: [], shownTabId: seshId })
  })

  it("lets the agent and the sesh's terminals open pages in the sesh until it closes", () => {
    const { manager, terminals, folder, released } = setup()
    const seshId = started(manager.start(folder))
    const terminal = manager.openTerminal(seshId)
    expect(terminals.started.get(seshId)?.env.SESH_OPEN_TOKEN).toBe(`token-${seshId}`)
    expect(terminals.started.get(terminal)?.env).toMatchObject({ SESH_OPEN_TOKEN: `token-${seshId}`, EXTRA: '1' })
    manager.close(seshId)
    expect(released).toEqual([seshId])
  })

  it("passes on that a shell's commands cannot be seen", () => {
    const { manager, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    expect(terminals.started.get(manager.openTerminal(seshId))?.busyUnknown).toBeUndefined()
    expect(terminals.started.get(manager.openTerminal(seshId, 'wsl'))?.busyUnknown).toBe(true)
  })

  it('does not reuse a number while the sesh is open', () => {
    const { manager, folder } = setup()
    const seshId = started(manager.start(folder))
    manager.closeTerminal(manager.openTerminal(seshId))
    expect(manager.openTerminal(seshId)).toBe(`${seshId}/t2`)
  })

  it('closes a tab when its shell exits, leaving the conversation running', () => {
    const { manager, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    const tabId = manager.openTerminal(seshId)
    terminals.exit(tabId, { exitCode: 0 })
    expect(manager.list()[0]).toMatchObject({ status: { state: 'running' }, terminals: [], shownTabId: seshId })
  })

  it('ends the terminals with the sesh, and a reopened sesh has none', async () => {
    const { manager, terminals, conversations, store, folder } = setup()
    const seshId = started(manager.start(folder))
    const tabId = manager.openTerminal(seshId)
    manager.close(seshId)
    expect(terminals.closed).toEqual([tabId, seshId])
    conversations.save({ id: store.get(seshId)?.conversationId ?? '', folder })
    started(await manager.reopen(seshId, false))
    expect(manager.list()[0]).toMatchObject({ terminals: [], shownTabId: seshId })
    expect(manager.openTerminal(seshId)).toBe(`${seshId}/t1`)
  })
})

describe('SeshManager Markdown tabs', () => {
  it('opens Markdown files as tabs after the terminals, shows each and numbers them from 1', () => {
    const { manager, folder } = setup()
    const seshId = started(manager.start(folder))
    const terminal = manager.openTerminal(seshId)
    const plan = path.join(folder, 'plan.md')
    expect(manager.openMarkdown(seshId, plan)).toBe(`${seshId}/m1`)
    expect(manager.openMarkdown(seshId, path.join(folder, 'notes.md'))).toBe(`${seshId}/m2`)
    expect(manager.list()[0]).toMatchObject({
      terminals: [{ id: terminal }],
      markdown: [
        { id: `${seshId}/m1`, number: 1, path: plan, name: 'plan.md' },
        { id: `${seshId}/m2`, number: 2, name: 'notes.md' },
      ],
      shownTabId: `${seshId}/m2`,
    })
    expect(manager.hasTab(`${seshId}/m1`)).toBe(true)
    expect(manager.markdownTab(`${seshId}/m1`)?.path).toBe(plan)
    expect(manager.folderOf(seshId)).toBe(folder)
    expect(manager.markdownPlace(`${seshId}/m1`)).toEqual({ file: plan, seshFolder: folder })
    expect(manager.markdownPlace(`${seshId}/m9`)).toBeUndefined()
  })

  it('shows the tab of a file that is open already instead of opening it twice', () => {
    const { manager, folder } = setup()
    const seshId = started(manager.start(folder))
    const plan = path.join(folder, 'plan.md')
    manager.openMarkdown(seshId, plan)
    manager.showTab(seshId)
    const again = process.platform === 'linux' ? plan : plan.toUpperCase()
    expect(manager.openMarkdown(seshId, again)).toBe(`${seshId}/m1`)
    expect(manager.shownTabOf(seshId)).toBe(`${seshId}/m1`)
    expect(manager.list()[0]?.markdown).toHaveLength(1)
  })

  it('closes a Markdown tab without ending anything, never reusing its number', () => {
    const { manager, terminals, folder } = setup()
    const seshId = started(manager.start(folder))
    const tabId = manager.openMarkdown(seshId, path.join(folder, 'plan.md'))
    manager.closeMarkdown(tabId)
    expect(terminals.closed).toEqual([])
    expect(manager.list()[0]).toMatchObject({ markdown: [], shownTabId: seshId, activity: 'idle' })
    expect(manager.openMarkdown(seshId, path.join(folder, 'plan.md'))).toBe(`${seshId}/m2`)
  })

  it('drops Markdown tabs with the sesh', async () => {
    const { manager, folder, conversations } = setup()
    const seshId = started(manager.start(folder))
    manager.openMarkdown(seshId, path.join(folder, 'plan.md'))
    manager.close(seshId)
    conversations.saved.add(manager.all()[0]?.conversationId ?? '')
    await manager.reopen(seshId, false)
    expect(manager.list()[0]).toMatchObject({ markdown: [], shownTabId: seshId, activity: 'idle' })
  })
})

describe('SeshManager reopening and adopting', () => {
  function closedSesh(fixture: Setup): Sesh {
    const seshId = started(fixture.manager.start(fixture.folder))
    fixture.manager.close(seshId)
    const sesh = fixture.store.get(seshId)
    if (!sesh) throw new Error('no record')
    fixture.conversations.saved.add(sesh.conversationId)
    fixture.terminals.started.clear()
    return sesh
  }

  it('reopens a closed sesh, resuming the conversation it holds now', async () => {
    const fixture = setup()
    const sesh = closedSesh(fixture)
    fixture.store.update(sesh.id, (s) => ({ ...s, conversationId: 'c2', pastConversationIds: [s.conversationId] }))
    fixture.conversations.saved.add('c2')

    expect(await fixture.manager.reopen(sesh.id, false)).toEqual({ outcome: 'opened', seshId: sesh.id })
    const options = fixture.terminals.started.get(sesh.id)
    expect(options?.cwd).toBe(fixture.folder)
    expect(options?.command.args).toEqual(expect.arrayContaining(['--resume', 'c2']))
    expect(fixture.store.get(sesh.id)?.open).toBe(true)
    // Reopening counts as activity, so the sesh goes to the top of the Active section.
    expect(Date.parse(fixture.store.get(sesh.id)?.openedAt ?? '')).toBeGreaterThan(Date.now() - 60_000)
    expect(fixture.manager.statusOf(sesh.id)).toEqual({ state: 'running' })
    expect(fixture.store.all()).toHaveLength(1)
  })

  it('leaves an open sesh as it is', async () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    fixture.terminals.started.clear()
    expect(await fixture.manager.reopen(seshId, false)).toEqual({ outcome: 'opened', seshId })
    expect(fixture.terminals.started.size).toBe(0)
  })

  it('says when the folder of a sesh is gone, keeping it closed and opening nothing', async () => {
    const fixture = setup()
    const sesh = closedSesh(fixture)
    fixture.store.update(sesh.id, (s) => ({ ...s, folder: path.join(fixture.folder, 'deleted') }))
    expect(await fixture.manager.reopen(sesh.id, false)).toMatchObject({
      outcome: 'problem',
      problem: { kind: 'folder-unavailable' },
    })
    expect(fixture.terminals.started.size).toBe(0)
    expect(fixture.manager.list()).toEqual([])
    expect(fixture.store.get(sesh.id)?.open).toBe(false)
  })

  it('reopens a sesh whose conversation the agent does not keep with that conversation started afresh', async () => {
    const fixture = setup()
    const sesh = closedSesh(fixture)
    fixture.conversations.saved.clear()
    fixture.conversations.runningElsewhere.add(sesh.conversationId)
    expect(await fixture.manager.reopen(sesh.id, false)).toEqual({ outcome: 'opened', seshId: sesh.id })
    expect(fixture.terminals.started.get(sesh.id)?.command.args).toEqual(
      expect.arrayContaining(['--session-id', sesh.conversationId]),
    )
  })

  it('takes the title of the conversation it holds from the saved conversations', () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.changes.length = 0
    fixture.conversations.save({ id: conversationId, folder: fixture.folder, title: 'Ticket 4821 refund' })
    expect(fixture.store.get(seshId)?.title).toBe('Ticket 4821 refund')
    expect(fixture.changes).toHaveLength(1)
    fixture.conversations.emit('changed')
    expect(fixture.changes).toHaveLength(1)
  })

  it('takes a name the user gives the running conversation at once, before the agent saves it', () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.changes.length = 0
    fixture.liveNames.rename(conversationId, 'Release notes')
    expect(fixture.store.get(seshId)).toMatchObject({ title: 'Release notes', titleGiven: true })
    expect(fixture.changes).toHaveLength(1)
  })

  it('takes the live name over a saved title, and a saved title the user gave over one the agent made up', () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.conversations.save({ id: conversationId, folder: fixture.folder, title: 'Nightly export failure' })
    expect(fixture.store.get(seshId)).toMatchObject({ title: 'Nightly export failure' })
    expect(fixture.store.get(seshId)?.titleGiven).toBeUndefined()

    fixture.conversations.save({ id: conversationId, folder: fixture.folder, title: 'Export bug', titleGiven: true })
    expect(fixture.store.get(seshId)).toMatchObject({ title: 'Export bug', titleGiven: true })

    fixture.liveNames.rename(conversationId, 'Export bug 512')
    expect(fixture.store.get(seshId)).toMatchObject({ title: 'Export bug 512', titleGiven: true })
  })

  it('never puts a title the agent made up over a name the user gave', () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.liveNames.rename(conversationId, 'Release notes')
    fixture.liveNames.names.clear()
    fixture.conversations.save({ id: conversationId, folder: fixture.folder, title: 'Writing release notes' })
    expect(fixture.store.get(seshId)).toMatchObject({ title: 'Release notes', titleGiven: true })
  })

  it('watches for live names while a sesh is open, and stops when the last one closes', () => {
    const fixture = setup()
    const first = started(fixture.manager.start(fixture.folder))
    const second = started(fixture.manager.start(fixture.folder))
    expect(fixture.liveNames.listener).toBeDefined()
    fixture.manager.close(first)
    expect(fixture.liveNames.listener).toBeDefined()
    fixture.manager.close(second)
    expect(fixture.liveNames.listener).toBeUndefined()
  })

  it('asks first when the conversation runs outside sesh, and goes ahead when forced', async () => {
    const fixture = setup()
    const sesh = closedSesh(fixture)
    fixture.conversations.runningElsewhere.add(sesh.conversationId)
    expect(await fixture.manager.reopen(sesh.id, false)).toEqual({ outcome: 'in-use-elsewhere' })
    expect(fixture.terminals.started.size).toBe(0)
    expect(await fixture.manager.reopen(sesh.id, true)).toEqual({ outcome: 'opened', seshId: sesh.id })
  })

  it('adopts a conversation into a new sesh in its folder, saved only once it runs', async () => {
    const fixture = setup()
    fixture.conversations.save({ id: 'outside', folder: fixture.folder, title: 'Refund' })
    fixture.terminals.failNextStart = new Error('spawn failed')
    expect(await fixture.manager.adopt('outside', false)).toMatchObject({ outcome: 'problem' })
    expect(fixture.store.all()).toEqual([])

    fixture.terminals.failNextStart = undefined
    const result = await fixture.manager.adopt('outside', false)
    if (result.outcome !== 'opened') throw new Error(result.outcome)
    expect(fixture.store.get(result.seshId)).toMatchObject({
      folder: fixture.folder,
      title: 'Refund',
      conversationId: 'outside',
      pastConversationIds: [],
      open: true,
    })
    expect(fixture.terminals.started.get(result.seshId)?.command.args).toEqual(
      expect.arrayContaining(['--resume', 'outside']),
    )
  })

  it('reopens the sesh that holds a conversation instead of adopting it twice', async () => {
    const fixture = setup()
    const sesh = closedSesh(fixture)
    fixture.store.update(sesh.id, (s) => ({ ...s, conversationId: 'c2', pastConversationIds: [s.conversationId] }))
    fixture.conversations.saved.add('c2')
    const result = await fixture.manager.adopt(sesh.conversationId, false)
    expect(result).toEqual({ outcome: 'opened', seshId: sesh.id })
    expect(fixture.store.all()).toHaveLength(1)
  })

  it('says when a conversation to adopt is no longer on the machine, and asks when it runs elsewhere', async () => {
    const fixture = setup()
    expect(await fixture.manager.adopt('unknown', false)).toMatchObject({
      outcome: 'problem',
      problem: { kind: 'conversation-missing' },
    })
    fixture.conversations.save({ id: 'busy', folder: fixture.folder })
    fixture.conversations.runningElsewhere.add('busy')
    expect(await fixture.manager.adopt('busy', false)).toEqual({ outcome: 'in-use-elsewhere' })
    expect(fixture.store.all()).toEqual([])
  })
})

describe('SeshManager resuming an ended conversation', () => {
  function endedSesh(fixture: Setup): { seshId: string; conversationId: string } {
    const seshId = started(fixture.manager.start(fixture.folder))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.terminals.exit(seshId, { exitCode: 0 })
    fixture.conversations.saved.add(conversationId)
    return { seshId, conversationId }
  }

  it('resumes it in place, keeping the other tabs, and counts the new run', async () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    const terminal = fixture.manager.openTerminal(seshId)
    const file = fixture.manager.openMarkdown(seshId, path.join(fixture.folder, 'plan.md'))
    const conversationId = fixture.store.get(seshId)?.conversationId ?? 'missing'
    fixture.terminals.exit(seshId, { exitCode: 0 })
    fixture.conversations.saved.add(conversationId)
    fixture.terminals.started.clear()

    expect(await fixture.manager.resume(seshId)).toBeNull()
    expect(fixture.terminals.started.get(seshId)?.command.args).toEqual(
      expect.arrayContaining(['--resume', conversationId]),
    )
    expect(fixture.terminals.closed).toEqual([])
    expect(fixture.manager.list()[0]).toMatchObject({
      status: { state: 'running' },
      terminals: [{ id: terminal }],
      markdown: [{ id: file }],
      shownTabId: file,
      conversationRun: 1,
    })
    expect(fixture.manager.openTerminal(seshId)).toBe(`${seshId}/t2`)
  })

  it('starts the conversation afresh under the same id when the agent does not keep it', async () => {
    const fixture = setup()
    const { seshId, conversationId } = endedSesh(fixture)
    fixture.conversations.saved.clear()
    expect(await fixture.manager.resume(seshId)).toBeNull()
    expect(fixture.terminals.started.get(seshId)?.command.args).toEqual(
      expect.arrayContaining(['--session-id', conversationId]),
    )
  })

  it('says when the conversation runs outside sesh, leaving the sesh ended', async () => {
    const fixture = setup()
    const { seshId, conversationId } = endedSesh(fixture)
    fixture.conversations.runningElsewhere.add(conversationId)
    fixture.terminals.started.clear()
    expect(await fixture.manager.resume(seshId)).toMatch(/outside sesh/)
    expect(fixture.terminals.started.size).toBe(0)
    expect(fixture.manager.statusOf(seshId)).toMatchObject({ state: 'ended' })
  })

  it('says when the agent cannot start, keeping the sesh open and able to open pages', async () => {
    const fixture = setup()
    const { seshId } = endedSesh(fixture)
    const terminal = fixture.manager.openTerminal(seshId)
    fixture.terminals.failNextStart = new Error('no pty')
    expect(await fixture.manager.resume(seshId)).toMatch(/no pty/)
    expect(fixture.released).toEqual([])
    expect(fixture.manager.list()[0]).toMatchObject({ status: { state: 'ended' }, terminals: [{ id: terminal }] })
  })

  it('leaves a running sesh as it is', async () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    fixture.terminals.started.clear()
    expect(await fixture.manager.resume(seshId)).toBeNull()
    expect(fixture.terminals.started.size).toBe(0)
  })
})

describe('SeshManager colours and panel', () => {
  const colourOf = (fixture: Setup, seshId: string): number | undefined => fixture.store.get(seshId)?.colour

  it('gives each new and adopted sesh a colour no open sesh has', async () => {
    const fixture = setup()
    const first = started(fixture.manager.start(fixture.folder))
    const second = started(fixture.manager.start(fixture.folder))
    fixture.conversations.save({ id: 'outside', folder: fixture.folder })
    const adopted = started(await fixture.manager.adopt('outside', false))
    expect([first, second, adopted].map((id) => colourOf(fixture, id))).toEqual([0, 1, 2])
  })

  it('keeps its colour on reopen, unless an open sesh has taken it', async () => {
    const fixture = setup()
    const a = started(fixture.manager.start(fixture.folder))
    const b = started(fixture.manager.start(fixture.folder))
    fixture.manager.close(a)
    fixture.manager.close(b)
    for (const id of [a, b]) fixture.conversations.saved.add(fixture.store.get(id)?.conversationId ?? '')

    expect(await fixture.manager.reopen(b, false)).toMatchObject({ outcome: 'opened' })
    expect(colourOf(fixture, b)).toBe(1)

    const c = started(fixture.manager.start(fixture.folder))
    expect(colourOf(fixture, c)).toBe(0)
    expect(await fixture.manager.reopen(a, false)).toMatchObject({ outcome: 'opened' })
    expect(colourOf(fixture, a)).toBe(2)
  })

  it('gives a record from before colours one when it is opened', async () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    fixture.manager.close(seshId)
    fixture.store.update(seshId, ({ colour: _colour, ...rest }) => rest)
    fixture.conversations.saved.add(fixture.store.get(seshId)?.conversationId ?? '')
    expect(colourOf(fixture, seshId)).toBeUndefined()
    await fixture.manager.reopen(seshId, false)
    expect(colourOf(fixture, seshId)).toBe(0)
  })
})

describe('SeshManager restoring', () => {
  /** Seshes left open as after a crash: their records stay marked open and nothing runs. */
  function leftOpen(fixture: Setup, count: 1 | 2 | 3): [Sesh, Sesh, Sesh] {
    const seshes = Array.from({ length: count }, () =>
      fixture.store.get(started(fixture.manager.start(fixture.folder))),
    )
    fixture.manager.shutdown()
    const restarted = new SeshManager(fixture.options)
    managers.push(restarted)
    fixture.manager = restarted
    fixture.terminals.started.clear()
    // Only as many as `count` are there; the type lets a test name up to three.
    return seshes.map((sesh) => {
      if (!sesh) throw new Error('no record')
      return sesh
    }) as [Sesh, Sesh, Sesh]
  }

  function saved(sesh: Sesh, change: Partial<SavedSesh> = {}): SavedSesh {
    return {
      id: sesh.id,
      conversationId: sesh.conversationId,
      kept: true,
      ended: false,
      shownTab: 'conversation',
      terminals: [],
      markdown: [],
      ...change,
    }
  }

  it('opens the seshes left open in the saved order, then any others, resuming kept conversations', async () => {
    const fixture = setup()
    const [a, b, c] = leftOpen(fixture, 3)
    for (const sesh of [a, b, c]) fixture.conversations.saved.add(sesh.conversationId)

    await fixture.manager.restore([saved(c), saved(a)])

    expect(fixture.manager.list().map(({ sesh }) => sesh.id)).toEqual([c.id, a.id, b.id])
    expect(fixture.terminals.started.get(a.id)?.command.args).toEqual(
      expect.arrayContaining(['--resume', a.conversationId]),
    )
    expect(fixture.manager.statusOf(b.id)).toEqual({ state: 'running' })
  })

  it('leaves closed seshes closed even when the saved workspace lists them', async () => {
    const fixture = setup()
    const [a, b] = leftOpen(fixture, 2)
    fixture.store.update(a.id, (s) => ({ ...s, open: false }))
    await fixture.manager.restore([saved(a), saved(b)])
    expect(fixture.manager.list().map(({ sesh }) => sesh.id)).toEqual([b.id])
  })

  it('starts afresh a conversation in which nothing was said, without a problem', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    await fixture.manager.restore([saved(a, { kept: false })])
    expect(fixture.manager.statusOf(a.id)).toEqual({ state: 'running' })
    expect(fixture.terminals.started.get(a.id)?.command.args).toEqual(
      expect.arrayContaining(['--session-id', a.conversationId]),
    )
  })

  it('brings back an ended conversation without starting it, and without its terminals', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    await fixture.manager.restore([saved(a, { ended: true, terminals: [{ number: 1, shellId: 'sh' }] })])
    expect(fixture.manager.statusOf(a.id)).toEqual({ state: 'ended', exitCode: 0, unexpected: false, restored: {} })
    expect(fixture.terminals.started.size).toBe(0)
    expect(fixture.manager.toSave()).toEqual([expect.objectContaining({ id: a.id, ended: true, terminals: [] })])
  })

  it('counts a new run when trying again, so a floating conversation window attaches afresh', async () => {
    const fixture = setup()
    const seshId = started(fixture.manager.start(fixture.folder))
    fixture.conversations.saved.add(fixture.store.get(seshId)?.conversationId ?? 'missing')
    fixture.terminals.exit(seshId, { exitCode: -1, stopped: true })
    expect(fixture.manager.statusOf(seshId)).toMatchObject({ restored: { problem: expect.any(String) as string } })
    await fixture.manager.retry(seshId)
    expect(fixture.manager.list()[0]).toMatchObject({ status: { state: 'running' }, conversationRun: 1 })
  })

  it('resumes a conversation that had ended before the restart', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    await fixture.manager.restore([saved(a, { ended: true })])
    fixture.conversations.saved.add(a.conversationId)
    expect(await fixture.manager.resume(a.id)).toBeNull()
    expect(fixture.manager.statusOf(a.id)).toEqual({ state: 'running' })
    expect(fixture.terminals.started.get(a.id)?.command.args).toEqual(
      expect.arrayContaining(['--resume', a.conversationId]),
    )
  })

  it('says a kept conversation that is gone cannot be resumed, and starts nothing', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    await fixture.manager.restore([saved(a)])
    expect(fixture.manager.statusOf(a.id)).toMatchObject({
      state: 'ended',
      restored: { problem: expect.stringContaining('can no longer be found') as string },
    })
    expect(fixture.terminals.started.size).toBe(0)
  })

  it('says a folder is not found, keeps the sesh in its place and restores it on retry', async () => {
    const fixture = setup()
    const [a, b] = leftOpen(fixture, 2)
    fixture.store.update(a.id, (s) => ({ ...s, folder: path.join(fixture.folder, 'gone') }))
    for (const sesh of [a, b]) fixture.conversations.saved.add(sesh.conversationId)
    const savedA = saved(a, { terminals: [{ number: 2, shellId: 'cmd' }] })

    await fixture.manager.restore([savedA, saved(b)])
    expect(fixture.manager.statusOf(a.id)).toMatchObject({
      restored: { problem: expect.stringContaining('cannot be found') as string },
    })
    expect(fixture.manager.statusOf(b.id)).toEqual({ state: 'running' })
    expect(fixture.manager.toSave()[0]).toEqual({ ...savedA, conversationId: a.conversationId })

    mkdirSync(path.join(fixture.folder, 'gone'))
    await fixture.manager.retry(a.id)
    expect(fixture.manager.list().map(({ sesh }) => sesh.id)).toEqual([a.id, b.id])
    expect(fixture.manager.statusOf(a.id)).toEqual({ state: 'running' })
    expect(fixture.manager.terminalTabIds(a.id)).toEqual([`${a.id}/t2`])
  })

  it('does not carry kept over to a new conversation of a sesh that could not be restored', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    fixture.store.update(a.id, (s) => ({ ...s, folder: path.join(fixture.folder, 'gone') }))
    await fixture.manager.restore([saved(a, { conversationId: 'older' })])
    expect(fixture.manager.toSave()[0]).toMatchObject({ conversationId: a.conversationId, kept: false })
  })

  it('says when the agent is missing or the conversation runs elsewhere', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    fixture.conversations.saved.add(a.conversationId)
    fixture.conversations.runningElsewhere.add(a.conversationId)
    await fixture.manager.restore([saved(a)])
    expect(fixture.manager.statusOf(a.id)).toMatchObject({
      restored: { problem: expect.stringContaining('outside sesh') as string },
    })
  })

  it('brings back terminal tabs by number, kind of shell and when they opened, and the shown tab', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    fixture.conversations.saved.add(a.conversationId)
    await fixture.manager.restore([
      saved(a, {
        shownTab: 3,
        terminals: [
          { number: 1, shellId: 'cmd', openedAt: 10 },
          { number: 3, shellId: 'git-bash', openedAt: 30 },
        ],
      }),
    ])
    const [open] = fixture.manager.list()
    expect(open?.terminals).toEqual([
      { id: `${a.id}/t1`, number: 1, shell: 'cmd', openedAt: 10 },
      { id: `${a.id}/t3`, number: 3, shell: 'git-bash', openedAt: 30 },
    ])
    expect(open?.shownTabId).toBe(`${a.id}/t3`)
    expect(fixture.terminals.started.get(`${a.id}/t3`)?.cwd).toBe(fixture.folder)
    expect(fixture.manager.openTerminal(a.id)).toBe(`${a.id}/t4`)
    expect(fixture.manager.toSave()[0]?.terminals).toEqual([
      { number: 1, shellId: 'cmd', openedAt: 10 },
      { number: 3, shellId: 'git-bash', openedAt: 30 },
      { number: 4, shellId: 'sh', openedAt: expect.any(Number) as number },
    ])
  })

  it('brings back Markdown tabs by number, a shown Markdown tab, and keeps numbering after them', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    fixture.conversations.saved.add(a.conversationId)
    const gone = path.join(fixture.folder, 'gone.md')
    await fixture.manager.restore([
      saved(a, {
        shownTab: { markdown: 4 },
        terminals: [{ number: 1, shellId: 'cmd' }],
        markdown: [
          { number: 2, path: path.join(fixture.folder, 'plan.md') },
          { number: 4, path: gone },
        ],
      }),
    ])
    const [open] = fixture.manager.list()
    expect(open?.markdown.map(({ id, name }) => [id, name])).toEqual([
      [`${a.id}/m2`, 'plan.md'],
      [`${a.id}/m4`, 'gone.md'],
    ])
    expect(open?.shownTabId).toBe(`${a.id}/m4`)
    expect(fixture.manager.openMarkdown(a.id, path.join(fixture.folder, 'x.md'))).toBe(`${a.id}/m5`)
    expect(fixture.manager.toSave()[0]).toMatchObject({
      shownTab: { markdown: 5 },
      markdown: [
        { number: 2, path: path.join(fixture.folder, 'plan.md') },
        { number: 4, path: gone },
        { number: 5, path: path.join(fixture.folder, 'x.md') },
      ],
    })
  })

  it('does not bring back the Markdown tabs of an ended conversation', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    await fixture.manager.restore([saved(a, { ended: true, markdown: [{ number: 1, path: '/w/plan.md' }] })])
    expect(fixture.manager.list()[0]?.markdown).toEqual([])
  })

  it('leaves out a terminal whose shell cannot start', async () => {
    const fixture = setup()
    const [a] = leftOpen(fixture, 1)
    fixture.conversations.saved.add(a.conversationId)
    const start = fixture.terminals.start.bind(fixture.terminals)
    fixture.terminals.start = (tabId, options) => {
      if (tabId.endsWith('/t1')) throw new Error('no shell')
      start(tabId, options)
    }
    await fixture.manager.restore([
      saved(a, {
        terminals: [
          { number: 1, shellId: 'cmd' },
          { number: 2, shellId: 'cmd' },
        ],
      }),
    ])
    expect(fixture.manager.terminalTabIds(a.id)).toEqual([`${a.id}/t2`])
  })

  describe('reconnecting to seshes still running in the host', () => {
    function running(tabId: string, meta: TerminalMeta = {}): HostTerminalInfo {
      return { tabId, meta }
    }

    it('takes up the running conversation and terminals without starting anything', async () => {
      const fixture = setup()
      const [a] = leftOpen(fixture, 1)
      hook(fixture.seshesDir, a.id, { hook_event_name: 'UserPromptSubmit' })
      await fixture.manager.restore(
        [saved(a, { terminals: [{ number: 1, shellId: 'sh' }], shownTab: 2 })],
        [
          running(a.id),
          running(`${a.id}/t2`, { shellId: 'pwsh', shell: 'PowerShell' }),
          running(`${a.id}/t5`, { shellId: 'bash', shell: 'Git Bash' }),
        ],
      )
      expect(fixture.terminals.started.size).toBe(0)
      expect(readFileSync(eventsFile(fixture.seshesDir, a.id), 'utf8')).toContain('UserPromptSubmit')
      expect(fixture.admitted).toEqual([a.id])
      const open = fixture.manager.list()[0]
      expect(open?.status).toEqual({ state: 'running' })
      expect(open?.activity).toBe('working')
      expect(open?.terminals).toEqual([
        { id: `${a.id}/t2`, number: 2, shell: 'PowerShell', openedAt: expect.any(Number) as number },
        { id: `${a.id}/t5`, number: 5, shell: 'Git Bash', openedAt: expect.any(Number) as number },
      ])
      expect(open?.shownTabId).toBe(`${a.id}/t2`)
      expect(fixture.manager.toSave()[0]?.terminals).toEqual([
        { number: 2, shellId: 'pwsh', openedAt: expect.any(Number) as number },
        { number: 5, shellId: 'bash', openedAt: expect.any(Number) as number },
      ])
      expect(fixture.manager.openTerminal(a.id)).toBe(`${a.id}/t6`)
    })

    it('shows what the agent did while sesh was closed without notifying it, then notifies as usual', async () => {
      const fixture = setup()
      const [a] = leftOpen(fixture, 1)
      const attention: string[] = []
      fixture.manager.on('attention', (_seshId, { kind }) => attention.push(kind))
      hook(fixture.seshesDir, a.id, { hook_event_name: 'UserPromptSubmit' })
      hook(fixture.seshesDir, a.id, { hook_event_name: 'Stop' })
      await fixture.manager.restore([saved(a)], [running(a.id)])
      expect(activityOf(fixture.manager, a.id)).toBe('done')
      expect(attention).toEqual([])

      hook(fixture.seshesDir, a.id, { hook_event_name: 'UserPromptSubmit' })
      hook(fixture.seshesDir, a.id, { hook_event_name: 'Stop' })
      await until(() => attention.length === 1)
      expect(attention).toEqual(['done'])
    })

    it('keeps the wait of a sesh reconnected to, and drops that of one whose conversation starts again', async () => {
      const fixture = setup()
      const [a, b] = leftOpen(fixture, 2)
      const wait = { until: Date.now() + 3_600_000, startedAt: Date.now() }
      fixture.store.update(a.id, (s) => ({ ...s, wait }))
      fixture.store.update(b.id, (s) => ({ ...s, wait }))
      fixture.conversations.saved.add(b.conversationId)
      await fixture.manager.restore([saved(a), saved(b)], [running(a.id)])
      expect(fixture.manager.list().map(({ background }) => background.wait)).toEqual([wait, undefined])
      expect(fixture.store.get(b.id)?.wait).toBeUndefined()
    })

    it('follows a conversation replaced while sesh was closed', async () => {
      const fixture = setup()
      const [a] = leftOpen(fixture, 1)
      hook(fixture.seshesDir, a.id, { hook_event_name: 'SessionStart', session_id: a.conversationId })
      hook(fixture.seshesDir, a.id, { hook_event_name: 'SessionStart', session_id: 'replacement' })
      await fixture.manager.restore([saved(a)], [running(a.id)])
      expect(fixture.store.get(a.id)?.conversationId).toBe('replacement')
      expect(fixture.store.get(a.id)?.pastConversationIds).toEqual([a.conversationId])
    })

    it('with restoring off, reconnects only to running seshes and closes the rest', async () => {
      const fixture = setup()
      const [a, b] = leftOpen(fixture, 2)
      await fixture.manager.restore([], [running(b.id)], false)
      expect(fixture.manager.list().map(({ sesh }) => sesh.id)).toEqual([b.id])
      expect(fixture.store.get(a.id)?.open).toBe(false)
      expect(fixture.terminals.started.size).toBe(0)
    })

    it('closes terminals in the host that belong to no open sesh', async () => {
      const fixture = setup()
      const [a] = leftOpen(fixture, 1)
      fixture.store.update(a.id, (s) => ({ ...s, open: false }))
      await fixture.manager.restore([], [running(a.id), running(`${a.id}/t1`), running('stranger')])
      expect(fixture.terminals.closed).toEqual([a.id, `${a.id}/t1`, 'stranger'])
    })

    it('resumes a sesh whose conversation ended while sesh was closed', async () => {
      const fixture = setup()
      const [a] = leftOpen(fixture, 1)
      fixture.conversations.saved.add(a.conversationId)
      await fixture.manager.restore([saved(a)], [{ tabId: a.id, meta: {}, exit: { exitCode: 0 } }])
      expect(fixture.terminals.started.get(a.id)?.command.args).toEqual(
        expect.arrayContaining(['--resume', a.conversationId]),
      )
      expect(fixture.terminals.closed).toEqual([])
    })
  })

  describe('when the host stops', () => {
    it('resumes on the next start a sesh stopped as sesh quit from the tray, saying nothing went wrong', async () => {
      const fixture = setup()
      const seshId = started(fixture.manager.start(fixture.folder))
      const conversationId = fixture.store.get(seshId)?.conversationId ?? ''
      fixture.conversations.save({ id: conversationId, folder: fixture.folder })
      // The stopped exit may come before sesh quits, or not at all; either way the next start resumes it.
      fixture.terminals.exit(seshId, { exitCode: 1, stopped: true })
      const saved = fixture.manager.toSave()
      expect(saved[0]).toMatchObject({ id: seshId, ended: false })
      fixture.manager.shutdown()

      const restarted = new SeshManager(fixture.options)
      managers.push(restarted)
      fixture.terminals.started.clear()
      await restarted.restore(saved.map((entry) => ({ kept: true, ...entry })))
      expect(restarted.statusOf(seshId)).toEqual({ state: 'running' })
      expect(fixture.terminals.started.get(seshId)?.command.args).toEqual(
        expect.arrayContaining(['--resume', conversationId]),
      )
    })

    it('shows a sesh stopped from the tray as stopped, without a notification, and resumes it on Try again', async () => {
      const fixture = setup()
      const attention: string[] = []
      fixture.manager.on('attention', (_seshId, { kind }) => attention.push(kind))
      const seshId = started(fixture.manager.start(fixture.folder))
      fixture.manager.openTerminal(seshId, 'pwsh')
      fixture.conversations.save({ id: fixture.store.get(seshId)?.conversationId ?? '', folder: fixture.folder })
      fixture.terminals.started.clear()

      fixture.terminals.exit(seshId, { exitCode: 1, stopped: true })
      fixture.terminals.exit(`${seshId}/t1`, { exitCode: 1, stopped: true })
      const status = fixture.manager.statusOf(seshId)
      expect(status).toMatchObject({ state: 'ended', unexpected: false })
      expect(status?.state === 'ended' && status.restored?.problem).toMatch(/was stopped/)
      expect(attention).toEqual([])

      await fixture.manager.retry(seshId)
      expect(fixture.manager.statusOf(seshId)).toEqual({ state: 'running' })
      expect(fixture.terminals.started.get(`${seshId}/t1`)?.command.file).toBe('pwsh')
    })

    it('shows the sesh stopped, notifies it, and resumes it with its terminals on Try again', async () => {
      const fixture = setup()
      const attention: string[] = []
      fixture.manager.on('attention', (_seshId, { kind }) => attention.push(kind))
      const seshId = started(fixture.manager.start(fixture.folder))
      fixture.manager.openTerminal(seshId, 'pwsh')
      fixture.conversations.save({ id: fixture.store.get(seshId)?.conversationId ?? '', folder: fixture.folder })
      fixture.terminals.started.clear()

      fixture.terminals.exit(`${seshId}/t1`, { exitCode: -1, hostLost: true })
      fixture.terminals.exit(seshId, { exitCode: -1, hostLost: true })
      const status = fixture.manager.statusOf(seshId)
      expect(status).toMatchObject({ state: 'ended', unexpected: true })
      expect(status?.state === 'ended' && status.restored?.problem).toMatch(/sesh host stopped/)
      expect(attention).toEqual(['ended'])

      await fixture.manager.retry(seshId)
      expect(fixture.manager.statusOf(seshId)).toEqual({ state: 'running' })
      expect(fixture.terminals.started.get(seshId)?.command.args).toEqual(expect.arrayContaining(['--resume']))
      expect(fixture.terminals.started.get(`${seshId}/t1`)?.command.file).toBe('pwsh')
    })
  })
})
