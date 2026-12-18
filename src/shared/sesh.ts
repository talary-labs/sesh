import type { DoNotDisturb } from './do-not-disturb'
import type { MarkdownTab, TerminalTab } from './tabs'

/** A sesh: one task, holding its conversation, folder and title. Persisted by the main process. */
export interface Sesh {
  /** The sesh's own id, stable for its whole life. */
  id: string
  /** Absolute path of the folder the conversation runs in. Any folder, git or not. */
  folder: string
  /** The conversation's title, once the user or the agent has given it one. */
  title?: string
  /** Whether the user gave the title, so a title the agent made up never replaces it. */
  titleGiven?: boolean
  /** The conversation the sesh holds now. */
  conversationId: string
  /** Conversations the sesh held before, newest first (for example after /clear). */
  pastConversationIds: string[]
  createdAt: string
  /** When the user last reopened the sesh after it was closed; never set for one not reopened yet. */
  openedAt?: string
  lastActiveAt: string
  /** Whether the sesh is open now. */
  open: boolean
  /** Index into `SESH_COLOURS`. Given when the sesh opens; records from before colours have none until then. */
  colour?: number
  /** The sesh's own Do not disturb; none when not set. */
  doNotDisturb?: DoNotDisturb
  /** Whether the PC stays awake while the sesh works, even when the setting is off. Off when not set. */
  keepAwake?: boolean
  /** What the agent said it waits for outside this PC; gone once the wait ends. */
  wait?: AgentWait
}

/** A wait the agent declared for work outside this PC, such as a CI run. Times are in milliseconds since 1970. */
export interface AgentWait {
  until: number
  startedAt: number
  /** What it waits for, in the agent's words. */
  reason?: string
}

/** The longest text kept of what a wait is for. */
export const MAX_WAIT_REASON_LENGTH = 200

/** The shortest wait sesh counts. */
export const MIN_WAIT_MS = 60_000

/** What a wait is for, on one line and cut to `MAX_WAIT_REASON_LENGTH`; undefined when nothing is left. */
export function waitReason(text: string | undefined): string | undefined {
  const reason = text?.replace(/\s+/g, ' ').trim().slice(0, MAX_WAIT_REASON_LENGTH).trim()
  return reason || undefined
}

/** The sesh without its declared wait. */
export function withoutWait(sesh: Sesh): Sesh {
  const { wait: _wait, ...rest } = sesh
  return rest
}

/** Whether a value is a wait as sesh keeps it. */
export function isAgentWait(value: unknown): value is AgentWait {
  if (typeof value !== 'object' || value === null) return false
  const { until, startedAt, reason } = value as Record<string, unknown>
  return (
    typeof until === 'number' &&
    Number.isFinite(until) &&
    typeof startedAt === 'number' &&
    Number.isFinite(startedAt) &&
    (reason === undefined || (typeof reason === 'string' && reason.length <= MAX_WAIT_REASON_LENGTH))
  )
}

/** Whether a sesh's conversation is still running. Not persisted: it only exists while sesh runs. */
export type ConversationStatus =
  | { state: 'running' }
  | {
      state: 'ended'
      exitCode: number
      unexpected: boolean
      /**
       * Set on a sesh brought back after sesh restarted without running its conversation, which therefore has no
       * screen: it had ended before, or `problem` says why it could not be resumed.
       */
      restored?: { problem?: string }
    }

/**
 * What the agent of an open sesh does: works on a turn, waits for the user's answer or permission, or finished a turn
 * the user has not looked at yet. Not persisted.
 */
export type AgentActivity = 'idle' | 'working' | 'question' | 'done'

/** One helper agent or other task the agent of an open sesh runs in the background. */
export interface BackgroundItem {
  id: string
  kind: 'agent' | 'other'
  /** The name the agent gave a helper, when it gave one. */
  name?: string
  description: string
  /** When it started, in milliseconds since 1970, as near as sesh knows. */
  startedAt: number
  /** Whether it is a helper waiting for work, or a watch, neither of which is counted as running. */
  idle: boolean
}

/** How many of each kind of background work run. */
export type BackgroundCounts = Pick<BackgroundWork, 'agents' | 'commands' | 'other'>

/** What the agent of an open sesh still runs in the background. Not persisted. */
export interface BackgroundWork {
  /** Helper agents at work. */
  agents: number
  /** Shell commands. */
  commands: number
  /** Anything else, such as workflows and monitors. */
  other: number
  /** The helpers, idle ones too, and other tasks, oldest first; commands are only counted. */
  items: BackgroundItem[]
  /** The wait the agent declared, while one runs. */
  wait?: AgentWait
}

export const NO_BACKGROUND_WORK: BackgroundWork = { agents: 0, commands: 0, other: 0, items: [] }

export function backgroundTotal(work: BackgroundCounts): number {
  return work.agents + work.commands + work.other
}

/** How many background jobs run, a declared wait counting as one. */
export function backgroundJobs(work: BackgroundCounts & Pick<BackgroundWork, 'wait'>): number {
  return backgroundTotal(work) + (work.wait ? 1 : 0)
}

/** An activity sesh shows an icon for; background means the agent is free while its background work runs. */
export type ShownActivity = Exclude<AgentActivity, 'idle'> | 'background'

/**
 * The activity to show for a sesh: none while its conversation is not running. Background work, a declared wait
 * included, shows only when nothing else does.
 */
export function shownActivity(
  status: ConversationStatus | undefined,
  activity: AgentActivity,
  background: BackgroundWork = NO_BACKGROUND_WORK,
): ShownActivity | undefined {
  if (status?.state !== 'running') return undefined
  if (activity !== 'idle') return activity
  return backgroundJobs(background) > 0 ? 'background' : undefined
}

/** Whether the sesh's conversation tab has a terminal screen to show. */
export function hasConversationScreen(status: ConversationStatus): boolean {
  return status.state === 'running' || status.restored === undefined
}

/** An open sesh, as the renderer sees it. */
export interface OpenSesh {
  sesh: Sesh
  status: ConversationStatus
  /** Always idle while the conversation is not running. */
  activity: AgentActivity
  /** None while the conversation is not running. */
  background: BackgroundWork
  /** The sesh's terminals besides its conversation, in the order they opened. */
  terminals: TerminalTab[]
  /** The Markdown files it shows as tabs, in the order they opened. */
  markdown: MarkdownTab[]
  /** The tab the sesh shows: its id (the sesh id for the conversation). */
  shownTabId: string
  /** How many times the conversation started again in the open sesh; missing until it has. */
  conversationRun?: number
}

export type LaunchProblem =
  | { kind: 'agent-not-found'; message: string }
  | { kind: 'folder-unavailable'; message: string }
  | { kind: 'launch-failed'; message: string }
  /** A conversation to adopt is no longer on the machine. */
  | { kind: 'conversation-missing'; message: string }

/** What came of starting a sesh, reopening one or adopting a conversation into one. */
export type LaunchResult =
  | { outcome: 'opened'; seshId: string }
  | { outcome: 'problem'; problem: LaunchProblem }
  /** The conversation runs in a Claude Code outside sesh; nothing was opened. Ask, then try again with force. */
  | { outcome: 'in-use-elsewhere' }
