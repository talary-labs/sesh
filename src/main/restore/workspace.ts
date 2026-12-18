import type { SavedGroup } from '../web/extension/sesh-groups'
import type { BrowserId } from '../../shared/browsers'
import type { Rect } from '../windows/placement'
import type { SavedSplit } from '../splits/splits'
import type { SavedSplitFloat } from '../windows/floating-splits'

/** What sesh keeps of an open sesh to bring it back after a restart. */
export interface SavedSesh {
  id: string
  /** The conversation it held, so `kept` belongs to this one and not an earlier one. */
  conversationId: string
  /** Whether the agent had saved the conversation, so its going missing is a problem rather than nothing said yet. */
  kept: boolean
  /** Whether its conversation had ended; such a sesh comes back without starting anything. */
  ended: boolean
  /** The tab it showed: its conversation, a terminal by number, or a Markdown file by number. */
  shownTab: 'conversation' | number | { markdown: number }
  terminals: SavedTerminal[]
  markdown: SavedMarkdown[]
}

export interface SavedMarkdown {
  number: number
  /** The file's full path. */
  path: string
  /** When it opened, in milliseconds since 1970. Missing in files written before tabs kept their order. */
  openedAt?: number
}

export interface SavedTerminal {
  number: number
  /** The kind of shell it ran (see `ShellChoice`). */
  shellId: string
  /** When it opened, in milliseconds since 1970. Missing in files written before tabs kept their order. */
  openedAt?: number
}

/** A tab's floating window place, and whether it floated. */
export interface SavedFloat {
  tabId: string
  bounds: Rect
  maximised: boolean
  floating: boolean
}

/** A web window a sesh owned. */
export interface SavedWebWindow {
  id: string
  seshId: string
  address: string
  /** The browser it was in. */
  browser: BrowserId
  title?: string
  /** The browser window's native handle, as text since JSON has no big integers. */
  handle?: string
  pid?: number
  /** Where it was when neither minimised nor maximised, in screen pixels. */
  bounds?: Rect
  /** When it opened, in milliseconds since 1970. Missing in files written before tabs kept their order. */
  openedAt?: number
  /** The window as sesh's browser extension names it, when sesh opened it through the extension. */
  extensionWindow?: string
}

/** Everything open in sesh, as kept for the next start. Seshes in the order they were opened. */
export interface Workspace {
  shownSeshId?: string
  seshes: SavedSesh[]
  floating: SavedFloat[]
  web: SavedWebWindow[]
  /** The splits: which seshes show together, and how. */
  splits?: SavedSplit[]
  /** The place of each split's floating window, and whether it floated. */
  floatingSplits?: SavedSplitFloat[]
  /** Which sesh each browser tab group is, by its key from sesh's browser extension. */
  groups?: SavedGroup[]
}

export const EMPTY_WORKSPACE: Workspace = { seshes: [], floating: [], web: [] }
