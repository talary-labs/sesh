import type { BackgroundItem, BackgroundWork } from '../../shared/sesh'
import { helperOf, type AgentEvent } from './agent-activity'

/** One task the agent last listed as running in the background. */
export interface BackgroundTask extends BackgroundItem {
  /** Commands, which run in a shell, are counted, and capped by the shells still running; the rest are listed. */
  counted: 'agent' | 'command' | 'other'
}

/** A helper the agent asked for in the background: what it was called, and when. */
interface Launch {
  description: string
  name?: string
  at: number
}

/** What sesh knows of the agent's background work. */
export interface BackgroundTasks {
  tasks: readonly BackgroundTask[]
  /** Helpers asked for, newest last, so a listed task can be given its name and start. */
  launches: readonly Launch[]
  /** When each helper agent started, by agent id. */
  starts: ReadonlyMap<string, number>
  /** Names of helpers waiting for work. */
  idleNames: ReadonlySet<string>
}

export const NO_BACKGROUND_TASKS: BackgroundTasks = { tasks: [], launches: [], starts: new Map(), idleNames: new Set() }

/**
 * The kind of each task type Claude Code lists in a turn's background tasks. Types left out (its own housekeeping, such
 * as memory saves) are not shown.
 */
const KINDS = new Map<string, BackgroundTask['counted']>([
  ['subagent', 'agent'],
  ['teammate', 'agent'],
  ['shell', 'command'],
  ['workflow', 'other'],
  ['monitor', 'other'],
  ['MCP task', 'other'],
  ['cloud session', 'other'],
])

const RUNNING = new Set(['running', 'pending'])

/** Tasks that only wait for news, such as the watch on an artifact page: listed, never counted as running. */
const WATCH = /^live updates for /i

/** How many launches and starts are kept: enough for any turn, small enough to forget old ones. */
const KEPT = 50

/** The background tasks after `event`, from those before it, at time `now`. */
export function backgroundAfter(state: BackgroundTasks, event: AgentEvent, now: number): BackgroundTasks {
  const { name, record } = event
  switch (name) {
    case 'Stop':
      return Array.isArray(record.background_tasks)
        ? { ...state, tasks: tasksIn(record.background_tasks, state, now) }
        : state
    case 'SubagentStop': {
      // A team member's task has an id of its own; its agent id is its name, then `@` and the team.
      const agentId = typeof record.agent_id === 'string' ? record.agent_id : undefined
      const name = agentId?.split('@')[0]
      const tasks = state.tasks.filter(
        (task) => task.id !== agentId && !(task.kind === 'agent' && name !== undefined && task.name === name),
      )
      return tasks.length === state.tasks.length ? state : { ...state, tasks }
    }
    case 'SubagentStart':
      return typeof record.agent_id === 'string'
        ? { ...state, starts: new Map([...state.starts, [record.agent_id, timeOf(record, now)] as const].slice(-KEPT)) }
        : state
    case 'PreToolUse':
      return withHelperBusy(isBackgroundLaunch(record) ? withLaunch(state, record, now) : state, event)
    case 'TeammateIdle':
      return typeof record.teammate_name === 'string' ? withIdle(state, record.teammate_name, true) : state
    case 'SessionStart':
      return record.source === 'compact' ? state : NO_BACKGROUND_TASKS
    case 'SessionEnd':
      return NO_BACKGROUND_TASKS
    default:
      return withHelperBusy(state, event)
  }
}

/** When the hook wrote the event, from its `at` in seconds, so events read again after a restart keep their time. */
function timeOf(record: Record<string, unknown>, now: number): number {
  return typeof record.at === 'number' && Number.isFinite(record.at) ? record.at * 1000 : now
}

function isBackgroundLaunch(record: Record<string, unknown>): boolean {
  return (
    (record.tool_name === 'Agent' || record.tool_name === 'Task') &&
    (record.background === true || typeof record.agent_name === 'string') &&
    typeof record.description === 'string'
  )
}

function withLaunch(state: BackgroundTasks, record: Record<string, unknown>, now: number): BackgroundTasks {
  const name = typeof record.agent_name === 'string' && record.agent_name !== '' ? record.agent_name : undefined
  const launch: Launch = { description: String(record.description), at: timeOf(record, now), ...(name ? { name } : {}) }
  return { ...state, launches: [...state.launches, launch].slice(-KEPT) }
}

/** A helper reporting work is no longer idle. A team member's id is its name, then `@` and the team. */
function withHelperBusy(state: BackgroundTasks, event: AgentEvent): BackgroundTasks {
  const name = helperOf(event)?.split('@')[0]
  return name && state.idleNames.has(name) ? withIdle(state, name, false) : state
}

function withIdle(state: BackgroundTasks, name: string, idle: boolean): BackgroundTasks {
  const idleNames = new Set(state.idleNames)
  if (idle) idleNames.add(name)
  else idleNames.delete(name)
  const tasks = state.tasks.map((task) => (task.name === name ? { ...task, idle } : task))
  return { ...state, idleNames, tasks }
}

/** The running tasks in a turn's list of background tasks, keeping what sesh knew of each. */
function tasksIn(list: unknown[], state: BackgroundTasks, now: number): BackgroundTask[] {
  const tasks: BackgroundTask[] = []
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) continue
    const { id, type, status, description, command } = entry as Record<string, unknown>
    const kind = typeof type === 'string' ? KINDS.get(type) : undefined
    // Code the agent left running is listed as a shell with no command. It runs inside the agent, so no shell is
    // found for it, and it is listed with the other tasks.
    const counted = kind === 'command' && (typeof command !== 'string' || command === '') ? 'other' : kind
    const running = status === undefined || (typeof status === 'string' && RUNNING.has(status))
    if (!counted || typeof id !== 'string' || !running || tasks.some((task) => task.id === id)) continue
    const text = typeof description === 'string' ? description : ''
    const known = state.tasks.find((task) => task.id === id)
    const launch = state.launches.findLast((candidate) => candidate.description === text)
    const name = known?.name ?? launch?.name
    tasks.push({
      id,
      kind: counted === 'agent' ? 'agent' : 'other',
      counted,
      description: text,
      startedAt: known?.startedAt ?? state.starts.get(id) ?? launch?.at ?? now,
      idle: (counted === 'other' && WATCH.test(text)) || (name !== undefined && state.idleNames.has(name)),
      ...(name ? { name } : {}),
    })
  }
  return tasks.sort((a, b) => a.startedAt - b.startedAt)
}

/**
 * What to show of the background work. `liveShells`, when known, is how many shells still run under the conversation:
 * a command that ended since the last list is not counted.
 */
export function backgroundWork(state: BackgroundTasks, liveShells?: number): BackgroundWork {
  const commands = listed(state, 'command').length
  return {
    agents: state.tasks.filter((task) => task.counted === 'agent' && !task.idle).length,
    commands: liveShells === undefined ? commands : Math.min(commands, liveShells),
    other: state.tasks.filter((task) => task.counted === 'other' && !task.idle).length,
    items: state.tasks.filter((task) => task.counted !== 'command').map(({ counted: _counted, ...item }) => item),
  }
}

/** The ids of the commands the agent last listed, so a count of shells is matched to the list it was made for. */
export function listedCommands(state: BackgroundTasks): string {
  return listed(state, 'command').join('\n')
}

function listed(state: BackgroundTasks, counted: BackgroundTask['counted']): string[] {
  return state.tasks.filter((task) => task.counted === counted).map((task) => task.id)
}

export function sameWork(a: BackgroundWork, b: BackgroundWork): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/**
 * Whether background work still runs after `event`, for a watcher that knows only whether it ran before, such as the
 * sesh host while no app is open. A finished turn tells for sure; a new or ended conversation ends it.
 */
export function stillInBackground(before: boolean, event: AgentEvent): boolean {
  const { name, record } = event
  if (name === 'Stop' && Array.isArray(record.background_tasks)) {
    const work = backgroundWork(backgroundAfter(NO_BACKGROUND_TASKS, event, 0))
    return work.agents + work.commands + work.other > 0
  }
  if (name === 'SessionStart') return record.source === 'compact' && before
  return name === 'SessionEnd' ? false : before
}
