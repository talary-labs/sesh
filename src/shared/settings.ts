import { DEFAULT_BROWSER, type BrowserId } from './browsers'

export interface Settings {
  /** CSS font-family list used by every terminal. */
  fontFamily: string
  fontSize: number
  /** Full path to the agent executable. Empty means "find it automatically". */
  agentPath: string
  /** Whether switching to a sesh minimises the other seshes' web windows. */
  stepBackOtherWebWindows: boolean
  /** The id of the shell new terminals run (see `ShellChoice`). Empty means sesh chooses. */
  defaultShell: string
  /** Whether the seshes open when sesh last stopped open again when it starts. */
  restoreOnStart: boolean
  /** What happens when the agent in a sesh, or a tool started from it, opens a web page. */
  agentPages: AgentOpenChoice
  /** What happens when the agent in a sesh, or a tool started from it, opens a Markdown file. */
  agentMarkdown: AgentOpenChoice
  /** Whether the agent in a sesh is told which page the user is looking at there: always, after asking, or never. */
  agentThisPage: AgentOpenChoice
  /** The browser a sesh's web pages open in. */
  webBrowser: BrowserId
  /** Whether sesh offers to save pages opened again and again in a day as a bookmark. */
  suggestBookmarks: boolean
  /** Whether the Pages panel lists pages from the history of the browser sesh opens pages in. */
  pagesFromHistory: boolean
  /** Whether the agent in a sesh may list the pages of that history. */
  agentSeesHistory: boolean
  /** Whether the Active section groups the open seshes by folder, rather than one flat list. */
  groupActiveByFolder: boolean
  /** Whether the Conversations panel groups its entries by folder, rather than one list newest first. */
  groupConversationsByFolder: boolean
  /** Whether the Notifications panel and its unread count show only the shown sesh's notifications. */
  notificationsThisSeshOnly: boolean
  /** Whether the PC stays awake while any open sesh works, rather than only the seshes chosen one by one. */
  keepAwake: boolean
  /** The longest time one wait the agent declares may last. */
  longestWait: WaitLimit
  /** What closing the sesh window does while seshes run: ask, keep them running, or stop them. */
  whenClosingWithSeshes: CloseChoice
}

/** Ask each time, keep the seshes running, or stop them. */
export type CloseChoice = 'ask' | 'keep' | 'stop'

export const CLOSE_CHOICES: readonly CloseChoice[] = ['ask', 'keep', 'stop']

export function isCloseChoice(value: unknown): value is CloseChoice {
  return CLOSE_CHOICES.includes(value as CloseChoice)
}

/** The choices for the longest wait the agent may declare. */
export type WaitLimit = '30m' | '1h' | '2h' | '4h' | '8h' | '12h'

export const WAIT_LIMITS: readonly WaitLimit[] = ['30m', '1h', '2h', '4h', '8h', '12h']

export function isWaitLimit(value: unknown): value is WaitLimit {
  return WAIT_LIMITS.includes(value as WaitLimit)
}

/** A wait limit in milliseconds. */
export function waitLimitMs(limit: WaitLimit): number {
  const amount = Number.parseInt(limit, 10)
  return amount * (limit.endsWith('h') ? 60 : 1) * 60 * 1000
}

/** Open pages as the sesh's web windows, ask the user first, or open them outside sesh. */
export type AgentOpenChoice = 'always' | 'ask' | 'never'

export const AGENT_OPEN_CHOICES: readonly AgentOpenChoice[] = ['always', 'ask', 'never']

export function isAgentOpenChoice(value: unknown): value is AgentOpenChoice {
  return AGENT_OPEN_CHOICES.includes(value as AgentOpenChoice)
}

export type SettingsPatch = Partial<Settings>

export const FONT_SIZE_MIN = 8
export const FONT_SIZE_MAX = 32

export const DEFAULT_SETTINGS: Settings = {
  fontFamily: '"Cascadia Code", "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace',
  fontSize: 14,
  agentPath: '',
  stepBackOtherWebWindows: true,
  defaultShell: '',
  restoreOnStart: true,
  agentPages: 'always',
  agentMarkdown: 'always',
  agentThisPage: 'ask',
  webBrowser: DEFAULT_BROWSER,
  suggestBookmarks: true,
  pagesFromHistory: true,
  agentSeesHistory: false,
  groupActiveByFolder: false,
  groupConversationsByFolder: true,
  notificationsThisSeshOnly: false,
  keepAwake: false,
  longestWait: '2h',
  whenClosingWithSeshes: 'ask',
}

/** The settings `after` changed from `before`, so saving them leaves settings changed elsewhere meanwhile alone. */
export function settingsChanges(before: Settings, after: Settings): SettingsPatch {
  const changes: Partial<Record<keyof Settings, unknown>> = {}
  for (const name of Object.keys(after) as (keyof Settings)[]) {
    if (after[name] !== before[name]) changes[name] = after[name]
  }
  return changes as SettingsPatch
}

export function clampFontSize(size: number): number {
  return Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(size)))
}
