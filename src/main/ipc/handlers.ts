import {
  BrowserWindow,
  Menu,
  clipboard,
  dialog,
  ipcMain,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type OpenDialogOptions,
} from 'electron'
import { stat } from 'node:fs/promises'
import { BROWSERS } from '../../shared/browsers'
import type { ExtensionStatus } from '../../shared/extension'
import type { AgentMarkdown } from '../agent-open/agent-markdown'
import type { AgentPages } from '../agent-open/agent-pages'
import type { AgentRequests } from '../agent-open/agent-requests'
import type { BookmarkStore } from '../bookmarks/bookmark-store'
import type { BookmarkSuggestions } from '../bookmarks/bookmark-suggestions'
import type { Bookmarks } from '../bookmarks/bookmarks'
import type { Pages } from '../pages/pages'
import type { MarkdownFiles } from '../markdown/markdown-files'
import type { DoNotDisturbScope } from '../../shared/do-not-disturb'
import type { DoNotDisturbService } from '../notifications/do-not-disturb'
import type { NotificationHistory } from '../notifications/notification-history'
import type { FakeToasts } from '../notifications/toasts'
import type { CloseAnswer, InvokeChannel, InvokeResult, SendChannels, TerminalMenuChoice } from '../../shared/ipc'
import { MARKDOWN_EXTENSIONS } from '../../shared/markdown'
import type { LaunchResult } from '../../shared/sesh'
import { knownFolder } from '../../shared/folders'
import { seshIdOfTab } from '../../shared/tabs'
import type { ListLayoutStore } from '../list/list-layout-store'
import type { SeshList } from '../list/sesh-list'
import type { Notices } from '../app/notices'
import type { PinnedFolders } from '../pins/pinned-folders'
import type { SeshManager } from '../seshes/sesh-manager'
import type { SettingsStore } from '../settings/settings-store'
import { findShells, shellList } from '../terminals/shells'
import type { TerminalHost } from '../terminals/terminal-host'
import type { FakeBrowserWindowControl } from '../web/fake-browser-window-control'
import { fakePid, fakeTitle } from '../web/fake-browsers'
import type { WebWindows } from '../web/web-windows'
import type { SeshWindows } from '../windows/sesh-windows'
import type { ReleaseNotes } from '../release-notes/release-notes'
import type { Splits } from '../splits/splits'
import type { FloatingSplits } from '../windows/floating-splits'
import { splitOf, type SeshDrag } from '../../shared/splits'
import {
  InvalidInputError,
  MAX_ID_LENGTH,
  MAX_PATH_LENGTH,
  MAX_URL_LENGTH,
  blankValues,
  bookmarkDraft,
  bookmarkRef,
  bookmarkTags,
  bool,
  joinPlace,
  pagePin,
  seshDrag,
  rowsOfShares,
  shares,
  splitLayout,
  closeAnswer,
  doNotDisturbDuration,
  suggestionAnswer,
  listIndex,
  listLayoutPatch,
  markdownPath,
  settingsPatch,
  terminalSize,
  text,
  webUrl,
  zoomStep,
} from './validate'

export interface IpcServices {
  seshes: SeshManager
  list: SeshList
  listLayout: ListLayoutStore
  pins: PinnedFolders
  terminals: TerminalHost
  settings: SettingsStore
  notices: Notices
  windows: SeshWindows
  releaseNotes: ReleaseNotes
  /** Opens a web address in the user's browser, outside sesh. */
  openLink: (address: string) => void
  splits: Splits
  floatingSplits: FloatingSplits
  /** Says to every window that a sesh or pane is being dragged, or no longer. */
  broadcastDrag: (drag: SeshDrag | null) => void
  web: WebWindows
  agentPages: AgentPages
  agentMarkdown: AgentMarkdown
  agentRequests: AgentRequests
  markdownFiles: MarkdownFiles
  bookmarks: Bookmarks
  pages: Pages
  bookmarkStore: BookmarkStore
  bookmarkSuggestions: BookmarkSuggestions
  notifications: NotificationHistory
  doNotDisturb: DoNotDisturbService
  /** The toasts in memory, only with `SESH_FAKE_NOTIFICATIONS=1`. */
  fakeToasts?: FakeToasts
  /** The browsers in memory, only with `SESH_FAKE_EDGE=1`. */
  fakeEdge?: FakeBrowserWindowControl
  /** With the browsers in memory, the addresses opened outside sesh. */
  openedOutside?: string[]
  /** sesh's browser extension: whether it is connected, and its folder. */
  extension: { status(): ExtensionStatus }
  /** Opens a folder in the file manager. Resolves to the error text, empty when it opened. */
  openFolder: (folder: string) => Promise<string>
  /** Shows a file selected in its folder in the file manager. */
  showInFolder: (filePath: string) => void
  /** Closes sesh without asking, leaving running seshes in the host. */
  quit: () => void
  /** Closes sesh as the user answered the close question. */
  answerClose: (answer: CloseAnswer, remember: boolean) => void
  restartHost: () => Promise<void>
  /** The sesh to show at start: the one asked for on the command line, else the one shown last; only while open. */
  shownSeshId: () => Promise<string | undefined>
}

type InvokeHandler<C extends InvokeChannel> = (
  event: IpcMainInvokeEvent,
  ...args: unknown[]
) => InvokeResult<C> | Promise<InvokeResult<C>>

/** One handler per request channel: leaving a channel out is a type error. */
type InvokeHandlers = { [C in InvokeChannel]: InvokeHandler<C> }
type SendHandlers = { [C in keyof SendChannels]: (event: IpcMainEvent, ...args: unknown[]) => void }

/** Channels only the end-to-end tests use, offered only with the browsers in memory. */
const FAKE_EDGE_CHANNELS: ReadonlySet<string> = new Set<InvokeChannel>([
  'web:test-close',
  'web:test-add-tab',
  'web:test-open-window',
  'web:test-retitle',
  'web:test-quit-edge',
  'agent-requests:test-opened-outside',
])

/** Channels only the end-to-end tests use, offered only with the toasts in memory. */
const FAKE_TOAST_CHANNELS: ReadonlySet<string> = new Set<InvokeChannel>([
  'notifications:test-shown',
  'notifications:test-click',
])

/** Registers every handler of the IPC contract in `src/shared/ipc.ts`. */
export function registerIpc(services: IpcServices): void {
  for (const [channel, handler] of Object.entries(invokeHandlers(services))) {
    if (!services.fakeEdge && FAKE_EDGE_CHANNELS.has(channel)) continue
    if (!services.fakeToasts && FAKE_TOAST_CHANNELS.has(channel)) continue
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      try {
        return handler(event, ...args)
      } catch (error) {
        warnIfInvalid(channel, error)
        throw error
      }
    })
  }
  for (const [channel, handler] of Object.entries(sendHandlers(services))) {
    ipcMain.on(channel, (event, ...args: unknown[]) => {
      try {
        handler(event, ...args)
      } catch (error) {
        warnIfInvalid(channel, error)
        if (!(error instanceof InvalidInputError)) throw error
      }
    })
  }
}

function invokeHandlers({
  seshes,
  list,
  listLayout,
  pins,
  terminals,
  settings,
  notices,
  windows,
  releaseNotes,
  openLink,
  splits,
  floatingSplits,
  broadcastDrag,
  web,
  agentPages,
  agentMarkdown,
  agentRequests,
  markdownFiles,
  bookmarks,
  pages,
  bookmarkStore,
  bookmarkSuggestions,
  notifications,
  doNotDisturb,
  fakeToasts,
  fakeEdge,
  openedOutside,
  openFolder,
  showInFolder,
  extension,
  quit,
  answerClose,
  restartHost,
  shownSeshId,
}: IpcServices): InvokeHandlers {
  const openSeshId = (value: unknown): string => {
    const seshId = text(value, 'seshId', MAX_ID_LENGTH)
    if (!seshes.isOpen(seshId)) throw new InvalidInputError(`no open sesh ${seshId}`)
    return seshId
  }
  const openTabId = (value: unknown): string => {
    const tabId = text(value, 'tabId', MAX_ID_LENGTH)
    if (!seshes.hasTab(tabId)) throw new InvalidInputError(`no open tab ${tabId}`)
    return tabId
  }
  const openMarkdownTabId = (value: unknown): string => {
    const tabId = text(value, 'tabId', MAX_ID_LENGTH)
    if (!seshes.markdownTab(tabId)) throw new InvalidInputError(`no open Markdown tab ${tabId}`)
    return tabId
  }
  const knownSeshId = (value: unknown): string => {
    const seshId = text(value, 'seshId', MAX_ID_LENGTH)
    if (!seshes.exists(seshId)) throw new InvalidInputError(`no sesh ${seshId}`)
    return seshId
  }

  const splitIdOf = (seshId: string): string | undefined => splitOf(splits.list(), seshId)?.id
  /**
   * Refuses a change to a split from a window that does not show it. With `fromActive` the main window may change a
   * floating split too: the Active section adds to, takes out of, floats and docks any split.
   */
  const fromSplitWindow = (event: IpcMainInvokeEvent, splitId: string | undefined, fromActive = false): void => {
    if (!windows.mayChangeSplit(event.sender, splitId, { fromActive })) {
      throw new InvalidInputError('this window cannot change that split')
    }
  }

  const doNotDisturbScope = (seshId: unknown): DoNotDisturbScope =>
    seshId === null ? { all: true } : { seshId: knownSeshId(seshId) }

  /** The fake browser window of a web window. Refused unless the browsers run in memory. */
  const fakeBrowserWindow = (windowId: unknown): { edge: FakeBrowserWindowControl; handle: bigint } => {
    if (!fakeEdge) throw new InvalidInputError('only with SESH_FAKE_EDGE=1')
    const ref = web.browserWindowOf(text(windowId, 'windowId', MAX_ID_LENGTH))
    if (!ref) throw new InvalidInputError('no such web window')
    return { edge: fakeEdge, handle: ref.handle }
  }

  return {
    'seshes:list': () => seshes.list(),
    'seshes:pick-folder': (event) => pickFolder(event, 'Start a sesh in this folder'),
    'seshes:start': (_event, folder) => startSesh(seshes, pins, text(folder, 'folder', MAX_PATH_LENGTH)),
    'seshes:close': (_event, seshId) => seshes.close(openSeshId(seshId)),
    'seshes:reopen': (_event, seshId, force) => seshes.reopen(knownSeshId(seshId), bool(force, 'force')),
    'seshes:adopt': (_event, conversationId, force) =>
      seshes.adopt(text(conversationId, 'conversationId', MAX_ID_LENGTH), bool(force, 'force')),
    'seshes:focus': (_event, seshId, takeKeyboard) =>
      windows.bringForward(openSeshId(seshId), { takeKeyboard: bool(takeKeyboard, 'takeKeyboard') }),
    'seshes:shows': (event, seshId) => windows.shownBy(event.sender, openSeshId(seshId)),
    'seshes:set-keep-awake': (_event, seshId, keepAwake) =>
      seshes.setKeepAwake(knownSeshId(seshId), bool(keepAwake, 'keepAwake')),
    'seshes:end-wait': (_event, seshId) => {
      seshes.endWait(openSeshId(seshId))
    },
    'seshes:show-tab': (_event, tabId) => seshes.showTab(openTabId(tabId)),
    'seshes:busy-terminals': async (_event, seshId) => {
      const busy = await Promise.all(seshes.terminalTabIds(openSeshId(seshId)).map((tabId) => terminals.isBusy(tabId)))
      return busy.filter(Boolean).length
    },
    'seshes:shown': async () => (await shownSeshId()) ?? null,
    'seshes:retry': (_event, seshId) => seshes.retry(openSeshId(seshId)),
    'seshes:resume': (_event, seshId) => seshes.resume(openSeshId(seshId)),
    'splits:list': () => splits.list(),
    'splits:join': (event, seshId, targetSeshId, place) => {
      const target = openSeshId(targetSeshId)
      fromSplitWindow(event, splitIdOf(target), true)
      return splits.join(openSeshId(seshId), target, joinPlace(place))
    },
    'splits:swap': (event, seshId, otherSeshId) => {
      const swapped = openSeshId(seshId)
      fromSplitWindow(event, splitIdOf(swapped))
      splits.swap(swapped, openSeshId(otherSeshId))
    },
    'splits:leave': (event, seshId) => {
      const leaving = openSeshId(seshId)
      fromSplitWindow(event, splitIdOf(leaving), true)
      splits.leave(leaving, () => windows.leavingSplit(leaving))
    },
    'splits:set-maximised': (event, seshId, maximised) => {
      const pane = openSeshId(seshId)
      fromSplitWindow(event, splitIdOf(pane))
      splits.setMaximised(pane, bool(maximised, 'maximised'))
    },
    'splits:float': (event, splitId, shownSeshId) => {
      const floated = text(splitId, 'splitId', MAX_ID_LENGTH)
      fromSplitWindow(event, floated, true)
      floatingSplits.float(floated, shownSeshId === null ? undefined : openSeshId(shownSeshId))
    },
    'splits:dock': (event, splitId) => {
      const docked = text(splitId, 'splitId', MAX_ID_LENGTH)
      fromSplitWindow(event, docked, true)
      floatingSplits.dock(docked)
    },
    'splits:floating': () => floatingSplits.list(),
    'splits:set-drag': (_event, drag) => broadcastDrag(drag === null ? null : seshDrag(drag, openSeshId)),
    'splits:set-layout': (event, splitId, layout) => {
      const laidOut = text(splitId, 'splitId', MAX_ID_LENGTH)
      fromSplitWindow(event, laidOut)
      splits.setLayout(laidOut, splitLayout(layout))
    },
    'splits:set-shares': (event, splitId, rowShares, columnShares) => {
      const sized = text(splitId, 'splitId', MAX_ID_LENGTH)
      fromSplitWindow(event, sized)
      splits.setShares(sized, shares(rowShares, 'rowShares'), rowsOfShares(columnShares, 'columnShares'))
    },
    'floating:toggle': (_event, tabId) => windows.toggleFloating(openTabId(tabId)),
    'floating:dock': (_event, tabId) => windows.dock(text(tabId, 'tabId', MAX_ID_LENGTH)),
    'floating:list': () => windows.floatingTabIds(),
    'list:entries': () => list.entries(),
    'list:layout': () => listLayout.get(),
    'list:update-layout': (_event, patch) => listLayout.update(listLayoutPatch(patch)),
    'pins:list': () => pins.list(),
    'pins:pick-folder': (event) => pickFolder(event, 'Pin a folder', 'Pin'),
    'pins:add': (_event, folder) => pins.add(text(folder, 'folder', MAX_PATH_LENGTH)),
    'pins:remove': (_event, folder) => pins.remove(text(folder, 'folder', MAX_PATH_LENGTH)),
    'pins:move': (_event, folder, toIndex) =>
      pins.move(text(folder, 'folder', MAX_PATH_LENGTH), listIndex(toIndex, 'toIndex')),
    'pins:add-conversation': (_event, conversationId, folder) =>
      pins.addConversation({
        conversationId: text(conversationId, 'conversationId', MAX_ID_LENGTH),
        folder: text(folder, 'folder', MAX_PATH_LENGTH),
      }),
    'pins:remove-conversation': (_event, conversationId) =>
      pins.removeConversation(text(conversationId, 'conversationId', MAX_ID_LENGTH)),
    'terminal:attach': (event, tabId) => terminals.attach(openTabId(tabId), event.sender),
    'terminal:snapshot': (_event, tabId) => terminals.snapshot(openTabId(tabId)),
    'terminals:open': (_event, seshId, shellId) =>
      seshes.openTerminal(openSeshId(seshId), shellId === null ? undefined : text(shellId, 'shellId', MAX_PATH_LENGTH)),
    'terminals:shells': () => shellList(findShells({ env: process.env }), settings.get().defaultShell),
    'terminals:close': (_event, tabId) => seshes.closeTerminal(openTabId(tabId)),
    'terminals:busy': (_event, tabId) => terminals.isBusy(openTabId(tabId)),
    'terminal:context-menu': (event, hasSelection) => showTerminalMenu(event, bool(hasSelection, 'hasSelection')),
    'terminal:paste': (event) => event.sender.paste(),
    'terminal:open-link': (_event, tabId, url) => agentPages.openClicked(seshIdOfTab(openTabId(tabId)), webUrl(url)),
    'markdown:pick-and-open': async (event, seshId) => {
      const id = openSeshId(seshId)
      const filePath = await pickMarkdownFile(event, seshes.folderOf(id))
      // The sesh may have closed while the picker was open.
      return filePath !== null && seshes.isOpen(id) ? seshes.openMarkdown(id, filePath) : null
    },
    'markdown:open': (_event, seshId, filePath) =>
      seshes.openMarkdown(openSeshId(seshId), markdownPath(filePath, 'filePath')),
    'markdown:close': (_event, tabId) => seshes.closeMarkdown(openMarkdownTabId(tabId)),
    'markdown:read': async (_event, tabId) => (await markdownFiles.read(openMarkdownTabId(tabId))) ?? null,
    'markdown:show-in-folder': async (_event, tabId) => {
      const tab = seshes.markdownTab(openMarkdownTabId(tabId))
      const found = tab && (await stat(tab.path).catch(() => undefined))
      if (!tab || !found?.isFile()) return 'the file cannot be found'
      showInFolder(tab.path)
      return null
    },
    'settings:get': () => settings.get(),
    'settings:update': (_event, patch) => settings.update(settingsPatch(patch)),
    'settings:zoom': (_event, step) => settings.zoom(zoomStep(step)),
    'clipboard:write-text': (_event, value) => clipboard.writeText(text(value, 'text')),
    'shell:open-folder': async (_event, value) => {
      const requested = text(value, 'folder', MAX_PATH_LENGTH)
      const known = [
        ...list.entries().map((entry) => entry.folder),
        ...seshes.list().map(({ sesh }) => sesh.folder),
        ...pins.list().map((pin) => pin.folder),
      ]
      // Only folders sesh shows, opened by its own copy of the path, as opening a path can also run a file.
      const folder = knownFolder(requested, known)
      if (folder === undefined) throw new InvalidInputError('not a folder sesh lists or has pinned')
      // A folder read from a transcript could name a file; only a folder is opened.
      const found = await stat(folder).catch(() => undefined)
      if (!found?.isDirectory()) return 'the folder cannot be found'
      return (await openFolder(folder)) || null
    },
    'web:open': async (_event, seshId, value) => {
      const id = openSeshId(seshId)
      const result = await web.open(id, text(value, 'text', MAX_URL_LENGTH))
      if (result.outcome === 'opened') bookmarkSuggestions.noteOpen(id, result.window.address)
      return result
    },
    'web:list': () => web.all(),
    'web:browsers': () => web.installedBrowsers().map((id) => ({ id, name: BROWSERS[id].name })),
    'web:bring-forward': (_event, windowId) => web.bringForward(text(windowId, 'windowId', MAX_ID_LENGTH)),
    'web:show-tab': (_event, windowId, tabId) =>
      web.showTab(text(windowId, 'windowId', MAX_ID_LENGTH), listIndex(tabId, 'tabId')),
    'web:close-tab': (_event, windowId, tabId) =>
      web.closeTab(text(windowId, 'windowId', MAX_ID_LENGTH), listIndex(tabId, 'tabId')),
    'extension:status': () => extension.status(),
    'extension:open-folder': async () => (await openFolder(extension.status().folder)) || null,
    'web:close': (_event, windowId) => web.close(text(windowId, 'windowId', MAX_ID_LENGTH)),
    'web:test-close': (_event, windowId) => {
      const { edge, handle } = fakeBrowserWindow(windowId)
      edge.closeWindow(handle)
    },
    'web:test-add-tab': (_event, windowId, name) => {
      const { edge, handle } = fakeBrowserWindow(windowId)
      edge.addTab(handle, text(name, 'name', MAX_ID_LENGTH))
    },
    'web:test-open-window': (_event, site) => {
      if (!fakeEdge) throw new InvalidInputError('only with SESH_FAKE_EDGE=1')
      fakeEdge.openWindow(fakeTitle(text(site, 'site', MAX_ID_LENGTH), 'edge'), undefined, fakePid('edge'), 'edge')
    },
    'web:test-retitle': (_event, windowId, title) => {
      const { edge, handle } = fakeBrowserWindow(windowId)
      edge.retitle(handle, `${text(title, 'title', MAX_ID_LENGTH)} - Microsoft Edge`)
    },
    'web:test-quit-edge': () => {
      if (!fakeEdge) throw new InvalidInputError('only with SESH_FAKE_EDGE=1')
      fakeEdge.quit()
    },
    'agent-requests:list': () => agentRequests.list(),
    'agent-requests:open': async (_event, requestId) => {
      const request = agentRequests.take(text(requestId, 'requestId', MAX_ID_LENGTH), true)
      if (!request || request.kind === 'this-page') return null
      const problem = await (request.kind === 'page' ? agentPages : agentMarkdown).accept(request)
      return problem ?? null
    },
    'agent-requests:dismiss': (_event, requestId) => {
      agentRequests.take(text(requestId, 'requestId', MAX_ID_LENGTH), false)
    },
    'agent-requests:test-opened-outside': () => {
      if (!openedOutside) throw new InvalidInputError('only with SESH_FAKE_EDGE=1')
      return [...openedOutside]
    },
    'pages:list': (_event, seshId) => pages.list(seshId === null ? null : openSeshId(seshId)),
    'pages:pin': (_event, pin, pinned) => pages.pin(pagePin(pin), bool(pinned, 'pinned')),
    'pages:open': (_event, seshId, address) => pages.open(seshId === null ? null : openSeshId(seshId), webUrl(address)),
    'bookmarks:list': () => bookmarkStore.list(),
    'bookmarks:overview': () => bookmarks.overview(),
    'bookmarks:for-sesh': (_event, seshId) => bookmarks.forSesh(openSeshId(seshId)),
    'bookmarks:save': (_event, draft) => bookmarkStore.save(bookmarkDraft(draft)),
    'bookmarks:delete': (_event, id) => bookmarkStore.delete(text(id, 'id', MAX_ID_LENGTH)),
    'bookmarks:open': (_event, seshId, ref, values) =>
      bookmarks.open(openSeshId(seshId), bookmarkRef(ref), blankValues(values)),
    'bookmarks:copy': (_event, name, address, tags) =>
      bookmarkStore.copy(
        text(name, 'name', MAX_URL_LENGTH),
        text(address, 'address', MAX_URL_LENGTH),
        bookmarkTags(tags),
      ),
    'bookmark-suggestions:list': () => bookmarkSuggestions.list(),
    'bookmark-suggestions:answer': (_event, id, answer) =>
      bookmarkSuggestions.answer(text(id, 'id', MAX_ID_LENGTH), suggestionAnswer(answer)) ?? null,
    'bookmarks:pick-folder': (event) => pickFolder(event, 'Choose a folder this bookmark belongs to', 'Choose'),
    'tag:state': (_event, windowId) => web.tagState(text(windowId, 'windowId', MAX_ID_LENGTH)) ?? null,
    'do-not-disturb:state': () => doNotDisturb.state(),
    'do-not-disturb:turn-on': (_event, seshId, duration) =>
      doNotDisturb.turnOn(doNotDisturbScope(seshId), duration === null ? undefined : doNotDisturbDuration(duration)),
    'do-not-disturb:turn-off': (_event, seshId) => doNotDisturb.turnOff(doNotDisturbScope(seshId)),
    'do-not-disturb:take-ended': () => doNotDisturb.takeEnded() ?? null,
    'notifications:list': () => notifications.list(),
    'notifications:mark-read': (_event, id) => notifications.markRead(text(id, 'id', MAX_ID_LENGTH)),
    'notifications:mark-done': (_event, id) => notifications.markDone(text(id, 'id', MAX_ID_LENGTH)),
    'notifications:mark-all-done': (_event, seshId) => notifications.markAllDone(optionalSeshId(seshId)),
    'notifications:clear-done': (_event, seshId) => notifications.clearDone(optionalSeshId(seshId)),
    'notifications:test-shown': () => {
      if (!fakeToasts) throw new InvalidInputError('only with SESH_FAKE_NOTIFICATIONS=1')
      return fakeToasts.list()
    },
    'notifications:test-click': (_event, index) => {
      if (!fakeToasts) throw new InvalidInputError('only with SESH_FAKE_NOTIFICATIONS=1')
      if (!fakeToasts.click(listIndex(index, 'index'))) throw new InvalidInputError('no such toast')
    },
    'whats-new:has-new': () => releaseNotes.hasNew(),
    'whats-new:open': () => releaseNotes.open(),
    'whats-new:page': (_event, version, file) =>
      releaseNotes.page(text(version, 'version', MAX_ID_LENGTH), text(file, 'file', MAX_ID_LENGTH)),
    'whats-new:seen': (_event, version, file) =>
      releaseNotes.markSeen(text(version, 'version', MAX_ID_LENGTH), text(file, 'file', MAX_ID_LENGTH)),
    'whats-new:open-link': (_event, address) => openLink(webUrl(address)),
    'app:notices': () => notices.list(),
    'app:quit': () => quit(),
    'app:close-answer': (_event, answer, remember) => answerClose(closeAnswer(answer), bool(remember, 'remember')),
    'app:restart-host': () => restartHost(),
  }
}

function sendHandlers({ terminals }: IpcServices): SendHandlers {
  const viewId = (value: unknown): string => text(value, 'viewId', MAX_ID_LENGTH)
  return {
    'terminal:detach': (event, view) => terminals.detach(viewId(view), event.sender.id),
    'terminal:input': (event, view, data) => terminals.write(viewId(view), event.sender.id, text(data, 'data')),
    'terminal:resize': (event, view, cols, rows) =>
      terminals.resize(viewId(view), event.sender.id, terminalSize(cols, 'cols'), terminalSize(rows, 'rows')),
  }
}

/** Starts a sesh. A folder that cannot be opened is marked missing at once if it is pinned. */
function startSesh(seshes: SeshManager, pins: PinnedFolders, folder: string): LaunchResult {
  const result = seshes.start(folder)
  if (result.outcome === 'problem' && result.problem.kind === 'folder-unavailable') pins.markMissing(folder)
  return result
}

/** Shows the folder picker over the window that asked. Resolves to the chosen folder, or null when cancelled. */
async function pickFolder(event: IpcMainInvokeEvent, title: string, buttonLabel?: string): Promise<string | null> {
  const window = BrowserWindow.fromWebContents(event.sender)
  const options = { title, ...(buttonLabel ? { buttonLabel } : {}), properties: ['openDirectory' as const] }
  const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
  return result.canceled ? null : (result.filePaths[0] ?? null)
}

/** Shows the file picker for Markdown files over the window that asked. Resolves to the chosen file, or null. */
async function pickMarkdownFile(event: IpcMainInvokeEvent, folder: string | undefined): Promise<string | null> {
  const window = BrowserWindow.fromWebContents(event.sender)
  const options: OpenDialogOptions = {
    title: 'Open a Markdown file in this sesh',
    buttonLabel: 'Open',
    ...(folder ? { defaultPath: folder } : {}),
    properties: ['openFile'],
    filters: [
      { name: 'Markdown files', extensions: MARKDOWN_EXTENSIONS.map((extension) => extension.slice(1)) },
      { name: 'All files', extensions: ['*'] },
    ],
  }
  const result = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
  return result.canceled ? null : (result.filePaths[0] ?? null)
}

/** A sesh id the renderer may leave out. */
function optionalSeshId(value: unknown): string | undefined {
  return value === undefined ? undefined : text(value, 'seshId', MAX_ID_LENGTH)
}

function warnIfInvalid(channel: string, error: unknown): void {
  if (error instanceof InvalidInputError) console.warn(`Refused ${channel}: ${error.message}`)
}

function showTerminalMenu(event: IpcMainInvokeEvent, hasSelection: boolean): Promise<TerminalMenuChoice> {
  return new Promise((resolve) => {
    let choice: TerminalMenuChoice = null
    const menu = Menu.buildFromTemplate([
      {
        label: 'Copy',
        accelerator: 'Ctrl+C',
        registerAccelerator: false,
        enabled: hasSelection,
        click: () => (choice = 'copy'),
      },
      { label: 'Paste', accelerator: 'Ctrl+V', registerAccelerator: false, click: () => (choice = 'paste') },
    ])
    const window = BrowserWindow.fromWebContents(event.sender) ?? undefined
    menu.popup({ ...(window ? { window } : {}), callback: () => resolve(choice) })
  })
}
