import type { Unsubscribe, ZoomStep } from '../../shared/ipc'
import type { LaunchProblem, LaunchResult } from '../../shared/sesh'
import type { ListEntry, ListLayoutPatch } from '../../shared/sesh-list'
import type { SettingsPatch } from '../../shared/settings'
import { CONVERSATION_TAB_LABEL, isConversationTab, namedTabs, seshIdOfTab } from '../../shared/tabs'
import type { OpenWebResult } from '../../shared/web'
import { neighbourSesh, showableHere, shownOpenSesh, useAppStore, type OpenDialog } from './store'
import { seshTabs, showsInSesh } from './tabs/tab-list'
import { focusTab } from './terminal/focus-registry'
import { errorMessage } from '../../shared/errors'

/** Shown when closing a web tab left its browser window open, as the page's own browser tab could not be found. */
const LEFT_OPEN_NOTICE =
  "The page's browser window was left open, as it may hold other tabs. It is no longer part of the sesh."

/** The id of the list's search box, so a shortcut can move the focus there. */
export const LIST_SEARCH_ID = 'sesh-list-search'

/** User actions that involve the main process. They read and change the app store directly. */

let choosingFolder = false

/** Shows a picker, one at a time across every picker sesh has. Resolves to null when cancelled or one is open. */
export async function pickFolderOnce(show: () => Promise<string | null>): Promise<string | null> {
  if (choosingFolder) return null
  choosingFolder = true
  try {
    useAppStore.getState().closeDialog()
    return (await ask(show)) ?? null
  } finally {
    choosingFolder = false
  }
}

/** Asks the main process. A failure becomes a notice and resolves to undefined. */
export async function ask<T>(request: () => Promise<T>): Promise<T | undefined> {
  try {
    return await request()
  } catch (error) {
    useAppStore.getState().addNotices([`sesh could not do that: ${errorMessage(error)}`])
    return undefined
  }
}

/** Ends the wait the agent of a sesh declared, so it no longer keeps the PC awake. */
export function endSeshWait(seshId: string): void {
  void ask(() => window.sesh.seshes.endWait(seshId))
}

/** Runs a request whose failure the user need not see, such as one raced by a sesh closing, and logs the failure. */
export function quietly(what: string, request: Promise<unknown>): void {
  request.catch((error: unknown) => console.warn(`Could not ${what}:`, error))
}

/** Lets the user pick a folder and starts a sesh there, or explains why it could not start. */
export async function newSesh(): Promise<void> {
  const folder = await pickFolderOnce(() => window.sesh.seshes.pickFolder())
  if (folder !== null) await newSeshIn(folder)
}

/** Starts a sesh in a folder the user already chose, such as a group's folder in the list. */
export async function newSeshIn(folder: string): Promise<void> {
  useAppStore.getState().closeDialog()
  await launch(() => window.sesh.seshes.start(folder), 'start')
}

/**
 * Carries on with a list entry: shows a sesh that is open, reopens a closed one and adopts a conversation started
 * outside sesh. When the conversation runs outside sesh, asks first; `force` is the answer.
 */
export async function openEntry(entry: ListEntry, force = false): Promise<void> {
  const { closeDialog, openDialog } = useAppStore.getState()
  closeDialog()
  // The main process decides whether a sesh is open: the entry may be a moment behind, just after a sesh closed.
  const result = await launch(
    () =>
      entry.kind === 'sesh'
        ? window.sesh.seshes.reopen(entry.seshId, force)
        : window.sesh.seshes.adopt(entry.conversationId, force),
    'open',
  )
  if (result?.outcome === 'in-use-elsewhere') openDialog({ kind: 'confirm-in-use', entry })
}

/**
 * Starts, reopens or adopts a sesh through the main process, and shows it or explains why it could not. `dialogFor`
 * can choose another dialog for a problem. Resolves to the result, or undefined when the main process failed.
 */
export async function launch(
  request: () => Promise<LaunchResult>,
  action: 'start' | 'open',
  dialogFor?: (problem: LaunchProblem) => OpenDialog | undefined,
): Promise<LaunchResult | undefined> {
  const result = await ask(request)
  if (!result) return undefined
  const { openDialog } = useAppStore.getState()
  if (result.outcome === 'opened') showSesh(result.seshId, { focus: true })
  else if (result.outcome === 'problem') {
    openDialog(dialogFor?.(result.problem) ?? { kind: 'problem', problem: result.problem, action })
  }
  return result
}

/** The sesh the main process was last told is shown, so a change it already knows of is not reported twice. */
let reportedSeshId: string | null = null
/** Whether the user has chosen a sesh to show since sesh started, which the restored shown sesh must not undo. */
let chosenByUser = false

function reportShown(seshId: string, takeKeyboard: boolean): void {
  reportedSeshId = seshId
  quietly('show the sesh', window.sesh.seshes.focus(seshId, takeKeyboard))
}

/** Tells the main process that this window moved to a sesh by itself, which it ignores when another window shows it. */
function reportMovedTo(seshId: string): void {
  reportedSeshId = seshId
  quietly('show the sesh', window.sesh.seshes.shows(seshId))
}

/**
 * Shows a sesh, and has the main process bring it forward with its web windows. With `focus` (a click, the session
 * list, starting a sesh) the window showing its terminal becomes active and its terminal takes the keyboard, even when
 * it was shown already. Without (switching by keyboard) the main window keeps the keyboard for the next switch.
 */
export function showSesh(seshId: string, { focus }: { focus: boolean }): void {
  chosenByUser = true
  const state = useAppStore.getState()
  // A sesh this window cannot show, as its split floats elsewhere, is only brought forward where it shows.
  if (showableHere(state, seshId)) {
    state.show(seshId)
    reportShown(seshId, focus)
  } else quietly('show the sesh', window.sesh.seshes.focus(seshId, focus))
}

/** Shows a sesh the main process asked to show; it knows already. */
export function showRequested(seshId: string): void {
  chosenByUser = true
  const state = useAppStore.getState()
  if (!showableHere(state, seshId)) return
  reportedSeshId = seshId
  state.show(seshId)
}

/** Shows the sesh that was shown when sesh last stopped, unless the user has chosen one since it started. */
export function showRestored(seshId: string | null): void {
  if (seshId === null || chosenByUser || !showableHere(useAppStore.getState(), seshId)) return
  useAppStore.getState().show(seshId)
  reportMovedTo(seshId)
}

/**
 * Reports to the main process, without the keyboard, the shown sesh the store changes by itself: the neighbour shown
 * after a sesh closes, or the first sesh shown. Returns how to stop.
 */
export function reportShownChanges(): Unsubscribe {
  return useAppStore.subscribe((state, previous) => {
    const shown = state.shownSeshId
    if (shown === previous.shownSeshId || shown === null || shown === reportedSeshId) return
    reportMovedTo(shown)
  })
}

/** Tries again to bring back a sesh that could not be restored. */
export function retryRestore(seshId: string): void {
  void ask(() => window.sesh.seshes.retry(seshId))
}

/** Shows the next (1) or previous (-1) sesh, as switching by keyboard does. */
export function showNeighbourSesh(step: 1 | -1): void {
  const next = neighbourSesh(useAppStore.getState(), step)
  if (next !== undefined) showSesh(next, { focus: false })
}

/** Floats a tab in a window of its own, or docks it back into the main window when it floats. */
export function toggleFloating(tabId: string): void {
  void ask(() => window.sesh.floating.toggle(tabId))
}

/** Docks a floating tab back into the main window. Also used in floating windows, which show no notices. */
export function dock(tabId: string): void {
  quietly('dock the tab', window.sesh.floating.dock(tabId))
}

/** The shown sesh's shown tab, or null when no sesh is open. */
export function shownTabId(): string | null {
  return shownOpenSesh(useAppStore.getState())?.shownTabId ?? null
}

/**
 * Opens a new terminal in a sesh's folder, as its last tab: the shell with `shellId`, else the default one. The main
 * process shows it.
 */
export function openTerminal(seshId: string, shellId?: string): void {
  void ask(() => window.sesh.terminals.open(seshId, shellId ?? null))
}

/** Lets the user pick a Markdown file, starting in the sesh's folder, and shows it as a tab of the sesh. */
export function openMarkdownFile(seshId: string): void {
  void pickFolderOnce(() => window.sesh.markdown.pickAndOpen(seshId))
}

/** Closes a Markdown tab; the file stays as it is. */
export function closeMarkdown(tabId: string): void {
  void ask(() => window.sesh.markdown.close(tabId))
}

/** Shows a Markdown tab's file selected in the file manager, and says so when it cannot. */
export async function showMarkdownInFolder(tabId: string, name: string): Promise<void> {
  const problem = await ask(() => window.sesh.markdown.showInFolder(tabId))
  if (problem) useAppStore.getState().addNotices([`sesh could not show ${name}: ${problem}`])
}

/** Shows one of a sesh's tabs and gives it the keyboard. */
export async function showTab(tabId: string): Promise<void> {
  await ask(() => window.sesh.seshes.showTab(tabId))
  // Already shown, it does not take the keyboard by itself.
  focusTab(tabId)
}

/** The tabs of the shown sesh that show inside sesh, in the tab bar's order. */
function shownSeshTabs(): { tabIds: string[]; shown: string } | undefined {
  const state = useAppStore.getState()
  const { webWindows } = state
  const open = shownOpenSesh(state)
  if (!open) return undefined
  const tabIds = seshTabs(open, webWindows)
    .filter(showsInSesh)
    .map(({ id }) => id)
  return { tabIds, shown: open.shownTabId }
}

/** Shows the next (1) or previous (-1) tab of the shown sesh, skipping web pages. */
export function showNeighbourTab(step: 1 | -1): void {
  const tabs = shownSeshTabs()
  if (!tabs || tabs.tabIds.length < 2) return
  const index = tabs.tabIds.indexOf(tabs.shown)
  const next = tabs.tabIds[(index + step + tabs.tabIds.length) % tabs.tabIds.length]
  if (next) void showTab(next)
}

/** A tab's name, as its tab shows it. */
function tabLabel(tabId: string): string {
  if (isConversationTab(tabId)) return CONVERSATION_TAB_LABEL
  const open = useAppStore.getState().seshes.find(({ sesh }) => sesh.id === seshIdOfTab(tabId))
  const tab = open && namedTabs(open).find(({ id }) => id === tabId)
  return tab?.label ?? 'Terminal'
}

/** Closes a terminal tab, asking first when a command may still be running in it. */
export async function requestCloseTerminal(tabId: string): Promise<void> {
  const busy = await ask(() => window.sesh.terminals.busy(tabId))
  if (busy === false) closeTerminal(tabId)
  else if (busy) useAppStore.getState().openDialog({ kind: 'confirm-close-terminal', tabId, label: tabLabel(tabId) })
}

export function closeTerminal(tabId: string): void {
  useAppStore.getState().closeDialog()
  void ask(() => window.sesh.terminals.close(tabId))
}

/** Gives the keyboard back to the shown sesh's shown tab. */
export function focusShownSesh(): void {
  const { shownSeshId } = useAppStore.getState()
  if (shownSeshId) quietly('focus the shown sesh', window.sesh.seshes.focus(shownSeshId, true))
}

/** Changes the list's layout at once, and has the main process keep it. */
export function updateListLayout(patch: ListLayoutPatch): void {
  const { listLayout, setListLayout } = useAppStore.getState()
  if (listLayout) setListLayout({ ...listLayout, ...patch })
  window.sesh.list.updateLayout(patch).then(setListLayout, async () => {
    // Not kept: show the layout the main process has.
    setListLayout(await window.sesh.list.layout())
  })
}

/** Collapses or expands a folder's group, by its folder key. */
export function toggleGroup(key: string): void {
  const collapsed = useAppStore.getState().listLayout?.collapsedFolders ?? []
  updateListLayout({
    collapsedFolders: collapsed.includes(key) ? collapsed.filter((k) => k !== key) : [...collapsed, key],
  })
}

/** Switches the Active section between one flat list and groups by folder; a setting, so it is kept. */
export function toggleActiveGrouping(): void {
  const grouped = useAppStore.getState().settings?.groupActiveByFolder ?? false
  void ask(() => window.sesh.settings.update({ groupActiveByFolder: !grouped }))
}

/** Switches the Conversations panel between groups by folder and one list; a setting, so it is kept. */
export function toggleConversationGrouping(): void {
  const grouped = useAppStore.getState().settings?.groupConversationsByFolder ?? true
  void ask(() => window.sesh.settings.update({ groupConversationsByFolder: !grouped }))
}

export function toggleList(): void {
  const hidden = useAppStore.getState().listLayout?.hidden ?? false
  updateListLayout({ hidden: !hidden })
}

/**
 * Collapses the whole list to a strip, or expands it as it was. When the keyboard was in the list, it moves to the
 * button that undoes this, drawn a frame later; elsewhere, such as in a terminal, it stays.
 */
export function toggleListCollapsed(): void {
  const collapsed = useAppStore.getState().listLayout?.collapsed ?? false
  const inList = document.activeElement?.closest('[data-session-list]') != null
  updateListLayout({ collapsed: !collapsed })
  if (inList) requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-list-collapse]')?.focus())
}

/** Moves the keyboard to the search box at the top of the list, showing the list first if it is hidden or collapsed. */
export function focusListSearch(): void {
  const layout = useAppStore.getState().listLayout
  const patch: ListLayoutPatch = {}
  if (layout?.collapsed) patch.collapsed = false
  if (layout?.hidden) patch.hidden = false
  if (Object.keys(patch).length > 0) updateListLayout(patch)
  requestAnimationFrame(() => document.getElementById(LIST_SEARCH_ID)?.focus())
}

/** Closes a sesh with its terminals, asking first while its conversation runs or a command may run in a terminal. */
export async function requestClose(seshId: string): Promise<void> {
  const open = useAppStore.getState().seshes.find(({ sesh }) => sesh.id === seshId)
  if (!open) return
  const conversationRunning = open.status.state === 'running'
  const busyTerminals = open.terminals.length === 0 ? 0 : await ask(() => window.sesh.seshes.busyTerminals(seshId))
  // The busy check failed and said so: ask, as when a command runs.
  const busy = busyTerminals ?? open.terminals.length
  if (conversationRunning || busy > 0) {
    useAppStore.getState().openDialog({ kind: 'confirm-close', seshId, conversationRunning, busyTerminals: busy })
  } else void window.sesh.seshes.close(seshId)
}

export function closeSesh(seshId: string): void {
  useAppStore.getState().closeDialog()
  void window.sesh.seshes.close(seshId)
}

/** The main process applies each step to the current size, so quick steps in a row all count. */
export function zoom(step: ZoomStep): void {
  void window.sesh.settings.zoom(step)
}

export async function saveSettings(changes: SettingsPatch): Promise<void> {
  await window.sesh.settings.update(changes)
  useAppStore.getState().closeDialog()
}

/** Opens a web address for a sesh in a new browser window. Resolves to what came of it, or undefined on a failure. */
export function openWebPage(seshId: string, text: string): Promise<OpenWebResult | undefined> {
  return ask(() => window.sesh.web.open(seshId, text))
}

/** Brings one web window forward, with the keyboard. */
export function bringWebWindowForward(windowId: string): void {
  void ask(() => window.sesh.web.bringForward(windowId))
}

/** Takes a web window out of its sesh and closes its page, saying so when its browser window was left open. */
export async function closeWebWindow(windowId: string): Promise<void> {
  const outcome = await ask(() => window.sesh.web.close(windowId))
  if (outcome === 'left-open') useAppStore.getState().addNotices([LEFT_OPEN_NOTICE])
}

/** Selects one browser tab of a web window and brings the window forward. */
export function showBrowserTab(windowId: string, tabId: number): void {
  void ask(() => window.sesh.web.showTab(windowId, tabId))
}

/** Closes one browser tab of a web window. */
export function closeBrowserTab(windowId: string, tabId: number): void {
  void ask(() => window.sesh.web.closeTab(windowId, tabId))
}

/** Reads which browsers are installed into the store; Settings asks again each time it opens. */
export function loadInstalledBrowsers(): void {
  void window.sesh.web.browsers().then(
    (found) => useAppStore.getState().setInstalledBrowsers(found.map(({ id }) => id)),
    () => undefined,
  )
}
