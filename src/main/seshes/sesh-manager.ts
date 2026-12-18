import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { DoNotDisturb } from '../../shared/do-not-disturb'
import type { NotificationKind } from '../../shared/notifications'
import {
  NO_BACKGROUND_WORK,
  type AgentActivity,
  type AgentWait,
  type ConversationStatus,
  type LaunchProblem,
  type LaunchResult,
  type OpenSesh,
  type Sesh,
  withoutWait,
} from '../../shared/sesh'
import { pickColour } from '../../shared/sesh-colours'
import { samePath } from '../../shared/folders'
import {
  isConversationTab,
  markdownTabId,
  seshIdOfTab,
  terminalNumberOf,
  terminalTabId,
  type MarkdownTab,
  type TerminalTab,
} from '../../shared/tabs'
import { AGENT_INSTRUCTIONS } from '../agent-open/instructions'
import { envVar } from '../agent/env'
import {
  agentFilesIn,
  newConversationCommand,
  resumeConversationCommand,
  seshAgentFiles,
  writeAgentFiles,
  type ConversationCommandOptions,
  type LaunchCommand,
} from '../agent/launch'
import { locateAgent, type LocateResult } from '../agent/locate'
import type { SettingsStore } from '../settings/settings-store'
import type { HostTerminalInfo } from '../host/protocol'
import type { TerminalExit } from '../terminals/terminal'
import type { TerminalHost } from '../terminals/terminal-host'
import {
  activityAfter,
  activityAfterInput,
  attentionKind,
  isInterrupt,
  helperQuestionReturn,
  isStaleAfterInterrupt,
  type AgentEvent,
} from './agent-activity'
import {
  backgroundAfter,
  backgroundWork,
  listedCommands,
  NO_BACKGROUND_TASKS,
  sameWork,
  type BackgroundTasks,
} from './background-work'
import { ConversationWatcher, switchConversation } from './conversation-events'
import type { MarkdownPlace } from '../markdown/markdown-images'
import type { SavedSesh } from '../restore/workspace'
import { conversationMissing, folderUnavailable, isUsableFolder, launchFailed, restoreProblem } from './problems'
import type { SeshStore } from './sesh-store'

/** What the manager needs from the terminal host, so tests can stand in for it. */
export interface SeshTerminals {
  start: TerminalHost['start']
  close: TerminalHost['close']
  leave: TerminalHost['leave']
  on(event: 'exit', listener: (tabId: string, exit: TerminalExit) => void): unknown
  on(event: 'input', listener: (tabId: string, data: string) => void): unknown
}

/** A shell to start for a terminal: its name for the user, and how to start it. */
export interface TerminalShell {
  /** Its kind (see `ShellChoice`), so the same kind can start again after a restart. */
  id: string
  name: string
  command: LaunchCommand
  /** Added to sesh's environment. */
  env?: NodeJS.ProcessEnv
  /** Whether the busy check cannot see its commands. */
  busyUnknown?: boolean
}

/** A conversation the agent keeps, as far as the manager needs to know it. */
export interface KnownConversation {
  id: string
  /** The folder it can be resumed from, once a record names it. */
  folder?: string
  title?: string
  /** Whether the user gave the title rather than the agent making it up. */
  titleGiven?: boolean
}

/** What the manager needs to know about the agent's saved conversations. */
export interface ConversationLookup {
  find(conversationId: string): KnownConversation | undefined
  /** Whether the agent still keeps the conversation, so it can be resumed. */
  exists(conversationId: string): Promise<boolean>
  /** Whether the conversation runs in a Claude Code outside sesh. */
  isRunningElsewhere(conversationId: string): boolean
  /** Called when what the lookup knows changes, for example when a conversation gets a title. */
  onChanged(listener: () => void): void
}

/** The names the user gives running conversations, which can come before the agent saves them. */
export interface LiveNames {
  nameOf(conversationId: string): string | undefined
  /** Calls `listener` when a name may have changed, until stopped. */
  start(listener: () => void): void
  stop(): void
}

/** What lets programs in a sesh ask sesh to open pages in it. */
export interface SeshOpenChannel {
  /** `env` with what the sesh's programs need to reach sesh as this sesh. */
  envFor(seshId: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv
  /** A sesh reconnected to: requests from programs started with its `envFor` are taken again. */
  admit(seshId: string): void
  /** The sesh closed: requests from its programs are no longer taken. */
  release(seshId: string): void
}

export interface SeshManagerOptions {
  store: SeshStore
  settings: Pick<SettingsStore, 'get'>
  terminals: SeshTerminals
  /** Where per-sesh files for the agent are kept. */
  seshesDir: string
  conversations: ConversationLookup
  liveNames: LiveNames
  env: NodeJS.ProcessEnv
  /** How to start a shell in `folder`: the one with `shellId` when given, else the default. */
  shell: (folder: string, shellId?: string) => TerminalShell
  openChannel?: SeshOpenChannel
  /** What each conversation of a sesh in `folder` is told at its start; the standard text when missing. */
  agentInstructions?: (folder: string) => string
  /** Whether the user is looking at the sesh now, so a turn that finishes there needs no Done. */
  isLookingAt?: (seshId: string) => boolean
  /** How many shells run under the sesh's conversation; undefined when that cannot be told. */
  shellsRunning?: (seshId: string) => Promise<number | undefined>
  /** How often to count them while an agent has background commands; for tests to shorten. */
  shellCheckMs?: number
}

const SHELL_CHECK_MS = 3000

interface OpenState {
  status: ConversationStatus
  activity: AgentActivity
  /** What the agent last listed as running in the background. */
  backgroundTasks: BackgroundTasks
  /** How many shells ran under the conversation when last counted; undefined until counted. */
  liveShells?: number
  /** What a helper's question, once answered, goes back to; set while the agent shows a helper's question. */
  afterHelperQuestion?: AgentActivity
  /** Whether the user interrupted the agent since their last message. */
  interrupted?: boolean
  /** Missing while no conversation runs in the sesh. */
  watcher?: ConversationWatcher
  /** How many times the conversation started again in the open sesh. */
  conversationRun: number
  terminals: TerminalTab[]
  /** The kind of shell of each terminal, by tab id. */
  shellIds: Map<string, string>
  shownTabId: string
  nextTerminalNumber: number
  markdown: MarkdownTab[]
  nextMarkdownNumber: number
  /** What a sesh that could not be restored was restored from, so trying again and the next start can use it. */
  restoredFrom?: SavedSesh
  /** Set while the events that came before sesh reconnected are read: they change the activity but notify nothing. */
  catchingUp?: boolean
}

/** A moment a sesh needs the user: why, and the agent's event or the conversation's exit code behind it. */
export interface Attention {
  kind: NotificationKind
  event?: AgentEvent
  exitCode?: number
}

/** What to keep of an open sesh for the next start. `kept` is known only for one restored without its conversation. */
export type SeshToSave = Omit<SavedSesh, 'kept'> & { kept?: boolean }

/**
 * Starts, reopens and closes seshes and keeps their records up to date with their conversations. Emits 'changed' with
 * the open seshes, in the order they were opened, whenever any sesh changes, and 'attention' when a sesh needs the user.
 */
export class SeshManager extends EventEmitter<{ changed: [OpenSesh[]]; attention: [seshId: string, Attention] }> {
  /** The open seshes, in the order they were opened. */
  private readonly open = new Map<string, OpenState>()
  /** Set once sesh quits: conversations ended by quitting did not end unexpectedly. */
  private shuttingDown = false
  /** Counts the shells of seshes whose agent has background commands; set only while one has. */
  private shellCheck: NodeJS.Timeout | undefined
  /** Ends each sesh's declared wait when its time is up, by sesh id. */
  private readonly waitTimers = new Map<string, NodeJS.Timeout>()

  constructor(private readonly options: SeshManagerOptions) {
    super()
    options.terminals.on('exit', (tabId, exit) => this.onExit(tabId, exit))
    options.terminals.on('input', (tabId, data) => {
      if (!isConversationTab(tabId)) return
      const state = this.open.get(tabId)
      if (state && isInterrupt(data)) state.interrupted = true
      this.setActivity(tabId, (activity) => activityAfterInput(activity, data, state?.afterHelperQuestion))
    })
    options.conversations.onChanged(() => this.refreshTitles())
  }

  list(): OpenSesh[] {
    return [...this.open].flatMap(([id, state]) => {
      const sesh = this.options.store.get(id)
      if (!sesh) return []
      const { status, activity, terminals, markdown, shownTabId, conversationRun } = state
      const background =
        status.state === 'running'
          ? { ...backgroundWork(state.backgroundTasks, state.liveShells), ...(sesh.wait ? { wait: sesh.wait } : {}) }
          : NO_BACKGROUND_WORK
      return [
        {
          sesh,
          status,
          activity,
          background,
          terminals: [...terminals],
          markdown: [...markdown],
          shownTabId,
          ...(conversationRun > 0 ? { conversationRun } : {}),
        },
      ]
    })
  }

  /** The user looked at a sesh: a turn its agent finished is seen. */
  markSeen(seshId: string): void {
    this.setActivity(seshId, (activity) => (activity === 'done' ? 'idle' : activity))
  }

  /** Every sesh, open or not. */
  all(): Sesh[] {
    return this.options.store.all()
  }

  /** The conversation status of an open sesh; undefined when the sesh is closed. */
  statusOf(seshId: string): ConversationStatus | undefined {
    return this.open.get(seshId)?.status
  }

  isOpen(seshId: string): boolean {
    return this.open.has(seshId)
  }

  /** Whether the tab belongs to an open sesh: its conversation, one of its terminals or one of its Markdown files. */
  hasTab(tabId: string): boolean {
    const state = this.open.get(seshIdOfTab(tabId))
    if (!state) return false
    return (
      isConversationTab(tabId) ||
      state.terminals.some(({ id }) => id === tabId) ||
      state.markdown.some(({ id }) => id === tabId)
    )
  }

  /** An open sesh's Markdown tab. */
  markdownTab(tabId: string): MarkdownTab | undefined {
    return this.open.get(seshIdOfTab(tabId))?.markdown.find(({ id }) => id === tabId)
  }

  /** Where an open Markdown tab's file is, and its sesh's folder. */
  markdownPlace(tabId: string): MarkdownPlace | undefined {
    const tab = this.markdownTab(tabId)
    const seshFolder = this.folderOf(seshIdOfTab(tabId))
    return tab && seshFolder !== undefined ? { file: tab.path, seshFolder } : undefined
  }

  /** The folder of an open sesh. */
  folderOf(seshId: string): string | undefined {
    return this.open.has(seshId) ? this.options.store.get(seshId)?.folder : undefined
  }

  /** The ids of an open sesh's terminal tabs. */
  terminalTabIds(seshId: string): string[] {
    return this.open.get(seshId)?.terminals.map(({ id }) => id) ?? []
  }

  /** The tab an open sesh shows. */
  shownTabOf(seshId: string): string | undefined {
    return this.open.get(seshId)?.shownTabId
  }

  /**
   * Opens a new terminal in an open sesh's folder, as its last tab, and shows it: the shell with `shellId` when given,
   * else the default. Returns its tab id. Throws when the shell cannot be started.
   */
  openTerminal(seshId: string, shellId?: string): string {
    const state = this.open.get(seshId)
    const sesh = this.options.store.get(seshId)
    if (!state || !sesh) throw new Error(`No open sesh ${seshId}`)
    const tabId = this.startTerminal(state, sesh, state.nextTerminalNumber, shellId)
    state.shownTabId = tabId
    this.emitChanged()
    return tabId
  }

  /** Ends a terminal and removes its tab. When it was shown, the conversation shows. */
  closeTerminal(tabId: string): void {
    const state = this.open.get(seshIdOfTab(tabId))
    if (!state || !state.terminals.some(({ id }) => id === tabId)) return
    this.options.terminals.close(tabId)
    state.terminals = state.terminals.filter(({ id }) => id !== tabId)
    state.shellIds.delete(tabId)
    if (state.shownTabId === tabId) state.shownTabId = seshIdOfTab(tabId)
    this.emitChanged()
  }

  /**
   * Opens a Markdown file in an open sesh, as its last tab, or finds the tab that holds it already, and shows that tab
   * unless `show` is false. Returns the tab's id.
   */
  openMarkdown(seshId: string, filePath: string, { show = true }: { show?: boolean } = {}): string {
    const state = this.open.get(seshId)
    if (!state) throw new Error(`No open sesh ${seshId}`)
    const full = path.resolve(filePath)
    const tabId = this.findMarkdown(seshId, full)?.id ?? this.addMarkdown(state, seshId, state.nextMarkdownNumber, full)
    if (show) state.shownTabId = tabId
    this.emitChanged()
    return tabId
  }

  /** The tab of an open sesh that shows a Markdown file, if any. */
  findMarkdown(seshId: string, filePath: string): MarkdownTab | undefined {
    const full = path.resolve(filePath)
    return this.open.get(seshId)?.markdown.find((tab) => samePath(tab.path, full))
  }

  /** Removes a Markdown tab; the file stays as it is. When it was shown, the conversation shows. */
  closeMarkdown(tabId: string): void {
    const state = this.open.get(seshIdOfTab(tabId))
    if (!state || !state.markdown.some(({ id }) => id === tabId)) return
    state.markdown = state.markdown.filter(({ id }) => id !== tabId)
    if (state.shownTabId === tabId) state.shownTabId = seshIdOfTab(tabId)
    this.emitChanged()
  }

  /** Shows one of an open sesh's tabs. */
  showTab(tabId: string): void {
    const state = this.open.get(seshIdOfTab(tabId))
    if (!state || state.shownTabId === tabId || !this.hasTab(tabId)) return
    state.shownTabId = tabId
    this.emitChanged()
  }

  exists(seshId: string): boolean {
    return this.options.store.get(seshId) !== undefined
  }

  /** A sesh's record, open or not. */
  get(seshId: string): Sesh | undefined {
    return this.options.store.get(seshId)
  }

  runningCount(): number {
    return [...this.open.values()].filter(({ status }) => status.state === 'running').length
  }

  /** Starts a new sesh, with a new conversation, in `folder`. */
  start(folder: string): LaunchResult {
    const sesh = this.newSesh(folder, randomUUID())
    return this.launchChecked(sesh, 'new', () => this.options.store.add(sesh))
  }

  /**
   * Opens a closed sesh and resumes the conversation it holds. A sesh that is open already is left as it
   * is. With `force`, a conversation running outside sesh is resumed anyway. A conversation the agent does not keep
   * (no message was ever sent in it, or it was removed) starts afresh under the same id.
   */
  async reopen(seshId: string, force: boolean): Promise<LaunchResult> {
    if (this.open.has(seshId)) return { outcome: 'opened', seshId }
    const sesh = this.options.store.get(seshId)
    if (!sesh) throw new Error(`No sesh ${seshId}`)
    const saved = await this.options.conversations.exists(sesh.conversationId)
    // A second click may have opened the sesh while this one waited.
    if (this.open.has(seshId)) return { outcome: 'opened', seshId }
    const reopened: Sesh = {
      ...sesh,
      open: true,
      colour: this.colourOnReopen(sesh),
      openedAt: now(),
    }
    const conversation = saved ? resumeMode(force) : 'new'
    return this.launchChecked(reopened, conversation, () => this.options.store.update(seshId, () => reopened))
  }

  /**
   * Takes a conversation started outside sesh into a new sesh in its folder and resumes it. A conversation a sesh
   * holds, now or before, reopens that sesh instead.
   */
  async adopt(conversationId: string, force: boolean): Promise<LaunchResult> {
    const { conversations } = this.options
    const saved = await conversations.exists(conversationId)
    // Checked after the wait: a second click may have adopted the conversation meanwhile.
    const holder = this.holding(conversationId)
    if (holder) return this.reopen(holder.id, force)
    const known = conversations.find(conversationId)
    if (!saved || known?.folder === undefined) return { outcome: 'problem', problem: conversationMissing() }
    const title = known.title ? { title: known.title, ...(known.titleGiven ? { titleGiven: true } : {}) } : {}
    const sesh = this.newSesh(known.folder, conversationId, title)
    return this.launchChecked(sesh, resumeMode(force), () => this.options.store.add(sesh))
  }

  /** A new open sesh record in `folder`, holding the conversation `conversationId`. */
  private newSesh(folder: string, conversationId: string, title: Pick<Sesh, 'title' | 'titleGiven'> = {}): Sesh {
    const createdAt = now()
    return {
      id: randomUUID(),
      folder,
      ...title,
      conversationId,
      pastConversationIds: [],
      createdAt,
      lastActiveAt: createdAt,
      open: true,
      colour: this.freeColour(),
    }
  }

  /** Ends the sesh's conversation and terminals, and closes it. The conversation itself is kept. */
  close(seshId: string): void {
    const state = this.open.get(seshId)
    if (!state) return
    if (state.watcher) stopWatching(state.watcher)
    for (const { id } of state.terminals) this.options.terminals.close(id)
    this.options.terminals.close(seshId)
    this.options.openChannel?.release(seshId)
    this.dropWait(seshId)
    this.open.delete(seshId)
    if (this.open.size === 0) this.options.liveNames.stop()
    this.options.store.update(seshId, (sesh) => ({ ...sesh, open: false, lastActiveAt: now() }))
    this.emitChanged()
  }

  /** Keeps a sesh's own Do not disturb with the sesh, or removes it when none is given. */
  setDoNotDisturb(seshId: string, period: DoNotDisturb | undefined): void {
    this.updateSesh(seshId, ({ doNotDisturb: _before, ...sesh }) => ({
      ...sesh,
      ...(period ? { doNotDisturb: period } : {}),
    }))
  }

  /** Every sesh record that has a Do not disturb of its own, open or not. */
  withDoNotDisturb(): Sesh[] {
    return this.options.store.all().filter((sesh) => sesh.doNotDisturb !== undefined)
  }

  /** Chooses whether the PC stays awake while a sesh works. The choice is kept with the sesh. */
  setKeepAwake(seshId: string, keepAwake: boolean): void {
    if ((this.options.store.get(seshId)?.keepAwake ?? false) === keepAwake) return
    this.updateSesh(seshId, (sesh) => ({ ...sesh, keepAwake }))
  }

  /**
   * Keeps the wait the agent of a sesh declared, in place of any before, until its time is up. Returns false, keeping
   * nothing, when the sesh's conversation is not running.
   */
  declareWait(seshId: string, wait: AgentWait): boolean {
    if (this.open.get(seshId)?.status.state !== 'running') return false
    this.updateSesh(seshId, (sesh) => ({ ...sesh, wait }))
    this.timeWait(seshId, wait.until)
    return true
  }

  /** Ends a sesh's declared wait. Returns whether it had one. */
  endWait(seshId: string): boolean {
    if (!this.options.store.get(seshId)?.wait) return false
    this.dropWait(seshId)
    this.emitChanged()
    return true
  }

  /** Ends the wait at `until`. */
  private timeWait(seshId: string, until: number): void {
    clearTimeout(this.waitTimers.get(seshId))
    const timer = setTimeout(() => this.endWait(seshId), Math.max(0, until - Date.now()))
    timer.unref()
    this.waitTimers.set(seshId, timer)
  }

  /** Forgets a sesh's wait without telling anyone, for callers that tell of a wider change. */
  private dropWait(seshId: string): void {
    clearTimeout(this.waitTimers.get(seshId))
    this.waitTimers.delete(seshId)
    if (this.options.store.get(seshId)?.wait) this.options.store.update(seshId, withoutWait)
  }

  /**
   * Opens again the seshes that were open when sesh last stopped: every record still marked open, in the order of
   * `saved` and then the rest. A sesh whose conversation still runs in the host (`running`) is reconnected to; the
   * others are resumed, or closed when `resumeStopped` is off. A sesh that cannot be restored opens with its problem
   * instead of a conversation. Terminals in the host that belong to no reconnected sesh are closed.
   */
  async restore(saved: SavedSesh[], running: HostTerminalInfo[] = [], resumeStopped = true): Promise<void> {
    const live = new Map(running.filter(({ exit }) => !exit).map((info) => [info.tabId, info]))
    const open = this.options.store.all().filter((sesh) => sesh.open)
    const savedById = new Map(saved.map((entry) => [entry.id, entry]))
    const order = [
      ...saved.flatMap(({ id }) => open.find((sesh) => sesh.id === id) ?? []),
      ...open.filter(({ id }) => !savedById.has(id)),
    ].filter(({ id }) => resumeStopped || live.has(id))
    if (!resumeStopped) this.closeRecords(open.filter(({ id }) => !live.has(id)).map(({ id }) => id))
    const exists = await Promise.all(
      order.map(({ id, conversationId }) =>
        live.has(id) ? Promise.resolve(true) : this.options.conversations.exists(conversationId),
      ),
    )
    order.forEach((sesh, index) => {
      // The user may have opened it from the list meanwhile.
      if (this.open.has(sesh.id)) return
      const current = this.options.store.get(sesh.id) ?? sesh
      const colour = this.colourOnReopen(current)
      if (live.has(sesh.id)) this.reconnect(current, colour, savedById.get(sesh.id), [...live.values()])
      else this.restoreSesh(current, colour, savedById.get(sesh.id), exists[index] ?? false)
    })
    for (const { tabId } of running) if (!this.hasTab(tabId)) this.options.terminals.close(tabId)
    this.emitChanged()
  }

  /** Tries again to restore an open sesh that could not be restored, in its place. */
  async retry(seshId: string): Promise<void> {
    const state = this.open.get(seshId)
    const sesh = this.options.store.get(seshId)
    if (!state || !sesh || !isRestoreProblem(state.status)) return
    const exists = await this.options.conversations.exists(sesh.conversationId)
    if (this.open.get(seshId) !== state) return
    this.restoreSesh(sesh, sesh.colour ?? this.freeColour(), state.restoredFrom, exists)
    // A floating conversation window keeps its view through the problem, so it needs a new run to attach afresh.
    const restored = this.open.get(seshId)
    if (restored && restored !== state) restored.conversationRun = state.conversationRun + 1
    this.emitChanged()
  }

  /**
   * Starts the ended conversation of an open sesh again, in place, keeping its other tabs. A conversation the agent
   * does not keep starts afresh under the same id. Resolves to why it could not start, or null.
   */
  async resume(seshId: string): Promise<string | null> {
    const ended = this.open.get(seshId)
    const sesh = this.options.store.get(seshId)
    if (!ended || !sesh || ended.status.state !== 'ended' || isRestoreProblem(ended.status)) return null
    const exists = await this.options.conversations.exists(sesh.conversationId)
    // A second click may have resumed it while this one waited.
    if (this.open.get(seshId) !== ended) return null
    const result = this.launchChecked(
      sesh,
      exists ? 'resume' : 'new',
      () => this.options.store.update(seshId, (s) => ({ ...s, lastActiveAt: now() })),
      ended,
    )
    if (result.outcome === 'opened') return null
    return result.outcome === 'problem' ? result.problem.message : RUNNING_ELSEWHERE
  }

  /** Marks the seshes closed, for a start that does not restore them. */
  private closeRecords(seshIds: string[]): void {
    if (seshIds.length === 0) return
    const closing = new Set(seshIds)
    this.options.store.updateAll((sesh) => (closing.has(sesh.id) ? { ...withoutWait(sesh), open: false } : sesh))
  }

  /** What to keep of every open sesh for the next start, in order. */
  toSave(): SeshToSave[] {
    return [...this.open].flatMap(([id, state]) => {
      const sesh = this.options.store.get(id)
      if (!sesh) return []
      if (state.restoredFrom && isRestoreProblem(state.status)) {
        const { restoredFrom } = state
        const sameConversation = restoredFrom.conversationId === sesh.conversationId
        return [{ ...restoredFrom, conversationId: sesh.conversationId, kept: sameConversation && restoredFrom.kept }]
      }
      return [this.savedOf(id, sesh, state)]
    })
  }

  private savedOf(id: string, sesh: Sesh, state: OpenState): SeshToSave {
    return {
      id,
      conversationId: sesh.conversationId,
      ended: state.status.state === 'ended' && !isRestoreProblem(state.status),
      shownTab: shownTabToSave(state),
      terminals: state.terminals.map(({ id, number, openedAt }) => ({
        number,
        shellId: state.shellIds.get(id) ?? '',
        openedAt,
      })),
      markdown: state.markdown.map(({ number, path: filePath, openedAt }) => ({ number, path: filePath, openedAt })),
    }
  }

  /**
   * Lets go of every sesh when sesh quits; they keep running in the host. Records stay marked open. `beforeLeaving`
   * runs once every events file has been read to its end, while the host is still connected.
   */
  shutdown(beforeLeaving?: () => void): void {
    this.shuttingDown = true
    for (const timer of this.waitTimers.values()) clearTimeout(timer)
    this.waitTimers.clear()
    clearInterval(this.shellCheck)
    this.shellCheck = undefined
    for (const { watcher } of this.open.values()) if (watcher) stopWatching(watcher)
    this.options.liveNames.stop()
    beforeLeaving?.()
    this.options.terminals.leave()
  }

  /** How far the sesh's events file has been read, so the host can carry on from there while sesh is closed. */
  eventsOffsetOf(seshId: string): number | undefined {
    return this.open.get(seshId)?.watcher?.lineEndOffset
  }

  /** The colours of the open seshes. */
  private coloursInUse(): number[] {
    return this.list().flatMap(({ sesh }) => (sesh.colour === undefined ? [] : [sesh.colour]))
  }

  private freeColour(): number {
    return pickColour(this.coloursInUse())
  }

  /** Starts a terminal as the sesh's last tab, numbered `number`, and returns its tab id. Throws if it cannot start. */
  private startTerminal(state: OpenState, sesh: Sesh, number: number, shellId?: string, openedAt = Date.now()): string {
    const tabId = terminalTabId(sesh.id, number)
    const shell = this.options.shell(sesh.folder, shellId)
    this.options.terminals.start(tabId, {
      command: shell.command,
      cwd: sesh.folder,
      env: this.openEnv(sesh.id, { ...shellEnv(this.options.env), ...shell.env }),
      ...(shell.busyUnknown ? { busyUnknown: true } : {}),
      meta: { shellId: shell.id, shell: shell.name },
    })
    addTerminalTab(state, { id: tabId, number, shell: shell.name, openedAt }, shell.id)
    return tabId
  }

  /** Adds a Markdown tab numbered `number` as the sesh's last tab and returns its id. */
  private addMarkdown(
    state: OpenState,
    seshId: string,
    number: number,
    filePath: string,
    openedAt = Date.now(),
  ): string {
    const tabId = markdownTabId(seshId, number)
    state.markdown.push({ id: tabId, number, path: filePath, name: path.basename(filePath), openedAt })
    state.nextMarkdownNumber = Math.max(state.nextMarkdownNumber, number + 1)
    return tabId
  }

  /**
   * Opens a sesh as it was when sesh stopped, with its tabs, and its conversation unless it had ended or something is
   * wrong. `exists` says whether the agent keeps the conversation now.
   */
  private restoreSesh(sesh: Sesh, colour: number, saved: SavedSesh | undefined, exists: boolean): void {
    // Its conversation is not running, so nothing it waited for is awaited any more.
    const reopened: Sesh = { ...withoutWait(sesh), open: true, colour }
    if (saved?.ended) {
      this.openWithoutConversation(reopened, { state: 'ended', exitCode: 0, unexpected: false, restored: {} })
      return
    }
    const keptBefore = saved?.conversationId === sesh.conversationId && saved.kept
    const problem = restoreProblem(sesh.folder) ?? (keptBefore && !exists ? conversationMissing().message : undefined)
    const result = problem
      ? undefined
      : this.launchChecked(reopened, exists ? 'resume' : 'new', () =>
          this.options.store.update(sesh.id, () => reopened),
        )
    if (result?.outcome !== 'opened') {
      const message = problem ?? (result?.outcome === 'problem' ? result.problem.message : RUNNING_ELSEWHERE)
      this.openWithoutConversation(
        reopened,
        { state: 'ended', exitCode: 0, unexpected: true, restored: { problem: message } },
        saved,
      )
      return
    }
    const state = this.open.get(sesh.id)
    if (!state || !saved) return
    for (const { number, shellId, openedAt } of saved.terminals) {
      try {
        this.startTerminal(state, reopened, number, shellId || undefined, openedAt)
      } catch (error) {
        console.warn(`Terminal ${number} of sesh ${sesh.id} could not be started again:`, error)
      }
    }
    this.restoreTabs(state, sesh.id, saved)
  }

  /**
   * Opens a sesh whose conversation still runs in the host, with those of its terminals still running there, and
   * follows its agent from what it did while sesh was closed. Nothing is started, and the agent's files are left alone.
   */
  private reconnect(sesh: Sesh, colour: number, saved: SavedSesh | undefined, running: HostTerminalInfo[]): void {
    const reopened: Sesh = { ...sesh, open: true, colour }
    this.options.store.update(sesh.id, () => reopened)
    this.options.openChannel?.admit(sesh.id)
    const state = this.openRunning(sesh)
    const terminals = running
      .flatMap(({ tabId, meta }) => {
        const number = terminalNumberOf(sesh.id, tabId)
        const openedAt = saved?.terminals.find((tab) => tab.number === number)?.openedAt ?? Date.now()
        return number === undefined
          ? []
          : [{ id: tabId, number, shell: meta.shell ?? 'Terminal', shellId: meta.shellId, openedAt }]
      })
      .sort((a, b) => a.number - b.number)
    for (const { shellId, ...tab } of terminals) addTerminalTab(state, tab, shellId)
    if (saved) this.restoreTabs(state, sesh.id, saved)
    if (sesh.wait) this.timeWait(sesh.id, sesh.wait.until)
    this.follow(sesh, state)
    this.updateTitle(sesh.id)
  }

  /** Brings back a restored sesh's Markdown tabs and the tab it showed. */
  private restoreTabs(state: OpenState, seshId: string, saved: SavedSesh): void {
    for (const { number, path: filePath, openedAt } of saved.markdown) {
      this.addMarkdown(state, seshId, number, filePath, openedAt)
    }
    const shownTabId = savedShownTabId(seshId, saved.shownTab)
    if (this.hasTab(shownTabId)) state.shownTabId = shownTabId
  }

  /** Opens a sesh with no process: its conversation ended before sesh restarted, or it could not be restored. */
  private openWithoutConversation(sesh: Sesh, status: ConversationStatus, restoredFrom?: SavedSesh): void {
    this.options.store.update(sesh.id, () => sesh)
    this.open.set(sesh.id, { ...newOpenState(sesh.id, status), ...(restoredFrom ? { restoredFrom } : {}) })
  }

  /** A reopened sesh keeps its colour, unless an open sesh has taken it meanwhile. */
  private colourOnReopen(sesh: Sesh): number {
    const inUse = this.coloursInUse()
    return sesh.colour !== undefined && !inUse.includes(sesh.colour) ? sesh.colour : pickColour(inUse)
  }

  /** The sesh that holds a conversation now or held it before. */
  private holding(conversationId: string): Sesh | undefined {
    return this.options.store
      .all()
      .find((sesh) => sesh.conversationId === conversationId || sesh.pastConversationIds.includes(conversationId))
  }

  /**
   * Runs the agent on the sesh's conversation, new or resumed, once the folder, the agent and that the conversation
   * runs nowhere else are checked. Saves the sesh with `save`. An open sesh's `kept` state gives its tabs to the new one.
   */
  private launchChecked(sesh: Sesh, conversation: ConversationMode, save: () => void, kept?: OpenState): LaunchResult {
    const problem = (found: LaunchProblem): LaunchResult => ({ outcome: 'problem', problem: found })
    if (!isUsableFolder(sesh.folder)) return problem(folderUnavailable(sesh.folder))
    if (conversation === 'resume' && this.options.conversations.isRunningElsewhere(sesh.conversationId)) {
      return { outcome: 'in-use-elsewhere' }
    }
    const agent = this.locateAgent()
    if (!agent.found) return problem({ kind: 'agent-not-found', message: agent.message })

    const command = conversation === 'new' ? newConversationCommand : resumeConversationCommand
    const launchProblem = this.launch(
      sesh,
      (settingsFile) => command(this.commandOptions(agent.path, sesh, settingsFile)),
      save,
      kept,
    )
    if (launchProblem) return problem(launchProblem)
    this.updateTitle(sesh.id)
    this.emitChanged()
    return { outcome: 'opened', seshId: sesh.id }
  }

  /**
   * Writes again what each open sesh's agent is told, such as after the bookmarks changed. Conversations read it at
   * their next start, clear or resume.
   */
  refreshInstructions(): void {
    for (const seshId of this.open.keys()) {
      const sesh = this.options.store.get(seshId)
      // A sesh that never started its agent here (such as one that could not be restored) has no file to update.
      const { instructionsFile } = seshAgentFiles(this.options.seshesDir, seshId)
      if (!sesh || !existsSync(instructionsFile)) continue
      try {
        const temp = `${instructionsFile}.${process.pid}.tmp`
        writeFileSync(temp, this.instructionsFor(sesh.folder), 'utf8')
        renameSync(temp, instructionsFile)
      } catch (error) {
        console.warn(`What the agent is told could not be written for sesh ${seshId}:`, error)
      }
    }
  }

  private instructionsFor(folder: string): string {
    return this.options.agentInstructions?.(folder) ?? AGENT_INSTRUCTIONS
  }

  private openEnv(seshId: string, env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    return this.options.openChannel?.envFor(seshId, env) ?? env
  }

  private locateAgent(): LocateResult {
    return locateAgent({ agentPath: this.options.settings.get().agentPath, env: this.options.env })
  }

  private commandOptions(agentPath: string, sesh: Sesh, settingsFile: string): ConversationCommandOptions {
    return {
      agentPath,
      conversationId: sesh.conversationId,
      settingsFile,
      comSpec: envVar(this.options.env, 'ComSpec'),
    }
  }

  /**
   * Runs the agent for a sesh in its terminal, saves the sesh with `save` and follows which conversation it holds.
   * Shared by every way a sesh starts: new, reopened and adopted. The sesh's agent files are removed again when it
   * cannot start, and nothing is saved.
   */
  private launch(
    sesh: Sesh,
    command: (settingsFile: string) => LaunchCommand,
    save: () => void,
    kept?: OpenState,
  ): LaunchProblem | undefined {
    const seshDir = path.join(this.options.seshesDir, sesh.id)
    const files = agentFilesIn(seshDir)
    const launchCommand = command(files.settingsFile)
    try {
      writeAgentFiles(files, process.platform, this.instructionsFor(sesh.folder))
      this.options.terminals.start(sesh.id, {
        command: launchCommand,
        cwd: sesh.folder,
        env: this.openEnv(sesh.id, agentEnv(this.options.env)),
      })
    } catch (error) {
      // An open sesh's other terminals still use its channel.
      if (!kept) {
        this.options.openChannel?.release(sesh.id)
        rmSync(seshDir, { recursive: true, force: true })
      }
      return launchFailed(launchCommand.file, error)
    }
    save()
    this.follow(sesh, this.openRunning(sesh, kept))
    return undefined
  }

  /** Adds a sesh whose conversation runs, with the tabs of its `kept` state or none yet. */
  private openRunning(sesh: Sesh, kept?: OpenState): OpenState {
    const state = newOpenState(sesh.id, { state: 'running' })
    if (kept) {
      const { terminals, shellIds, shownTabId, nextTerminalNumber, markdown, nextMarkdownNumber } = kept
      Object.assign(state, { terminals, shellIds, shownTabId, nextTerminalNumber, markdown, nextMarkdownNumber })
      state.conversationRun = kept.conversationRun + 1
    }
    this.open.set(sesh.id, state)
    return state
  }

  /**
   * Follows what the sesh's agent does, from the start of its events file. What the file holds already (all of it
   * after a reconnect) sets the activity and the conversation, but notifies nothing.
   */
  private follow(sesh: Sesh, state: OpenState): void {
    const { eventsFile } = seshAgentFiles(this.options.seshesDir, sesh.id)
    const watcher = new ConversationWatcher({ eventsFile, conversationId: sesh.conversationId })
    watcher.on('conversation', (conversationId) => {
      this.options.store.update(sesh.id, (s) => ({ ...switchConversation(s, conversationId), lastActiveAt: now() }))
      this.updateTitle(sesh.id)
      this.emitChanged()
    })
    watcher.on('event', (event) => {
      if (state.interrupted && isStaleAfterInterrupt(event)) return
      if (event.name === 'UserPromptSubmit') state.interrupted = false
      const lookingAt = !state.catchingUp && (this.options.isLookingAt?.(sesh.id) ?? false)
      const before = state.activity
      this.setActivity(sesh.id, (activity) => activityAfter(activity, event, lookingAt, state.afterHelperQuestion))
      this.setBackground(sesh.id, (tasks) => backgroundAfter(tasks, event, Date.now()))
      if (state.activity !== before) state.afterHelperQuestion = helperQuestionReturn(before, state.activity, event)
      const kind = attentionKind(before, state.activity, event)
      if (kind && !state.catchingUp) this.emit('attention', sesh.id, { kind, event })
    })
    state.watcher = watcher
    state.catchingUp = true
    try {
      watcher.start()
    } finally {
      state.catchingUp = false
    }
    this.options.liveNames.start(() => this.refreshTitles())
  }

  /** Brings the titles of open seshes up to date with their conversations. */
  private refreshTitles(): void {
    const changed = [...this.open.keys()].filter((seshId) => this.updateTitle(seshId))
    if (changed.length > 0) this.emitChanged()
  }

  /**
   * Takes the title of the conversation a sesh holds, once it has one. Returns whether it changed. A name the user gave
   * wins over a title the agent made up, also once saved. A sesh keeps its title until its new conversation has one.
   */
  private updateTitle(seshId: string): boolean {
    const sesh = this.options.store.get(seshId)
    if (!sesh) return false
    const next = this.conversationTitle(sesh)
    if (!next || (next.title === sesh.title && next.titleGiven === (sesh.titleGiven ?? false))) return false
    this.options.store.update(seshId, (s) => ({
      ...s,
      title: next.title,
      ...(next.titleGiven ? { titleGiven: true } : {}),
    }))
    return true
  }

  /** The live name, then a saved title the user gave, then the agent's title, unless the user gave one already. */
  private conversationTitle(sesh: Sesh): { title: string; titleGiven: boolean } | undefined {
    const liveName = this.options.liveNames.nameOf(sesh.conversationId)
    if (liveName) return { title: liveName, titleGiven: true }
    const known = this.options.conversations.find(sesh.conversationId)
    if (!known?.title) return undefined
    if (known.titleGiven) return { title: known.title, titleGiven: true }
    return sesh.titleGiven ? undefined : { title: known.title, titleGiven: false }
  }

  /** A conversation that ends is kept as ended; a terminal whose shell ends closes its tab. */
  private onExit(tabId: string, exit: TerminalExit): void {
    const seshId = seshIdOfTab(tabId)
    const state = this.open.get(seshId)
    const halted = exit.hostLost === true || exit.stopped === true
    // The sesh's tabs are kept for Try again before its stop closes any of them.
    if (state && halted && !isRestoreProblem(state.status)) this.halted(seshId, state, exit)
    if (!isConversationTab(tabId)) {
      this.closeTerminal(tabId)
      return
    }
    if (!state || halted) return
    const unexpected = exit.exitCode !== 0 || exit.signal !== undefined
    state.status = { state: 'ended', exitCode: exit.exitCode, unexpected }
    endFollowing(state)
    state.backgroundTasks = NO_BACKGROUND_TASKS
    state.liveShells = undefined
    this.dropWait(seshId)
    this.updateSesh(seshId, (sesh) => ({ ...sesh, lastActiveAt: now() }))
    if (unexpected && !this.shuttingDown) this.emit('attention', seshId, { kind: 'ended', exitCode: exit.exitCode })
  }

  /**
   * The conversation stopped with its host, or the user stopped it. The sesh stays open as one that could not be
   * restored, so "Try again" resumes it with its tabs as they were.
   */
  private halted(seshId: string, state: OpenState, exit: TerminalExit): void {
    const sesh = this.options.store.get(seshId)
    endFollowing(state)
    if (sesh) {
      const kept = this.options.conversations.find(sesh.conversationId) !== undefined
      state.restoredFrom = { ...this.savedOf(seshId, sesh, state), ended: false, kept }
    }
    const problem = exit.stopped ? STOPPED_PROBLEM : HOST_LOST_PROBLEM
    this.dropWait(seshId)
    state.status = { state: 'ended', exitCode: -1, unexpected: !exit.stopped, restored: { problem } }
    this.updateSesh(seshId, (s) => ({ ...s, lastActiveAt: now() }))
    // The user stopped it, so nothing needs telling.
    if (!this.shuttingDown && !exit.stopped) this.emit('attention', seshId, { kind: 'ended', exitCode: -1 })
  }

  /** Changes what the agent of a running sesh does, and tells when it changed. */
  private setActivity(seshId: string, change: (activity: AgentActivity) => AgentActivity): void {
    const state = this.open.get(seshId)
    if (!state || state.status.state !== 'running') return
    const next = change(state.activity)
    if (next === state.activity) return
    state.activity = next
    this.emitChanged()
  }

  /** Changes what the agent of a running sesh runs in the background, and tells when what is shown changed. */
  private setBackground(seshId: string, change: (tasks: BackgroundTasks) => BackgroundTasks): void {
    const state = this.open.get(seshId)
    if (!state || state.status.state !== 'running') return
    const next = change(state.backgroundTasks)
    if (next === state.backgroundTasks) return
    const before = backgroundWork(state.backgroundTasks, state.liveShells)
    // A new list of commands is counted again from the next check, as it can name commands started since the last one.
    if (listedCommands(next) !== listedCommands(state.backgroundTasks)) state.liveShells = undefined
    state.backgroundTasks = next
    this.checkShells()
    if (!sameWork(before, backgroundWork(next, state.liveShells))) this.emitChanged()
  }

  /** Counts the shells under each conversation whose agent lists background commands, while any does. */
  private checkShells(): void {
    const count = this.options.shellsRunning
    const watched = [...this.open].filter(
      ([, state]) => state.status.state === 'running' && listedCommands(state.backgroundTasks) !== '',
    )
    if (!count || watched.length === 0 || this.shuttingDown) {
      clearInterval(this.shellCheck)
      this.shellCheck = undefined
      return
    }
    this.shellCheck ??= setInterval(() => {
      for (const [seshId, state] of this.open) {
        const commands = listedCommands(state.backgroundTasks)
        if (state.status.state !== 'running' || commands === '') continue
        void count(seshId)
          .catch(() => undefined)
          .then((shells) => this.setLiveShells(seshId, commands, shells))
      }
      this.checkShells()
    }, this.options.shellCheckMs ?? SHELL_CHECK_MS)
  }

  private setLiveShells(seshId: string, countedFor: string, shells: number | undefined): void {
    const state = this.open.get(seshId)
    // A count started before the agent listed its commands again belongs to the old list.
    if (!state || listedCommands(state.backgroundTasks) !== countedFor || state.liveShells === shells) return
    const before = backgroundWork(state.backgroundTasks, state.liveShells)
    state.liveShells = shells
    if (!sameWork(before, backgroundWork(state.backgroundTasks, shells))) this.emitChanged()
  }

  private updateSesh(seshId: string, change: (sesh: Sesh) => Sesh): void {
    this.options.store.update(seshId, change)
    this.emitChanged()
  }

  private emitChanged(): void {
    this.emit('changed', this.list())
  }
}

const HOST_LOST_PROBLEM = 'The sesh host stopped unexpectedly, so this conversation stopped. Try again to resume it.'
const STOPPED_PROBLEM = 'This sesh was stopped. Try again to resume it with its history.'
const RUNNING_ELSEWHERE = 'The conversation runs in a Claude Code outside sesh. End it there, then try again.'

/** How a sesh's conversation starts: new, or resumed after checking (or, when forced, not) that it runs elsewhere. */
type ConversationMode = 'new' | 'resume' | 'resume-forced'

function resumeMode(force: boolean): ConversationMode {
  return force ? 'resume-forced' : 'resume'
}

function now(): string {
  return new Date().toISOString()
}

/** An open sesh's state with no tabs but its conversation, which shows. */
function newOpenState(seshId: string, status: ConversationStatus): OpenState {
  return {
    status,
    activity: 'idle',
    backgroundTasks: NO_BACKGROUND_TASKS,
    conversationRun: 0,
    terminals: [],
    shellIds: new Map(),
    shownTabId: seshId,
    nextTerminalNumber: 1,
    markdown: [],
    nextMarkdownNumber: 1,
  }
}

/** Adds a terminal as the sesh's last tab; `shellId` is its kind of shell, when known. */
function addTerminalTab(state: OpenState, tab: TerminalTab, shellId: string | undefined): void {
  state.terminals.push(tab)
  if (shellId !== undefined) state.shellIds.set(tab.id, shellId)
  state.nextTerminalNumber = Math.max(state.nextTerminalNumber, tab.number + 1)
}

/** Stops following the sesh's agent: its conversation is over, so it does nothing. */
function endFollowing(state: OpenState): void {
  if (state.watcher) stopWatching(state.watcher)
  state.watcher = undefined
  state.activity = 'idle'
}

/** Reads what is left in the conversation's files, then stops following them. */
function stopWatching(watcher: ConversationWatcher): void {
  watcher.poll()
  watcher.stop()
}

/**
 * The agent's environment. Variables Claude Code sets for its own child processes are dropped, so an agent started
 * from a sesh launched inside a Claude Code session does not think it is nested.
 */
function agentEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const { CLAUDECODE: _nested, CLAUDE_CODE_ENTRYPOINT: _entrypoint, ...rest } = env
  return { ...rest, TERM: 'xterm-256color', COLORTERM: 'truecolor' }
}

/** A terminal's shell runs in sesh's own environment, cleaned the same way, so `claude` typed there is not nested. */
const shellEnv = agentEnv

/** The shown tab as kept for the next start. */
function shownTabToSave(state: OpenState): SavedSesh['shownTab'] {
  const terminal = state.terminals.find((tab) => tab.id === state.shownTabId)
  if (terminal) return terminal.number
  const markdown = state.markdown.find((tab) => tab.id === state.shownTabId)
  return markdown ? { markdown: markdown.number } : 'conversation'
}

function savedShownTabId(seshId: string, shownTab: SavedSesh['shownTab']): string {
  if (shownTab === 'conversation') return seshId
  return typeof shownTab === 'number' ? terminalTabId(seshId, shownTab) : markdownTabId(seshId, shownTab.markdown)
}

function isRestoreProblem(status: ConversationStatus): boolean {
  return status.state === 'ended' && status.restored?.problem !== undefined
}
