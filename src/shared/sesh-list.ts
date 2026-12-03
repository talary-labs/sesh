import { DEFAULT_PANELS, clonePanels, type PanelPlace } from './list-panels'

/** Fields every entry in the session list has. */
interface ListEntryBase {
  /** Absolute path of the folder the conversation runs in, exactly as recorded. Entries are grouped by it. */
  folder: string
  /** The conversation's title, once it has one. */
  title?: string
  /** The start of the first message, shown while there is no title. */
  firstPrompt?: string
  /** Time of the newest message (ISO 8601), or when the sesh started if it has none yet. */
  lastActiveAt: string
  /** Set when the folder is a git worktree. */
  worktree?: true
}

/** A sesh: open with its conversation running or ended, or closed. */
export interface SeshEntry extends ListEntryBase {
  kind: 'sesh'
  seshId: string
  /** The conversations the sesh holds and held, so hiding one of them hides the sesh that resumed it. */
  conversationIds: string[]
  state: 'running' | 'ended' | 'closed'
  /** The sesh's colour, an index into `SESH_COLOURS`, once it has one. */
  colour?: number
}

/** A conversation on the machine that no sesh holds, such as one started from a plain terminal. */
export interface ConversationEntry extends ListEntryBase {
  kind: 'conversation'
  conversationId: string
}

export type ListEntry = SeshEntry | ConversationEntry

/** How the session list is laid out. Kept across restarts. */
export interface ListLayout {
  /** Width of the list in pixels. */
  width: number
  /** Whether the list shows only its Active panel. */
  hidden: boolean
  /** Whether the whole list, Active included, is collapsed to a strip. */
  collapsed: boolean
  /** Folders whose groups are collapsed, by folder key (see `folderKey`). Hidden section groups have their own keys. */
  collapsedFolders: string[]
  /** Folders hidden from the folder groups, by folder key. */
  hiddenFolders: string[]
  /** Entries hidden from the folder groups, by sesh id or conversation id. */
  hiddenEntries: string[]
  /** The stack of panels, top first: their order, which are tabs together, the chosen tabs and their heights. */
  panels: PanelPlace[]
  /** Whether the Hidden section at the bottom of the Conversations panel shows its groups. */
  hiddenExpanded: boolean
  /** The expanded Hidden section's share of the height it shares with the folder groups, 0 to 1. */
  hiddenSize: number
}

export type ListLayoutPatch = Partial<ListLayout>

export const LIST_WIDTH_MIN = 200
export const LIST_WIDTH_MAX = 600

export const DEFAULT_LIST_LAYOUT: ListLayout = {
  width: 300,
  hidden: false,
  collapsed: false,
  collapsedFolders: [],
  hiddenFolders: [],
  hiddenEntries: [],
  panels: clonePanels(DEFAULT_PANELS),
  hiddenExpanded: false,
  hiddenSize: 0.4,
}

/** The least and most share the expanded Hidden section keeps, so neither part can vanish. */
export const HIDDEN_SIZE_MIN = 0.05
export const HIDDEN_SIZE_MAX = 0.95

/** Brings a share into range; one that is not a number gets the default. */
export function clampHiddenSize(size: number): number {
  if (!Number.isFinite(size)) return DEFAULT_LIST_LAYOUT.hiddenSize
  return Math.min(HIDDEN_SIZE_MAX, Math.max(HIDDEN_SIZE_MIN, size))
}

export function clampListWidth(width: number): number {
  return Math.min(LIST_WIDTH_MAX, Math.max(LIST_WIDTH_MIN, Math.round(width)))
}
