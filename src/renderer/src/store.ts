import type { AgentRequest } from '../../shared/agent-requests'
import { splitOf, type Split } from '../../shared/splits'
import type { FloatingSplit } from '../../shared/floating'
import type { SeshDrag } from './split/drop-zones'
import type { BookmarkSuggestion } from '../../shared/bookmarks/suggestions'
import type { Bookmark, BookmarkDraft, BookmarkRef } from '../../shared/bookmarks/types'
import { create } from 'zustand'
import {
  DEFAULT_DO_NOT_DISTURB_DURATION,
  type DoNotDisturbEnded,
  type DoNotDisturbState,
} from '../../shared/do-not-disturb'
import type { SeshNotification } from '../../shared/notifications'
import type { Pin } from '../../shared/pins'
import type { OpenSesh, LaunchProblem } from '../../shared/sesh'
import type { ListEntry, ListLayout } from '../../shared/sesh-list'
import { DEFAULT_BROWSER, effectiveBrowser, type BrowserId } from '../../shared/browsers'
import type { Settings } from '../../shared/settings'
import type { CloseQuestion } from '../../shared/ipc'
import type { WebWindow } from '../../shared/web'
import { activeOrder, type ListFilter } from './list/list-view'
import { wrapIndex } from './key-input'

/** The dialog on screen, if any. One at a time. */
export type OpenDialog =
  | { kind: 'settings' }
  | { kind: 'help' }
  /** What changed in sesh, release by release. */
  | { kind: 'whats-new' }
  /** The notification history. */
  | { kind: 'notifications' }
  /** `action` says what could not be done: starting a new sesh, or opening an entry of the list. */
  | { kind: 'problem'; problem: LaunchProblem; action: 'start' | 'open' }
  /** The conversation of a list entry runs outside sesh; asks before opening it anyway. */
  | { kind: 'confirm-in-use'; entry: ListEntry }
  /** Closing a sesh while its conversation runs or a command may run in its terminals. */
  | { kind: 'confirm-close'; seshId: string; conversationRunning: boolean; busyTerminals: number }
  /** Closing sesh while seshes run: keep them running or stop them. */
  | { kind: 'close-sesh'; question: CloseQuestion }
  /** A newer sesh host waits until the busy one is restarted. */
  | { kind: 'update-waiting' }
  /** Closing a terminal tab while a command may run in it. */
  | { kind: 'confirm-close-terminal'; tabId: string; label: string }
  /** A pin's folder cannot be found; offers to unpin it. */
  | { kind: 'missing-pin'; folder: string }
  /** The search box over a sesh's bookmarks; with `start`, it opens straight on that bookmark's blanks. */
  | { kind: 'bookmark-search'; seshId: string; start?: BookmarkRef }
  /** The panel of bookmarks, favourites and visited pages, by site. */
  | { kind: 'pages' }
  /** The Bookmarks window, to add, change, pin and delete bookmarks. */
  | { kind: 'bookmarks' }
  /** Adding or changing one bookmark; `seshFolder` is the shown sesh's folder, offered as a folder for it. */
  | { kind: 'bookmark-form'; draft: BookmarkDraft; seshFolder?: string; back?: 'bookmarks' }

/** How long something in the list stays pointed out. */
const HIGHLIGHT_MS = 4000

/**
 * Something in the session list pointed out to the user for a moment, with a short message, such as a pin they tried
 * to pin again.
 */
export interface ListHighlight {
  /** What is pointed out: for a pin, its folder key (see `folderKey`). */
  key: string
  message: string
}

export interface AppState {
  /** The open seshes in the Active section's order, as last reported by the main process. */
  seshes: OpenSesh[]
  /** The sesh this window shows. */
  shownSeshId: string | null
  /** The tabs (see `src/shared/tabs.ts`) that float in a window of their own. */
  floatingTabIds: string[]
  /** The splits, as last reported by the main process. */
  splits: Split[]
  /** Whether sesh was updated since the user last opened What's new. */
  hasWhatsNew: boolean
  setHasWhatsNew: (hasNew: boolean) => void
  /** The split this window is the floating window of, or null in the main window. */
  ownSplitId: string | null
  /** The splits that float in windows of their own, as last reported by the main process. */
  floatingSplits: FloatingSplit[]
  setFloatingSplits: (floating: FloatingSplit[]) => void
  /** The sesh or pane being dragged to make or change a split, if any. */
  seshDrag: SeshDrag | null
  /** Whether the shown split is drawn tiled because the window is too narrow for its columns. */
  splitTooNarrow: boolean
  setSplits: (splits: Split[]) => void
  setSeshDrag: (drag: SeshDrag | null) => void
  setSplitTooNarrow: (tooNarrow: boolean) => void
  settings: Settings | null
  dialog: OpenDialog | null
  /** Messages from the main process not yet dismissed, oldest first. */
  notices: string[]
  /** Every entry of the session list, as last reported by the main process. */
  listEntries: ListEntry[]
  listLayout: ListLayout | null
  /** The list's search text. Updates from the main process leave them alone. */
  listFilter: ListFilter
  /** The pinned folders in the user's order, as last reported by the main process. */
  pins: Pin[]
  listHighlight: ListHighlight | null
  /** Every web window a sesh owns, as last reported by the main process. */
  webWindows: WebWindow[]
  /** Pages the agent or tools in seshes asked to open, waiting for the user. */
  agentRequests: AgentRequest[]
  /** The owner's own bookmarks, as last reported by the main process. */
  bookmarks: Bookmark[]
  /** Offers to save pages opened again and again as a bookmark, at most one per sesh. */
  bookmarkSuggestions: BookmarkSuggestion[]
  /** The notification history, newest first, as last reported by the main process. */
  notifications: SeshNotification[]
  /** Do not disturb for all seshes and the durations chosen last, as last reported by the main process. */
  doNotDisturb: DoNotDisturbState
  /** The ids of the notifications that arrived during a Do not disturb that ended, until the user closes their list. */
  arrivedIds: string[]
  /** The browsers installed, Edge first; null until the main process has said. */
  installedBrowsers: BrowserId[] | null
  /** The memory of each running sesh's terminals and the programs they started, in bytes, by sesh id. */
  memory: Record<string, number>
  setMemory: (memory: Record<string, number>) => void
  setSeshes: (seshes: OpenSesh[]) => void
  setFloatingTabIds: (tabIds: string[]) => void
  show: (seshId: string) => void
  /** Shows the sesh after or before the shown one, in the order the Active section draws. */
  showNeighbour: (step: 1 | -1) => void
  /** The Active section's order while it holds still, or null when it follows activity. */
  heldActiveOrder: string[] | null
  /** What holds the Active order: the pointer over its entries, the keyboard in them, or both. */
  activeHolds: { pointer: boolean; focus: boolean; drag: boolean }
  /** Starts or ends one reason to hold the Active order; it holds as it is while any reason remains. */
  holdActiveOrder: (reason: 'pointer' | 'focus' | 'drag', on: boolean) => void
  setSettings: (settings: Settings) => void
  setInstalledBrowsers: (browsers: BrowserId[]) => void
  openDialog: (dialog: OpenDialog) => void
  closeDialog: () => void
  addNotices: (messages: string[]) => void
  dismissNotice: () => void
  setListEntries: (entries: ListEntry[]) => void
  setListLayout: (layout: ListLayout) => void
  setListFilter: (change: Partial<ListFilter>) => void
  setPins: (pins: Pin[]) => void
  /** Points something out in the list for a few seconds. */
  highlightInList: (highlight: ListHighlight) => void
  clearListHighlight: () => void
  setWebWindows: (windows: WebWindow[]) => void
  setAgentRequests: (requests: AgentRequest[]) => void
  setBookmarks: (bookmarks: Bookmark[]) => void
  setBookmarkSuggestions: (suggestions: BookmarkSuggestion[]) => void
  setNotifications: (notifications: SeshNotification[]) => void
  setDoNotDisturb: (doNotDisturb: DoNotDisturbState) => void
  /** Adds what arrived during a Do not disturb that ended to the list shown for it. */
  addArrived: (ended: DoNotDisturbEnded) => void
  clearArrived: () => void
}

let highlightTimer: ReturnType<typeof setTimeout> | undefined

export const useAppStore = create<AppState>()((set, get) => ({
  seshes: [],
  shownSeshId: null,
  floatingTabIds: [],
  splits: [],
  hasWhatsNew: false,
  setHasWhatsNew: (hasWhatsNew) => set({ hasWhatsNew }),
  ownSplitId: null,
  floatingSplits: [],
  setFloatingSplits: (floatingSplits) => set((state) => fitted(state, { floatingSplits })),
  seshDrag: null,
  splitTooNarrow: false,
  setSplits: (splits) => set((state) => fitted(state, { splits })),
  setSeshDrag: (seshDrag) => {
    get().holdActiveOrder('drag', seshDrag !== null)
    set({ seshDrag })
  },
  setSplitTooNarrow: (splitTooNarrow) => set({ splitTooNarrow }),
  settings: null,
  dialog: null,
  notices: [],
  listEntries: [],
  listLayout: null,
  listFilter: { query: '' },
  pins: [],
  listHighlight: null,
  webWindows: [],
  agentRequests: [],
  bookmarks: [],
  bookmarkSuggestions: [],
  notifications: [],
  doNotDisturb: { lastForAll: DEFAULT_DO_NOT_DISTURB_DURATION, lastForSesh: DEFAULT_DO_NOT_DISTURB_DURATION },
  arrivedIds: [],
  installedBrowsers: null,
  memory: {},
  setMemory: (memory) => set({ memory }),
  setSeshes: (seshes) => set((state) => fitted(state, { seshes, shownSeshId: shownAfterChange(state, seshes) })),
  setFloatingTabIds: (floatingTabIds) => set({ floatingTabIds }),
  show: (seshId) => set({ shownSeshId: seshId }),
  showNeighbour: (step) =>
    set((state) => {
      const next = neighbourSesh(state, step)
      return next !== undefined && showableHere(state, next) ? { shownSeshId: next } : {}
    }),
  heldActiveOrder: null,
  activeHolds: { pointer: false, focus: false, drag: false },
  holdActiveOrder: (reason, on) =>
    set((state) => {
      const activeHolds = { ...state.activeHolds, [reason]: on }
      const holding = activeHolds.pointer || activeHolds.focus || activeHolds.drag
      const grouped = state.settings?.groupActiveByFolder ?? false
      const heldActiveOrder = !holding
        ? null
        : (state.heldActiveOrder ?? activeOrder(state.seshes, state.listEntries, grouped, null, state.splits))
      return { activeHolds, heldActiveOrder }
    }),
  setSettings: (settings) => set({ settings }),
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  addNotices: (messages) =>
    set((state) => ({ notices: [...state.notices, ...messages.filter((m) => !state.notices.includes(m))] })),
  dismissNotice: () => set((state) => ({ notices: state.notices.slice(1) })),
  setListEntries: (listEntries) => set({ listEntries }),
  setListLayout: (listLayout) => set({ listLayout }),
  setListFilter: (change) => set((state) => ({ listFilter: { ...state.listFilter, ...change } })),
  setPins: (pins) => set({ pins }),
  highlightInList: (listHighlight) => {
    clearTimeout(highlightTimer)
    set({ listHighlight })
    highlightTimer = setTimeout(() => set({ listHighlight: null }), HIGHLIGHT_MS)
  },
  clearListHighlight: () => {
    clearTimeout(highlightTimer)
    set({ listHighlight: null })
  },
  setWebWindows: (webWindows) => set({ webWindows }),
  setInstalledBrowsers: (installedBrowsers) => set({ installedBrowsers }),
  setAgentRequests: (agentRequests) => set({ agentRequests }),
  setBookmarks: (bookmarks) => set({ bookmarks }),
  setBookmarkSuggestions: (bookmarkSuggestions) => set({ bookmarkSuggestions }),
  setNotifications: (notifications) => set({ notifications }),
  setDoNotDisturb: (doNotDisturb) => set({ doNotDisturb }),
  addArrived: ({ notifications }) =>
    set((state) => ({ arrivedIds: [...new Set([...notifications.map(({ id }) => id), ...state.arrivedIds])] })),
  clearArrived: () => set({ arrivedIds: [] }),
}))

/** The sesh after or before the shown one, in the order the Active section draws. */
export function neighbourSesh(state: AppState, step: 1 | -1): string | undefined {
  const grouped = state.settings?.groupActiveByFolder ?? false
  const order = activeOrder(state.seshes, state.listEntries, grouped, state.heldActiveOrder, state.splits)
  if (order.length === 0) return undefined
  const index = state.shownSeshId === null ? -1 : order.indexOf(state.shownSeshId)
  return order[wrapIndex(index, step, order.length)]
}

type Shows = Pick<AppState, 'splits' | 'floatingSplits' | 'ownSplitId'>

/** Whether a sesh is in a split that floats in a window of its own. */
export function inFloatingSplit(state: Pick<Shows, 'splits' | 'floatingSplits'>, seshId: string): boolean {
  const split = splitOf(state.splits, seshId)
  return split !== undefined && state.floatingSplits.some(({ splitId }) => splitId === split.id)
}

/**
 * Whether this window is the one to show a sesh: a split's floating window shows that split's seshes, and the main
 * window every sesh that is in no floating split.
 */
export function showableHere(state: Shows, seshId: string): boolean {
  if (state.ownSplitId === null) return !inFloatingSplit(state, seshId)
  return splitOf(state.splits, seshId)?.id === state.ownSplitId
}

/** `change` to the state, with the shown sesh moved on when this window can no longer show it. */
function fitted(state: AppState, change: Partial<AppState>): Partial<AppState> {
  return { ...change, shownSeshId: fitShown({ ...state, ...change }) }
}

/** The sesh to show: the shown one while this window can show it, else another it can, or none. */
function fitShown(state: AppState): string | null {
  const shown = state.shownSeshId
  const isOpen = (seshId: string): boolean => state.seshes.some(({ sesh }) => sesh.id === seshId)
  if (state.ownSplitId !== null) {
    const split = state.splits.find(({ id }) => id === state.ownSplitId)
    const panes = split?.seshIds.filter(isOpen) ?? []
    if (shown !== null && panes.includes(shown)) return shown
    // Not before the main process has said which pane has the keyboard, so the one it kept is not replaced.
    const pane = state.floatingSplits.find(({ splitId }) => splitId === state.ownSplitId)?.shownSeshId
    if (pane === undefined) return null
    return panes.includes(pane) ? pane : (panes[0] ?? null)
  }
  // A sesh not listed yet has just started, and its entry comes with a later change.
  if (shown !== null && (!isOpen(shown) || showableHere(state, shown))) return shown
  const grouped = state.settings?.groupActiveByFolder ?? false
  const order = activeOrder(state.seshes, state.listEntries, grouped, state.heldActiveOrder, state.splits)
  return order.find((seshId) => showableHere(state, seshId)) ?? null
}

/** Which sesh to show after the list of open seshes changed. */
function shownAfterChange(state: AppState, seshes: OpenSesh[]): string | null {
  const shown = state.shownSeshId
  const isShown = ({ sesh }: OpenSesh): boolean => sesh.id === shown
  if (seshes.some(isShown)) return shown
  const closedIndex = state.seshes.findIndex(isShown)
  // Closed while in a split: a pane that is left, so the window keeps showing the split.
  const panes = shown === null ? undefined : splitOf(state.splits, shown)?.seshIds
  if (closedIndex !== -1 && panes) {
    const left = panes.filter((id) => seshes.some(({ sesh }) => sesh.id === id))
    const pane = left[Math.min(panes.indexOf(shown ?? ''), left.length - 1)]
    if (pane !== undefined) return pane
  }
  // Shown before and gone now, so closed: show the sesh that took its place, or the one before it.
  if (closedIndex !== -1) return seshes[Math.min(closedIndex, seshes.length - 1)]?.sesh.id ?? null
  // In neither list: a sesh that has just started, whose entry comes with a later change.
  return shown ?? seshes[0]?.sesh.id ?? null
}

/** The browser a sesh's pages open in when none is asked for, as the user's setting and the installed browsers say. */
export function useWebBrowser(): BrowserId {
  return useAppStore((state) => {
    const chosen = state.settings?.webBrowser ?? DEFAULT_BROWSER
    return (state.installedBrowsers && effectiveBrowser(chosen, state.installedBrowsers)) ?? chosen
  })
}

/** The split the main window shows, if the shown sesh is in one. */
export function shownSplit(state: Pick<AppState, 'splits' | 'shownSeshId'>): Split | undefined {
  return state.shownSeshId === null ? undefined : splitOf(state.splits, state.shownSeshId)
}

/** The open sesh the main window shows, if any. */
export function shownOpenSesh(state: Pick<AppState, 'seshes' | 'shownSeshId'>): OpenSesh | undefined {
  return state.seshes.find(({ sesh }) => sesh.id === state.shownSeshId)
}
