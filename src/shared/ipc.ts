import type { AgentRequest } from './agent-requests'
import type { PagePin, PagesList } from './pages'
import type { WhatsNew } from './release-notes'
import type { JoinPlace, SeshDrag, Split, SplitLayout } from './splits'
import type { FloatingSplit } from './floating'
import type {
  Bookmark,
  BookmarkDraft,
  BookmarkRef,
  BookmarksOverview,
  OpenBookmarkResult,
  SaveBookmarkResult,
  SeshBookmarks,
} from './bookmarks/types'
import type { BookmarkSuggestion, SuggestionAnswer } from './bookmarks/suggestions'
import type { ExtensionStatus } from './extension'
import type { DoNotDisturbDuration, DoNotDisturbEnded, DoNotDisturbState } from './do-not-disturb'
import type { MarkdownContent } from './markdown'
import type { SeshNotification } from './notifications'
import type { AddPinResult, Pin } from './pins'
import type { LaunchResult, OpenSesh } from './sesh'
import type { ListEntry, ListLayout, ListLayoutPatch } from './sesh-list'
import type { InstalledBrowser } from './browsers'
import type { Settings, SettingsPatch } from './settings'
import type { ShellList } from './shells'
import type { CloseWebOutcome, OpenWebResult, TagState, WebWindow } from './web'

/** A desktop notification shown with toasts in memory, as the end-to-end tests see it. */
export interface ShownToast {
  index: number
  seshId: string
  title: string
  body: string
}

/** The screen of a terminal: its serialized screen and scrollback, ready to write into a terminal of the same size. */
export interface TerminalSnapshot {
  data: string
  cols: number
  rows: number
  /** Set when the screen ran with no window showing it, so the program in it may need to draw it again. */
  redraw?: boolean
}

/** A window showing a terminal. Its output, input and size changes go by `viewId`. */
export interface TerminalView {
  viewId: string
  snapshot: TerminalSnapshot
}

export type TerminalMenuChoice = 'copy' | 'paste' | null

/** One zoom step: bigger (1), smaller (-1) or back to the default size (0). */
export type ZoomStep = 1 | -1 | 0

/** Request and reply channels (renderer invokes, main handles). */
export interface InvokeChannels {
  'seshes:list': { args: []; result: OpenSesh[] }
  'seshes:pick-folder': { args: []; result: string | null }
  'seshes:start': { args: [folder: string]; result: LaunchResult }
  'seshes:close': { args: [seshId: string]; result: void }
  'seshes:reopen': { args: [seshId: string, force: boolean]; result: LaunchResult }
  'seshes:adopt': { args: [conversationId: string, force: boolean]; result: LaunchResult }
  /**
   * Brings forward the window showing an open sesh's terminal (its floating window, or the main window). With
   * `takeKeyboard` that window becomes active and its terminal gets the keyboard.
   */
  'seshes:focus': { args: [seshId: string, takeKeyboard: boolean]; result: void }
  /**
   * Says that the window asking now shows an open sesh, having moved to it by itself. Nothing happens when that sesh
   * shows in another window, such as its split's floating window.
   */
  'seshes:shows': { args: [seshId: string]; result: void }
  'seshes:set-keep-awake': { args: [seshId: string, keepAwake: boolean]; result: void }
  /** Ends the wait the agent of an open sesh declared. */
  'seshes:end-wait': { args: [seshId: string]; result: void }
  /** Shows one of an open sesh's tabs: its conversation (the sesh id), a terminal or a Markdown file. */
  'seshes:show-tab': { args: [tabId: string]; result: void }
  /** How many of an open sesh's terminals may be running a command. */
  'seshes:busy-terminals': { args: [seshId: string]; result: number }
  /** The sesh the main window showed when sesh last stopped, while it is open; null when there is none. */
  'seshes:shown': { args: []; result: string | null }
  /** Tries again to bring back an open sesh that could not be restored. */
  'seshes:retry': { args: [seshId: string]; result: void }
  /** Resolves to why the conversation could not start again, or null. */
  'seshes:resume': { args: [seshId: string]; result: string | null }
  /** Floats a tab of an open sesh in a window of its own, or docks it back when it floats. */
  'floating:toggle': { args: [tabId: string]; result: void }
  /** Docks a floating tab back into the main window. */
  'floating:dock': { args: [tabId: string]; result: void }
  /** The ids of the tabs that float now. */
  'floating:list': { args: []; result: string[] }
  'splits:list': { args: []; result: Split[] }
  /** Puts an open sesh beside another, making or growing a split. Resolves to `'full'` when there is no room. */
  'splits:join': { args: [seshId: string, targetSeshId: string, place: JoinPlace]; result: 'joined' | 'full' }
  /** Two seshes of one split change places. */
  'splits:swap': { args: [seshId: string, otherSeshId: string]; result: void }
  /** Takes a sesh out of its split; it stays open. */
  'splits:leave': { args: [seshId: string]; result: void }
  /** Lets one pane fill its split, the others hidden but kept; or shows every pane of its split again. */
  'splits:set-maximised': { args: [seshId: string, maximised: boolean]; result: void }
  /** Floats a split in a window of its own; the pane with the keyboard keeps it there. */
  'splits:float': { args: [splitId: string, shownSeshId: string | null]; result: void }
  /** Docks a floating split back into the main window. */
  'splits:dock': { args: [splitId: string]; result: void }
  /** The splits that float now. */
  'splits:floating': { args: []; result: FloatingSplit[] }
  /** Says to every window that a sesh or pane is being dragged, or with null that the drag ended. */
  'splits:set-drag': { args: [drag: SeshDrag | null]; result: void }
  'splits:set-layout': { args: [splitId: string, layout: SplitLayout]; result: void }
  /** Sets the sizes of a split's rows and panes, as shares. */
  'splits:set-shares': { args: [splitId: string, rowShares: number[], columnShares: number[][]]; result: void }
  'list:entries': { args: []; result: ListEntry[] }
  'list:layout': { args: []; result: ListLayout }
  'list:update-layout': { args: [patch: ListLayoutPatch]; result: ListLayout }
  'pins:list': { args: []; result: Pin[] }
  'pins:pick-folder': { args: []; result: string | null }
  'pins:add': { args: [folder: string]; result: AddPinResult }
  'pins:remove': { args: [folder: string]; result: void }
  'pins:move': { args: [folder: string, toIndex: number]; result: void }
  'pins:add-conversation': { args: [conversationId: string, folder: string]; result: AddPinResult }
  'pins:remove-conversation': { args: [conversationId: string]; result: void }
  /** Starts showing a tab's terminal in this window. A tab id is a sesh id for its conversation. */
  'terminal:attach': { args: [tabId: string]; result: TerminalView }
  /** Reads a tab's screen without showing it. Used by the end-to-end tests. */
  'terminal:snapshot': { args: [tabId: string]; result: TerminalSnapshot }
  /**
   * Opens a new terminal in an open sesh's folder, as its last tab, and shows it: the shell with `shellId`, or the
   * default when null. Resolves to its tab id.
   */
  'terminals:open': { args: [seshId: string, shellId: string | null]; result: string }
  /** The shells installed now, and which one a new terminal runs by default. */
  'terminals:shells': { args: []; result: ShellList }
  /** Ends a sesh's terminal and closes its tab. */
  'terminals:close': { args: [tabId: string]; result: void }
  /** Whether a command may still be running in a sesh's terminal. */
  'terminals:busy': { args: [tabId: string]; result: boolean }
  'terminal:context-menu': { args: [hasSelection: boolean]; result: TerminalMenuChoice }
  /** Pastes the clipboard into what has the keyboard in the calling window, as Ctrl+V does. */
  'terminal:paste': { args: []; result: void }
  /** Opens a link the user clicked in a tab's terminal, with the pages of that tab's sesh. */
  'terminal:open-link': { args: [tabId: string, url: string]; result: void }
  /**
   * Lets the user pick a Markdown file, starting in the sesh's folder, and shows it as a tab of the sesh. Resolves to
   * its tab id, or null when the user cancels.
   */
  'markdown:pick-and-open': { args: [seshId: string]; result: string | null }
  /** Shows a Markdown file as a tab of an open sesh, or its tab when it is open already. Resolves to its tab id. */
  'markdown:open': { args: [seshId: string, filePath: string]; result: string }
  /** Closes a Markdown tab; the file stays as it is. */
  'markdown:close': { args: [tabId: string]; result: void }
  /** What a Markdown tab shows now; null when it is not an open Markdown tab. */
  'markdown:read': { args: [tabId: string]; result: MarkdownContent | null }
  /** Shows a Markdown tab's file selected in the file manager. Resolves to why it could not, or null. */
  'markdown:show-in-folder': { args: [tabId: string]; result: string | null }
  'settings:get': { args: []; result: Settings }
  'settings:update': { args: [patch: SettingsPatch]; result: Settings }
  'settings:zoom': { args: [step: ZoomStep]; result: Settings }
  'clipboard:write-text': { args: [text: string]; result: void }
  /** Opens a folder sesh lists or has pinned in the file manager. Resolves to why it could not, or null. */
  'shell:open-folder': { args: [folder: string]; result: string | null }
  /** Opens a web address for an open sesh in a new browser window it owns. */
  'web:open': { args: [seshId: string, text: string]; result: OpenWebResult }
  /** Every web window a sesh owns. */
  'web:list': { args: []; result: WebWindow[] }
  /** The browsers installed on this computer, Edge first. */
  'web:browsers': { args: []; result: InstalledBrowser[] }
  /** Brings one web window forward and gives it the keyboard. */
  'web:bring-forward': { args: [windowId: string]; result: void }
  /** Selects one browser tab of a web window, through sesh's browser extension, and brings the window forward. */
  'web:show-tab': { args: [windowId: string, tabId: number]; result: void }
  /** Closes one browser tab of a web window, through sesh's browser extension. */
  'web:close-tab': { args: [windowId: string, tabId: number]; result: void }
  /** Whether sesh's browser extension is connected, and where it is to load it. */
  'extension:status': { args: []; result: ExtensionStatus }
  /** Opens the extension's folder in the file manager. Resolves to why it could not, or null. */
  'extension:open-folder': { args: []; result: string | null }
  /** Takes a web window out of its sesh and closes its page: its browser tab, or the window when it is the only tab. */
  'web:close': { args: [windowId: string]; result: CloseWebOutcome }
  /** With Edge in memory (`SESH_FAKE_EDGE=1`), the user closes a web window in Edge. Used by the end-to-end tests. */
  'web:test-close': { args: [windowId: string]; result: void }
  /** With browsers in memory, the user adds a tab named `name` to a web window. Used by the end-to-end tests. */
  'web:test-add-tab': { args: [windowId: string, name: string]; result: void }
  /** With browsers in memory, Edge opens a window on `site` as sesh's extension asked. Used by the end-to-end tests. */
  'web:test-open-window': { args: [site: string]; result: void }
  /** With browsers in memory, the page in a web window gets a new title. Used by the end-to-end tests. */
  'web:test-retitle': { args: [windowId: string, title: string]; result: void }
  /** With browsers in memory, the user quits them all. Used by the end-to-end tests. */
  'web:test-quit-edge': { args: []; result: void }
  /** The pages and Markdown files the agent or tools in seshes asked to open, waiting for the user. */
  'agent-requests:list': { args: []; result: AgentRequest[] }
  /** Opens a waiting page or Markdown file in its sesh. Resolves to why it did not open, or null. */
  'agent-requests:open': { args: [requestId: string]; result: string | null }
  'agent-requests:dismiss': { args: [requestId: string]; result: void }
  /** With browsers in memory, the addresses and files opened outside sesh. Used by the end-to-end tests. */
  'agent-requests:test-opened-outside': { args: []; result: string[] }
  /** What the Pages panel lists for an open sesh, or with null for no sesh: bookmarks, favourites and history. */
  'pages:list': { args: [seshId: string | null]; result: PagesList }
  /** Keeps a site or a page at the top of the Pages panel, or no longer. */
  'pages:pin': { args: [pin: PagePin, pinned: boolean]; result: void }
  /** Opens a page in an open sesh, or with null in the browser outside sesh. Resolves to why it could not, or null. */
  'pages:open': { args: [seshId: string | null, address: string]; result: string | null }
  /** The owner's own bookmarks. */
  'bookmarks:list': { args: []; result: Bookmark[] }
  /** The owner's bookmarks and the bookmarks files of the open seshes' folders, for the Bookmarks window. */
  'bookmarks:overview': { args: []; result: BookmarksOverview }
  /** What the search box lists for an open sesh: its bookmarks by section, and the browser's favourites. */
  'bookmarks:for-sesh': { args: [seshId: string]; result: SeshBookmarks }
  /** Adds a bookmark, or changes the one with the draft's id. */
  'bookmarks:save': { args: [draft: BookmarkDraft]; result: SaveBookmarkResult }
  'bookmarks:delete': { args: [id: string]; result: void }
  /** Opens a bookmark in an open sesh with the blank values given, then the defaults. */
  'bookmarks:open': {
    args: [seshId: string, ref: BookmarkRef, values: Record<string, string>]
    result: OpenBookmarkResult
  }
  /** Copies a favourite or a folder's bookmark into the owner's own, under a free name. */
  'bookmarks:copy': { args: [name: string, address: string, tags: string[]]; result: SaveBookmarkResult }
  /** The offers to save pages opened again and again as a bookmark. */
  'bookmark-suggestions:list': { args: []; result: BookmarkSuggestion[] }
  /** Answers an offer; for 'save', resolves to the bookmark to fill in, else null. */
  'bookmark-suggestions:answer': { args: [id: string, answer: SuggestionAnswer]; result: BookmarkDraft | null }
  /** Shows the folder picker for a bookmark's folders. Resolves to null when the user cancels. */
  'bookmarks:pick-folder': { args: []; result: string | null }
  /** For a tag window: what it shows, or null when its web window has no tag. */
  'tag:state': { args: [windowId: string]; result: TagState | null }
  /** The notification history, newest first. */
  'do-not-disturb:state': { args: []; result: DoNotDisturbState }
  /**
   * Turns Do not disturb on for a sesh, or for all seshes with null, for `duration`, or for the duration remembered
   * with null.
   */
  'do-not-disturb:turn-on': { args: [seshId: string | null, duration: DoNotDisturbDuration | null]; result: void }
  /** Turns Do not disturb off for a sesh, or for all seshes with null. */
  'do-not-disturb:turn-off': { args: [seshId: string | null]; result: void }
  /** What ended Do not disturbs listed that no window has taken yet; null when there is nothing. Taken once. */
  'do-not-disturb:take-ended': { args: []; result: DoNotDisturbEnded | null }
  'notifications:list': { args: []; result: SeshNotification[] }
  'notifications:mark-read': { args: [id: string]; result: void }
  'notifications:mark-done': { args: [id: string]; result: void }
  /** Marks every notification done, or only the given sesh's. */
  'notifications:mark-all-done': { args: [seshId?: string]; result: void }
  /** Removes the done notifications from the history, or only the given sesh's. */
  'notifications:clear-done': { args: [seshId?: string]; result: void }
  /** With toasts in memory (`SESH_FAKE_NOTIFICATIONS=1`), the toasts shown so far. Used by the end-to-end tests. */
  'notifications:test-shown': { args: []; result: ShownToast[] }
  /** With toasts in memory, the user clicks the toast at `index`. Used by the end-to-end tests. */
  'notifications:test-click': { args: [index: number]; result: void }
  /** Whether sesh was updated since the user last opened What's new. */
  'whats-new:has-new': { args: []; result: boolean }
  /** The releases the installed sesh has, for the What's new dialog as it opens; after it there is nothing new. */
  'whats-new:open': { args: []; result: WhatsNew }
  /** The text of a feature's page, or null when it cannot be had. */
  'whats-new:page': { args: [version: string, file: string]; result: string | null }
  /** The user has looked at a feature. */
  'whats-new:seen': { args: [version: string, file: string]; result: void }
  /** Opens a web link of a page in the user's browser. */
  'whats-new:open-link': { args: [address: string]; result: void }
  'app:notices': { args: []; result: string[] }
  'app:quit': { args: []; result: void }
  /** The user's answer to the close question: keep the seshes running or stop them, and whether to remember it. */
  'app:close-answer': { args: [answer: CloseAnswer, remember: boolean]; result: void }
  /** Stops the sesh host and resumes every sesh in a new one, for an update that waits. */
  'app:restart-host': { args: []; result: void }
}

/** What the user chose when closing sesh with seshes running. */
export type CloseAnswer = 'keep' | 'stop'

/** What the close question needs to say. */
export interface CloseQuestion {
  /** How many seshes run. */
  running: number
  /** Whether the desktop may show no icons by the clock, so the question says how to stop the seshes later. */
  mayLackTray: boolean
}

/** Fire-and-forget channels from renderer to main, used where latency matters. */
export interface SendChannels {
  'terminal:input': [viewId: string, data: string]
  'terminal:resize': [viewId: string, cols: number, rows: number]
  'terminal:detach': [viewId: string]
}

/** Events from main to renderer. */
export interface EventChannels {
  'seshes:changed': [seshes: OpenSesh[]]
  /** To the main window: show this sesh and give its terminal the keyboard, for example after it docked back. */
  'seshes:show-requested': [seshId: string]
  /** The ids of the tabs that float, after any of them floated or docked. */
  'floating:changed': [tabIds: string[]]
  'splits:changed': [splits: Split[]]
  'splits:floating-changed': [floating: FloatingSplit[]]
  /** A sesh or pane is being dragged in some window, or with null no longer. */
  'splits:drag': [drag: SeshDrag | null]
  'list:changed': [entries: ListEntry[]]
  /** The main process changed the layout itself, such as forgetting hidden ids no longer in the list. */
  'list:layout-changed': [layout: ListLayout]
  /** Every web window a sesh owns, after any of them opened, closed or got a new title. */
  'web:changed': [windows: WebWindow[]]
  /** Whether sesh's browser extension is connected, after it connected or went away. */
  'extension:changed': [status: ExtensionStatus]
  /** The pages and files waiting for the user to open them, after any was asked for, opened or dismissed. */
  'agent-requests:changed': [requests: AgentRequest[]]
  /** What a Markdown tab shows changed, such as its file's text. */
  'markdown:changed': [tabId: string, content: MarkdownContent]
  /** The offers to save pages as a bookmark, after any was made or answered. */
  'bookmark-suggestions:changed': [suggestions: BookmarkSuggestion[]]
  /** Do not disturb for all seshes, or a remembered duration, changed. */
  'do-not-disturb:changed': [state: DoNotDisturbState]
  /** A Do not disturb ended and something arrived while it was on. */
  'do-not-disturb:ended': [ended: DoNotDisturbEnded]
  /** The notification history, after any notification was added, read, done or cleared. */
  'notifications:changed': [notifications: SeshNotification[]]
  /** The owner's own bookmarks, after any was added, changed, pinned or deleted. */
  'bookmarks:changed': [bookmarks: Bookmark[]]
  /** The pinned sites and pages, after they changed. */
  'pages:pins-changed': [pins: PagePin[]]
  /** To a tag window: the name or colour it shows changed. */
  'tag:changed': [state: TagState]
  'pins:changed': [pins: Pin[]]
  'settings:changed': [settings: Settings]
  'terminal:output': [viewId: string, data: string]
  /** Give the tab's terminal in this window the keyboard. */
  'terminal:focus': [tabId: string]
  /** Whether sesh was updated since the user last opened What's new, after that changed. */
  'whats-new:changed': [hasNew: boolean]
  /** Something went wrong that the user should know about, such as saved data that could not be read. */
  'app:notice': [message: string]
  /** The user closed sesh while seshes run, and sesh asks whether to keep them running. */
  'app:close-requested': [question: CloseQuestion]
  /** A newer sesh host waits until the busy one is restarted. */
  'app:update-waiting': []
  /** The memory of each running sesh's terminals and the programs they started, in bytes, by sesh id. */
  'seshes:memory': [bytes: Record<string, number>]
}

export type InvokeChannel = keyof InvokeChannels
export type InvokeArgs<C extends InvokeChannel> = InvokeChannels[C]['args']
export type InvokeResult<C extends InvokeChannel> = InvokeChannels[C]['result']
export type Unsubscribe = () => void

type Invoke<C extends InvokeChannel> = (...args: InvokeArgs<C>) => Promise<InvokeResult<C>>
type Send<C extends keyof SendChannels> = (...args: SendChannels[C]) => void
type On<C extends keyof EventChannels> = (listener: (...args: EventChannels[C]) => void) => Unsubscribe

/** The API the preload script exposes as `window.sesh`, typed from the channels above. */
export interface SeshApi {
  seshes: {
    list: Invoke<'seshes:list'>
    onMemory: On<'seshes:memory'>
    /** Shows the folder picker. Resolves to null when the user cancels. */
    pickFolder: Invoke<'seshes:pick-folder'>
    start: Invoke<'seshes:start'>
    close: Invoke<'seshes:close'>
    /** Opens a closed sesh and resumes its conversation. `force` goes ahead when it runs outside sesh. */
    reopen: Invoke<'seshes:reopen'>
    /** Takes a conversation started outside sesh into a new sesh and resumes it. */
    adopt: Invoke<'seshes:adopt'>
    focus: Invoke<'seshes:focus'>
    shows: Invoke<'seshes:shows'>
    setKeepAwake: Invoke<'seshes:set-keep-awake'>
    endWait: Invoke<'seshes:end-wait'>
    showTab: Invoke<'seshes:show-tab'>
    busyTerminals: Invoke<'seshes:busy-terminals'>
    shown: Invoke<'seshes:shown'>
    retry: Invoke<'seshes:retry'>
    resume: Invoke<'seshes:resume'>
    onChanged: On<'seshes:changed'>
    onShowRequested: On<'seshes:show-requested'>
  }
  floating: {
    toggle: Invoke<'floating:toggle'>
    dock: Invoke<'floating:dock'>
    list: Invoke<'floating:list'>
    onChanged: On<'floating:changed'>
  }
  splits: {
    list: Invoke<'splits:list'>
    join: Invoke<'splits:join'>
    swap: Invoke<'splits:swap'>
    leave: Invoke<'splits:leave'>
    setLayout: Invoke<'splits:set-layout'>
    float: Invoke<'splits:float'>
    dock: Invoke<'splits:dock'>
    floating: Invoke<'splits:floating'>
    setDrag: Invoke<'splits:set-drag'>
    onFloatingChanged: On<'splits:floating-changed'>
    onDrag: On<'splits:drag'>
    setMaximised: Invoke<'splits:set-maximised'>
    setShares: Invoke<'splits:set-shares'>
    onChanged: On<'splits:changed'>
  }
  list: {
    entries: Invoke<'list:entries'>
    onChanged: On<'list:changed'>
    layout: Invoke<'list:layout'>
    updateLayout: Invoke<'list:update-layout'>
    onLayoutChanged: On<'list:layout-changed'>
  }
  pins: {
    list: Invoke<'pins:list'>
    /** Shows the folder picker for pinning a folder. Resolves to null when the user cancels. */
    pickFolder: Invoke<'pins:pick-folder'>
    /** Pins a folder at the end of the list, unless it is pinned already. */
    add: Invoke<'pins:add'>
    /** Removes the pin only; the folder and its seshes stay as they are. */
    remove: Invoke<'pins:remove'>
    move: Invoke<'pins:move'>
    /** Pins a conversation under its folder, unless it is pinned already. */
    addConversation: Invoke<'pins:add-conversation'>
    /** Removes a conversation's pin; its folder stays in Pinned only while the folder or another conversation is pinned. */
    removeConversation: Invoke<'pins:remove-conversation'>
    onChanged: On<'pins:changed'>
  }
  terminal: {
    attach: Invoke<'terminal:attach'>
    snapshot: Invoke<'terminal:snapshot'>
    detach: Send<'terminal:detach'>
    input: Send<'terminal:input'>
    resize: Send<'terminal:resize'>
    showContextMenu: Invoke<'terminal:context-menu'>
    paste: Invoke<'terminal:paste'>
    openLink: Invoke<'terminal:open-link'>
    onOutput: On<'terminal:output'>
    onFocus: On<'terminal:focus'>
  }
  terminals: {
    open: Invoke<'terminals:open'>
    close: Invoke<'terminals:close'>
    busy: Invoke<'terminals:busy'>
    shells: Invoke<'terminals:shells'>
  }
  markdown: {
    pickAndOpen: Invoke<'markdown:pick-and-open'>
    open: Invoke<'markdown:open'>
    close: Invoke<'markdown:close'>
    read: Invoke<'markdown:read'>
    showInFolder: Invoke<'markdown:show-in-folder'>
    onChanged: On<'markdown:changed'>
  }
  settings: {
    get: Invoke<'settings:get'>
    update: Invoke<'settings:update'>
    zoom: Invoke<'settings:zoom'>
    onChanged: On<'settings:changed'>
  }
  extension: {
    status: Invoke<'extension:status'>
    openFolder: Invoke<'extension:open-folder'>
    onChanged: On<'extension:changed'>
  }
  web: {
    open: Invoke<'web:open'>
    list: Invoke<'web:list'>
    browsers: Invoke<'web:browsers'>
    bringForward: Invoke<'web:bring-forward'>
    showTab: Invoke<'web:show-tab'>
    closeTab: Invoke<'web:close-tab'>
    close: Invoke<'web:close'>
    testClose: Invoke<'web:test-close'>
    testAddTab: Invoke<'web:test-add-tab'>
    testOpenWindow: Invoke<'web:test-open-window'>
    testRetitle: Invoke<'web:test-retitle'>
    testQuitEdge: Invoke<'web:test-quit-edge'>
    onChanged: On<'web:changed'>
  }
  agentRequests: {
    list: Invoke<'agent-requests:list'>
    open: Invoke<'agent-requests:open'>
    dismiss: Invoke<'agent-requests:dismiss'>
    testOpenedOutside: Invoke<'agent-requests:test-opened-outside'>
    onChanged: On<'agent-requests:changed'>
  }
  pages: {
    list: Invoke<'pages:list'>
    pin: Invoke<'pages:pin'>
    open: Invoke<'pages:open'>
    onPinsChanged: On<'pages:pins-changed'>
  }
  bookmarks: {
    list: Invoke<'bookmarks:list'>
    overview: Invoke<'bookmarks:overview'>
    forSesh: Invoke<'bookmarks:for-sesh'>
    save: Invoke<'bookmarks:save'>
    delete: Invoke<'bookmarks:delete'>
    open: Invoke<'bookmarks:open'>
    copy: Invoke<'bookmarks:copy'>
    pickFolder: Invoke<'bookmarks:pick-folder'>
    onChanged: On<'bookmarks:changed'>
  }
  bookmarkSuggestions: {
    list: Invoke<'bookmark-suggestions:list'>
    answer: Invoke<'bookmark-suggestions:answer'>
    onChanged: On<'bookmark-suggestions:changed'>
  }
  doNotDisturb: {
    state: Invoke<'do-not-disturb:state'>
    turnOn: Invoke<'do-not-disturb:turn-on'>
    turnOff: Invoke<'do-not-disturb:turn-off'>
    takeEnded: Invoke<'do-not-disturb:take-ended'>
    onChanged: On<'do-not-disturb:changed'>
    onEnded: On<'do-not-disturb:ended'>
  }
  notifications: {
    list: Invoke<'notifications:list'>
    markRead: Invoke<'notifications:mark-read'>
    markDone: Invoke<'notifications:mark-done'>
    markAllDone: Invoke<'notifications:mark-all-done'>
    clearDone: Invoke<'notifications:clear-done'>
    testShown: Invoke<'notifications:test-shown'>
    testClick: Invoke<'notifications:test-click'>
    onChanged: On<'notifications:changed'>
  }
  tag: {
    state: Invoke<'tag:state'>
    onChanged: On<'tag:changed'>
  }
  clipboard: {
    writeText: Invoke<'clipboard:write-text'>
  }
  openFolder: Invoke<'shell:open-folder'>
  /** The operating system sesh runs on, as Node names it. */
  platform: string
  /** The path of a pasted or dropped file on disk, or '' for one that is not on disk. */
  pathForFile: (file: File) => string
  whatsNew: {
    hasNew: Invoke<'whats-new:has-new'>
    open: Invoke<'whats-new:open'>
    page: Invoke<'whats-new:page'>
    seen: Invoke<'whats-new:seen'>
    openLink: Invoke<'whats-new:open-link'>
    onChanged: On<'whats-new:changed'>
  }
  app: {
    notices: Invoke<'app:notices'>
    onNotice: On<'app:notice'>
    /** Ends every conversation and closes sesh, without asking again. */
    quit: Invoke<'app:quit'>
    answerClose: Invoke<'app:close-answer'>
    onCloseRequested: On<'app:close-requested'>
    restartHost: Invoke<'app:restart-host'>
    onUpdateWaiting: On<'app:update-waiting'>
  }
}
