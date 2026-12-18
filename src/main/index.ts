import { BrowserWindow, Menu, app, dialog, shell as electronShell, net, protocol } from 'electron'
import { Pages } from './pages/pages'
import { BrowserHistory } from './pages/browser-history'
import { stat } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import path from 'node:path'
import type { EventChannels } from '../shared/ipc'
import { refKey } from '../shared/bookmarks/ref'
import { DEFAULT_BROWSER, effectiveBrowser } from '../shared/browsers'
import { arrivedText } from '../shared/do-not-disturb'
import { MARKDOWN_IMAGE_SCHEME } from '../shared/markdown'
import { AgentBookmarks } from './agent-open/agent-bookmarks'
import { AgentMarkdown } from './agent-open/agent-markdown'
import { AgentPages } from './agent-open/agent-pages'
import { AgentRequests } from './agent-open/agent-requests'
import { AgentThisPage } from './agent-open/agent-this-page'
import { AgentWaits } from './agent-open/agent-waits'
import { openChannel } from './agent-open/open-channel'
import { AGENT_INSTRUCTIONS, bookmarkInstructions, browserInstructions } from './agent-open/instructions'
import { BookmarkStore } from './bookmarks/bookmark-store'
import { BookmarkSuggestions } from './bookmarks/bookmark-suggestions'
import { Bookmarks } from './bookmarks/bookmarks'
import { Favourites } from './bookmarks/favourites'
import { FolderBookmarks } from './bookmarks/folder-bookmarks'
import { RecentStore } from './bookmarks/recent-store'
import { AppLifecycle } from './app/app-lifecycle'
import { ConversationIndex } from './conversations/conversation-index'
import { conversationLookup } from './conversations/conversation-lookup'
import { IndexCache } from './conversations/index-cache'
import { liveNames } from './conversations/live-names'
import { ProjectsWatcher } from './conversations/projects-watcher'
import { connectHost, HostDeclinedError, open as openHost } from './host/host-connection'
import { buildOf, HOST_FLAG, outsideProfile } from './host/host-files'
import { HOST_PROTOCOL } from './host/protocol'
import { appLaunch, appRequest, hostSeshesFrame, lastingExecutable, seshMemory } from './host/background-seshes'
import { registerIpc } from './ipc/handlers'
import { ListLayoutStore } from './list/list-layout-store'
import { entryIds } from './list/list-entries'
import { SeshList } from './list/sesh-list'
import { createMainWindow } from './windows/main-window'
import { MarkdownFiles } from './markdown/markdown-files'
import { answerImageRequest } from './markdown/markdown-images'
import { Notices } from './app/notices'
import { DoNotDisturbService } from './notifications/do-not-disturb'
import { NotificationHistory } from './notifications/notification-history'
import { Notifier, transcriptTail } from './notifications/notifier'
import { APP_USER_MODEL_ID, ElectronToasts, FakeToasts, ensureShortcutAppId } from './notifications/toasts'
import { PinStore } from './pins/pin-store'
import { PinnedFolders } from './pins/pinned-folders'
import { sendTo } from './ipc/renderer-events'
import { SeshManager } from './seshes/sesh-manager'
import { SeshStore } from './seshes/sesh-store'
import { SettingsStore } from './settings/settings-store'
import { findShells, lastResortShell, pickShell } from './terminals/shells'
import { TerminalHost } from './terminals/terminal-host'
import { createWebWindows } from './web/electron-web-windows'
import { BrowserExtension } from './web/extension/browser-extension'
import { WorkspaceKeeper } from './restore/workspace-keeper'
import { restoreWorkspace } from './restore/restore-workspace'
import { Splits } from './splits/splits'
import { ReleaseNotes } from './release-notes/release-notes'
import { folderNotes, webNotes } from './release-notes/notes-source'
import { answerNotePicture } from './release-notes/notes-images'
import { NOTES_IMAGE_SCHEME } from '../shared/release-notes'
import { shownWith, splitOf } from '../shared/splits'
import { WorkspaceStore } from './restore/workspace-store'
import { createFakeWebWindows } from './web/fake-browsers'
import { isTagWindow } from './web/tag-window'
import {
  createFloatingSplitWindow,
  createFloatingWindow,
  electronScreens,
  firstSplitBounds,
  onScreensChanged,
} from './windows/floating-window'
import { FloatingSplits } from './windows/floating-splits'
import { FloatingWindows } from './windows/floating-windows'
import { SeshWindows } from './windows/sesh-windows'
import { raiseWindow } from './windows/raise-window'
import { warningsLog } from './app/warnings-log'

/**
 * Started with this flag, sesh's executable is the sesh host, not the app: the same way in development and in a
 * packaged build, which runs only this entry.
 */
const isHost = process.argv.includes(HOST_FLAG)
if (isHost) createRequire(__filename)(path.join(__dirname, 'host.js'))

// Tests and side-by-side development runs keep their data apart from the real user data.
if (!isHost && process.env.SESH_USER_DATA) app.setPath('userData', path.resolve(process.env.SESH_USER_DATA))

/** Tests check pinned folders more often, so a missing folder is marked without a long wait. */
const pinCheckMs = Number(process.env.SESH_PIN_CHECK_MS) || undefined
/** Tests save the workspace sooner, so they wait less for it. */
const workspaceSaveMs = Number(process.env.SESH_WORKSPACE_SAVE_MS) || undefined

/** Tests make the 15 minute Do not disturb this short, so they see it end. */
const shortDoNotDisturbMs = Number(process.env.SESH_DND_SHORT_MS) || undefined

/** Bookmark changes come in bursts (an edit, then a pin); what the agents are told is written once they pause. */
const INSTRUCTIONS_DELAY_MS = 500

/** Ending the seshes longer than this is logged, as quitting should not keep the user waiting. */
const SLOW_SHUTDOWN_MS = 500

const claudeHome = process.env.CLAUDE_CONFIG_DIR ?? path.join(homedir(), '.claude')

/** The end-to-end tests read desktop notifications from memory, as they cannot see real ones. */
const fakeToasts = process.env.SESH_FAKE_NOTIFICATIONS === '1' ? new FakeToasts() : undefined

// Desktop notifications on Windows show under this identity; set before any window or notification exists.
if (!isHost && process.platform === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID)

// Markdown tabs and the What's new dialog load pictures through schemes of sesh's own, which must be known before
// the app is ready.
if (!isHost) {
  protocol.registerSchemesAsPrivileged([
    { scheme: MARKDOWN_IMAGE_SCHEME, privileges: { standard: true, secure: true } },
    { scheme: NOTES_IMAGE_SCHEME, privileges: { standard: true, secure: true } },
  ])
}

function broadcast<C extends keyof EventChannels>(channel: C, ...args: EventChannels[C]): void {
  for (const window of BrowserWindow.getAllWindows()) {
    if (!isTagWindow(window)) sendTo(window.webContents, channel, ...args)
  }
}

/** One sesh per data folder: its seshes run in one host, and two apps would both take them up. */
const firstInstance = !isHost && app.requestSingleInstanceLock()
if (!isHost && !firstInstance) app.quit()

void app.whenReady().then(() => {
  if (!firstInstance) return
  // No application menu: its default shortcuts (Ctrl+W, Ctrl+R and others) belong to the agent in the terminal.
  Menu.setApplicationMenu(null)

  const userData = app.getPath('userData')
  const notices = new Notices()
  const settings = new SettingsStore(userData, notices.report)
  const hostScript = path.join(__dirname, 'host.js')
  const executable = lastingExecutable(process.execPath, process.env)
  const hostBuild = buildOf(hostScript)
  const terminals = new TerminalHost({
    reopen: () => openHost(userData),
    connect: () =>
      connectHost({
        userData,
        // A packaged sesh runs its own entry; in development Electron is told which script to run.
        hostArgs: app.isPackaged ? [] : [path.join(__dirname, 'index.js')],
        execPath: executable,
        env: process.env,
        ours: { protocol: HOST_PROTOCOL, build: hostBuild },
        ask: askAboutOlderHost,
      }).catch((error: unknown) => {
        if (error instanceof HostDeclinedError) lifecycle.quit()
        else
          notices.report(
            `The seshes cannot run: the sesh host could not be reached (${String(error)}). sesh tries again when a ` +
              'sesh starts. If it keeps failing, end the electron.exe that runs host.js in Task Manager, then restart sesh.',
          )
        throw error
      }),
  })
  const notificationHistory = new NotificationHistory(userData, notices.report)
  const projectsDir = path.join(claudeHome, 'projects')
  const indexCache = new IndexCache(path.join(userData, 'conversation-index.json'))
  const conversations = new ConversationIndex(projectsDir, indexCache.load())
  const projectsWatcher = new ProjectsWatcher(conversations, projectsDir)
  const fakeBrowsers = process.env.SESH_FAKE_EDGE === '1'
  const warn = warningsLog(path.join(userData, 'warnings.log'))
  const browserExtension = new BrowserExtension({
    userData,
    extensionDir: path.join(__dirname, '../../resources/browser-extension'),
    register: !fakeBrowsers,
    hostRuntime: { execPath: process.execPath, script: path.join(__dirname, 'tabs-host.js') },
    warn,
  })
  void browserExtension.start()
  const isDoNotDisturbOn = (seshId: string): boolean => doNotDisturb.isOnFor(seshId)
  const { tabs } = browserExtension
  const fake = fakeBrowsers
    ? createFakeWebWindows(settings, process.env.SESH_FAKE_EDGE_FILE, tabs, warn, notices.report, isDoNotDisturbOn)
    : undefined
  const web = fake?.web ?? createWebWindows(settings, tabs, warn, notices.report, undefined, isDoNotDisturbOn)
  const agentRequests = new AgentRequests()
  const agentPages = new AgentPages({
    choice: () => settings.get().agentPages,
    web,
    openOutside: fake ? fake.openOutside : (address) => electronShell.openExternal(address),
    requests: agentRequests,
    shown: (seshId, address) => bookmarkSuggestions.noteOpen(seshId, address),
    doNotDisturb: isDoNotDisturbOn,
    noted: (seshId, kind, address) => notifier.note(seshId, kind, address),
  })
  const agentThisPage = new AgentThisPage({
    choice: () => settings.get().agentThisPage,
    pageInView: (seshId) => web.pageInView(seshId),
    requests: agentRequests,
  })
  const opening = openChannel({
    userData,
    binDir: path.join(userData, 'bin'),
    runtime: { execPath: process.execPath, script: path.join(__dirname, 'sesh-open.js') },
    handlers: {
      page: (seshId, target, { browser }) =>
        agentPages.handle(seshId, target, browser === undefined ? {} : { browserName: browser }),
      markdown: (seshId, target) => agentMarkdown.handle(seshId, target),
      bookmark: (seshId, target, { args }) => agentBookmarks.open(seshId, target, args),
      bookmarks: (seshId, target, { args }) => agentBookmarks.list(seshId, target, args),
      'suggest-bookmark': (seshId, target, { args }) => agentBookmarks.suggest(seshId, target, args),
      'this-page': (seshId) => agentThisPage.handle(seshId),
      wait: (seshId, target, { args }) => Promise.resolve(agentWaits.handle(seshId, target, args)),
    },
    report: notices.report,
  })
  const lookup = conversationLookup(conversations, claudeHome)
  const seshes: SeshManager = new SeshManager({
    store: new SeshStore(userData, notices.report),
    settings,
    terminals,
    seshesDir: path.join(userData, 'seshes'),
    conversations: lookup,
    liveNames: liveNames(claudeHome),
    env: process.env,
    isLookingAt: (seshId) => windows.isLookingAt(seshId),
    shellsRunning: (seshId) => terminals.shellsRunning(seshId),
    shell: (folder, shellId) => {
      const shell =
        pickShell(findShells({ env: process.env }), settings.get().defaultShell, shellId) ?? lastResortShell()
      return { id: shell.id, name: shell.name, ...shell.launch(folder) }
    },
    ...(opening
      ? {
          openChannel: opening,
          agentInstructions: (folder: string): string =>
            AGENT_INSTRUCTIONS +
            browserInstructions(web.installedBrowsers()) +
            bookmarkInstructions(bookmarks.applicable(folder).map(({ item }) => item.name)),
        }
      : {}),
  })
  const doNotDisturb = new DoNotDisturbService({
    userDataDir: userData,
    report: notices.report,
    quietModeWasOn: settings.quietModeWasOn,
    seshes,
    history: notificationHistory,
    ...(shortDoNotDisturbMs
      ? { durationMs: (duration) => (duration === '15m' ? shortDoNotDisturbMs : undefined) }
      : {}),
  })
  const agentWaits = new AgentWaits({
    limit: () => settings.get().longestWait,
    keepsAwake: (seshId) => settings.get().keepAwake || (seshes.get(seshId)?.keepAwake ?? false),
    seshes,
  })
  const bookmarkStore = new BookmarkStore(userData, notices.report)
  const recentBookmarks = new RecentStore(userData, notices.report)
  const bookmarks: Bookmarks = new Bookmarks({
    store: bookmarkStore,
    recent: recentBookmarks,
    folderFiles: new FolderBookmarks(),
    favourites: new Favourites(),
    folderOf: (seshId: string): string | undefined => seshes.folderOf(seshId),
    openFolders: (): string[] => seshes.list().map(({ sesh }) => sesh.folder),
    browser: () => effectiveBrowser(settings.get().webBrowser, web.installedBrowsers()) ?? DEFAULT_BROWSER,
    web,
  })
  const pages = new Pages({
    userDataDir: userData,
    report: notices.report,
    bookmarks: (seshId) => (seshId === null ? bookmarks.withoutSesh() : bookmarks.forSesh(seshId)),
    history: new BrowserHistory({ oldWorkDir: path.join(userData, 'tmp') }),
    browser: () => effectiveBrowser(settings.get().webBrowser, web.installedBrowsers()) ?? DEFAULT_BROWSER,
    showHistory: () => settings.get().pagesFromHistory,
    web,
    openOutside: (address) => void (fake ? fake.openOutside(address) : electronShell.openExternal(address)),
  })
  pages.on('changed', (pins) => broadcast('pages:pins-changed', pins))
  const bookmarkSuggestions = new BookmarkSuggestions({
    userDataDir: userData,
    report: notices.report,
    enabled: () => settings.get().suggestBookmarks,
    isOpen: (seshId) => seshes.isOpen(seshId),
    covered: (seshId, address) => bookmarks.covers(seshId, address),
  })
  const agentBookmarks = new AgentBookmarks({
    bookmarks,
    history: {
      allowed: () => settings.get().agentSeesHistory && settings.get().pagesFromHistory,
      pages: () => pages.visited(),
    },
    folderOf: (seshId) => seshes.folderOf(seshId),
    pages: agentPages,
    offer: (seshId, name, address) => bookmarkSuggestions.offerFromAgent(seshId, name, address),
  })
  const agentMarkdown = new AgentMarkdown({
    choice: () => settings.get().agentMarkdown,
    seshes,
    isFile: async (filePath) => (await stat(filePath).catch(() => undefined))?.isFile() ?? false,
    openOutside: fake ? fake.openOutside : (filePath) => openPath(filePath),
    requests: agentRequests,
    doNotDisturb: isDoNotDisturbOn,
    noted: (seshId, kind, filePath) => notifier.note(seshId, kind, filePath),
  })
  const markdownFiles = new MarkdownFiles()
  protocol.handle(MARKDOWN_IMAGE_SCHEME, (request) =>
    answerImageRequest(request.url, (tabId) => seshes.markdownPlace(tabId)),
  )
  // A folder in place of the public repo, for tests and for builds that must not use the network. The web is asked
  // the way the system's browser would be, so a proxy the system knows of is used.
  const notesFolder = process.env.SESH_RELEASE_NOTES_DIR
  const releaseNotes = new ReleaseNotes({
    source: notesFolder ? folderNotes(path.resolve(notesFolder)) : webNotes((url, init) => net.fetch(url, init)),
    copyDir: path.join(userData, 'release-notes'),
    version: process.env.SESH_FAKE_VERSION ?? app.getVersion(),
    userDataDir: userData,
    report: notices.report,
  })
  protocol.handle(NOTES_IMAGE_SCHEME, (request) =>
    answerNotePicture(request.url, (version, source) => releaseNotes.picture(version, source)),
  )
  releaseNotes.on('changed', (hasNew) => broadcast('whats-new:changed', hasNew))
  const list = new SeshList(seshes, conversations)
  const listLayout = new ListLayoutStore(userData, notices.report)
  const pins = new PinnedFolders({
    store: new PinStore(userData, notices.report),
    ...(pinCheckMs ? { checkEveryMs: pinCheckMs } : {}),
  })
  const lifecycle = new AppLifecycle()
  // Created before the services that use it. IPC is registered further down in this same task, so before any request.
  const mainWindow = createMainWindow()
  const floating = new FloatingWindows({
    createWindow: createFloatingWindow,
    screens: electronScreens,
    mainWindowBounds: () => mainWindow.getNormalBounds(),
    isQuitting: () => lifecycle.isQuitting,
  })
  const splits = new Splits()
  const floatingSplits = new FloatingSplits({
    windows: new FloatingWindows({
      createWindow: createFloatingSplitWindow,
      screens: electronScreens,
      mainWindowBounds: () => mainWindow.getNormalBounds(),
      isQuitting: () => lifecycle.isQuitting,
      firstBounds: firstSplitBounds,
    }),
    splits: () => splits.list(),
    sesh: (seshId) => seshes.get(seshId),
  })
  const windows = new SeshWindows({
    main: mainWindow,
    floating,
    floatingSplits,
    openSesh: (seshId) => seshes.list().find(({ sesh }) => sesh.id === seshId),
    showTab: (tabId) => seshes.showTab(tabId),
    onScreensChanged,
    web,
    shownWith: (seshId) => shownWith(splits.list(), seshId),
    panesWith: (seshId) => splitOf(splits.list(), seshId)?.seshIds ?? [seshId],
    onShown: (seshId, front) => {
      if (front) splits.shown(seshId)
      lookedAt(seshId)
    },
    onMainShown: (seshId) => keeper.setShown(seshId),
    onLookedAt: (seshId) => lookedAt(seshId),
  })
  // Bringing a window to the front that shows a sesh is looking at it.
  app.on('browser-window-focus', () => {
    for (const { sesh } of seshes.list()) if (windows.isLookingAt(sesh.id)) lookedAt(sesh.id)
  })
  /** The user looks at a sesh: its finished turn and its notifications are seen. */
  function lookedAt(seshId: string): void {
    seshes.markSeen(seshId)
    notificationHistory.markSeshRead(seshId)
  }
  const toaster = fakeToasts ?? new ElectronToasts(path.join(__dirname, '../../resources/icon.png'))
  const notifier = new Notifier({
    history: notificationHistory,
    toaster,
    seshOf: (seshId) => seshes.get(seshId),
    isLookingAt: (seshId) => windows.isLookingAt(seshId),
    doNotDisturb: isDoNotDisturbOn,
    transcriptTail: (conversationId) => transcriptTail(claudeHome, conversationId),
    goTo: (seshId) => goToSesh(seshId),
  })
  /** Shows a sesh, opening it again when it has closed; without one, or when it cannot open, shows sesh at least. */
  async function goToSesh(seshId?: string): Promise<void> {
    let open = false
    try {
      // A sesh closed since is opened again, as from the session list.
      open =
        seshId !== undefined && (seshes.isOpen(seshId) || (await seshes.reopen(seshId, false)).outcome === 'opened')
    } catch (error) {
      // Such as a sesh removed since its notification.
      console.warn(`Sesh ${seshId ?? ''} could not be shown:`, error)
    }
    if (open && seshId !== undefined) windows.bringForward(seshId, { takeKeyboard: true })
    else if (!mainWindow.isDestroyed()) raiseWindow(mainWindow, true)
  }
  doNotDisturb.on('changed', (state) => {
    broadcast('do-not-disturb:changed', state)
    describeSeshes()
  })
  doNotDisturb.on('ended', (ended) => {
    broadcast('do-not-disturb:ended', ended)
    // Behind another program the list goes unseen, so one notification says it is there.
    if (BrowserWindow.getFocusedWindow() !== null) return
    toaster.show(
      { seshId: '', title: 'Do not disturb ended', body: arrivedText(ended.notifications.length) },
      () => void goToSesh(),
    )
  })
  seshes.on('attention', (seshId, attention) => void notifier.notify(seshId, attention))
  notificationHistory.on('changed', (current) => broadcast('notifications:changed', current))
  if (process.platform === 'win32' && !fakeToasts) ensureShortcutAppId()
  const workspaceStore = new WorkspaceStore(userData, notices.report)
  const saved = workspaceStore.get()
  web.restoreGroups(saved.groups ?? [])
  const restoring = settings.get().restoreOnStart
  const keeper = new WorkspaceKeeper({
    save: (workspace) => workspaceStore.set(workspace),
    seshes: () => seshes.toSave(),
    floating: () => floating.snapshot(),
    splits: () => splits.snapshot(),
    floatingSplits: () => floatingSplits.snapshot(),
    web: () => web.toSave(),
    groups: () => web.groupsToSave(),
    isKept: (conversationId) => lookup.find(conversationId) !== undefined,
    ...(restoring ? { restoredFrom: saved } : {}),
    ...(workspaceSaveMs ? { saveDelayMs: workspaceSaveMs } : {}),
  })
  const keep = (): void => keeper.changed()

  notices.on('added', (message) => broadcast('app:notice', message))
  seshes.on('changed', (open) => {
    floating.update(open)
    floatingSplits.update()
    web.update(open)
    agentRequests.keepOnly(open.map(({ sesh }) => sesh.id))
    bookmarkSuggestions.keepOnly(open.map(({ sesh }) => sesh.id))
    markdownFiles.update(open)
    broadcast('seshes:changed', open)
    // After the windows know which seshes closed, so one that shows a split can move to a pane that is left.
    splits.update(new Set(open.map(({ sesh }) => sesh.id)))
    keep()
    describeSeshes()
  })
  const launch = appLaunch(executable, process.argv, process.cwd(), process.env)
  let updateWaiting = false
  /** Tells the host about the open seshes, for its tray and for notifications while sesh is closed. */
  function describeSeshes(): void {
    terminals.describe(
      hostSeshesFrame({
        open: seshes.list(),
        seshesDir: path.join(userData, 'seshes'),
        doNotDisturb: doNotDisturb.state().all,
        now: Date.now(),
        keepAwake: settings.get().keepAwake,
        claudeHome,
        launch,
        updateWaiting,
        eventsOffsetOf: (seshId) => seshes.eventsOffsetOf(seshId),
      }),
    )
  }
  /** Settles once the notifications of the first host connection are in the history. */
  let missedTaken: Promise<void> | undefined
  terminals.on('connected', (welcome) => {
    updateWaiting = welcome.build !== hostBuild
    describeSeshes()
    if (updateWaiting) broadcast('app:update-waiting')
    const taken = takeMissedNotifications()
    missedTaken ??= taken
  })
  /** Adds the notifications the host gave while sesh was closed to the history, once each. */
  async function takeMissedNotifications(): Promise<void> {
    const missed = await terminals.takeMissed().catch(() => [])
    for (const { id: _id, read, done: _done, ...entry } of missed) {
      const added = notificationHistory.add(entry)
      if (read) notificationHistory.markRead(added.id)
    }
  }
  terminals.on('usage', (bytes) => broadcast('seshes:memory', seshMemory(bytes)))
  terminals.on('command', (name, seshId) => {
    if (name === 'show') void goToSesh(seshId)
    else if (name === 'quit') lifecycle.quit()
    else void restartHost()
  })
  /** Replaces the host with a new one, as for an update: every sesh stops, then each is resumed. */
  async function restartHost(): Promise<void> {
    await terminals.restartHost()
    updateWaiting = false
    for (const { sesh } of seshes.list()) await seshes.retry(sesh.id)
  }
  let stopping = false
  /** Stops every sesh and the host, then quits; the seshes are resumed when sesh starts again. */
  async function stopAndQuit(): Promise<void> {
    if (stopping) return
    stopping = true
    await terminals.stopHost()
    lifecycle.quit()
  }
  /** Asks first when seshes run, unless the user chose before; returns true to keep the window open meanwhile. */
  function holdClose(): boolean {
    const running = seshes.runningCount()
    const choice = settings.get().whenClosingWithSeshes
    if (running === 0 || choice === 'keep') return false
    if (choice === 'stop') void stopAndQuit()
    else sendTo(mainWindow.webContents, 'app:close-requested', { running, mayLackTray: process.platform === 'linux' })
    return true
  }
  floating.on('changed', (tabIds) => {
    broadcast('floating:changed', tabIds)
    keep()
  })
  floating.on('placed', keep)
  splits.on('changed', (current) => {
    broadcast('splits:changed', current)
    floatingSplits.update()
    windows.viewsChanged()
    keep()
  })
  floatingSplits.on('changed', (current) => {
    broadcast('splits:floating-changed', current)
    windows.viewsChanged()
    keep()
  })
  floatingSplits.on('placed', keep)
  web.on('changed', (current) => {
    broadcast('web:changed', current)
    keep()
  })
  web.on('moved', keep)
  agentRequests.on('changed', (requests) => broadcast('agent-requests:changed', requests))
  browserExtension.on('changed', (status) => broadcast('extension:changed', status))
  markdownFiles.on('changed', (tabId, content) => broadcast('markdown:changed', tabId, content))
  conversations.on('changed', keep)
  let instructionsTimer: NodeJS.Timeout | undefined
  bookmarkStore.on('deleted', (id) => recentBookmarks.forget(refKey({ source: 'own', id })))
  bookmarkStore.on('changed', (current) => {
    broadcast('bookmarks:changed', current)
    clearTimeout(instructionsTimer)
    instructionsTimer = setTimeout(() => seshes.refreshInstructions(), INSTRUCTIONS_DELAY_MS)
  })
  // Saved before the seshes and windows close, which would otherwise be kept as the user closing them.
  lifecycle.on('quitting', () => keeper.stop())
  settings.on('changed', (current) => {
    broadcast('settings:changed', current)
    describeSeshes()
    if (!current.suggestBookmarks) bookmarkSuggestions.clear()
  })
  bookmarkSuggestions.on('changed', (current) => broadcast('bookmark-suggestions:changed', current))
  list.on('changed', (entries) => broadcast('list:changed', entries))
  pins.on('changed', (current) => broadcast('pins:changed', current))
  conversations.on('changed', () => indexCache.scheduleSave(() => conversations.all()))
  const restored = terminals
    .running()
    .catch(() => [])
    .then((running) =>
      restoring
        ? restoreWorkspace(saved, { seshes, floating, web, keeper, splits, floatingSplits }, running)
        : seshes.restore([], running, false),
    )
  registerIpc({
    releaseNotes,
    openLink: (address) => void (fake ? fake.openOutside(address) : electronShell.openExternal(address)),
    extension: browserExtension,
    seshes,
    list,
    listLayout,
    pins,
    terminals,
    settings,
    notices,
    windows,
    splits,
    floatingSplits,
    broadcastDrag: (drag) => broadcast('splits:drag', drag),
    web,
    agentPages,
    agentMarkdown,
    agentRequests,
    markdownFiles,
    bookmarks,
    pages,
    bookmarkStore,
    bookmarkSuggestions,
    notifications: notificationHistory,
    doNotDisturb,
    ...(fakeToasts ? { fakeToasts } : {}),
    ...(fake ? { fakeEdge: fake.edge, openedOutside: fake.openedOutside } : {}),
    openFolder: fake
      ? (folder) => {
          fake.openedOutside.push(folder)
          return Promise.resolve('')
        }
      : (folder) => electronShell.openPath(folder),
    showInFolder: fake
      ? (filePath) => fake.openedOutside.push(filePath)
      : (filePath) => electronShell.showItemInFolder(filePath),
    quit: () => lifecycle.quit(),
    answerClose: (answer, remember) => {
      if (remember) settings.update({ whenClosingWithSeshes: answer })
      if (answer === 'keep') lifecycle.quit()
      else void stopAndQuit()
    },
    restartHost,
    shownSeshId: async () => {
      await restored
      const shown = startRequest.showSesh ?? (restoring ? saved.shownSeshId : undefined)
      return shown !== undefined && seshes.isOpen(shown) ? shown : undefined
    },
  })
  const startRequest = appRequest(process.argv)
  void restored.then(() => {
    if (startRequest.restartHost) void restartHost()
  })
  // After the history holds what came while sesh was closed, so a Do not disturb that ran out meanwhile lists it.
  void restored.then(() => missedTaken).then(() => doNotDisturb.start())
  mainWindow.webContents.on('did-finish-load', () => {
    if (updateWaiting) sendTo(mainWindow.webContents, 'app:update-waiting')
  })
  app.on('will-quit', () => {
    keeper.stop()
    notifier.stop()
    doNotDisturb.stop()
    projectsWatcher.stop()
    pins.stop()
    web.stop()
    browserExtension.stop()
    opening?.stop()
    markdownFiles.stop()
    const shutdownStart = performance.now()
    // The host carries on reading each events file where sesh stopped.
    seshes.shutdown(describeSeshes)
    const shutdownMs = Math.round(performance.now() - shutdownStart)
    if (shutdownMs > SLOW_SHUTDOWN_MS) console.warn(`Ending the seshes took ${shutdownMs} ms`)
    settings.flush()
    bookmarkStore.flush()
    recentBookmarks.flush()
    bookmarkSuggestions.flush()
    notificationHistory.flush()
    indexCache.flush()
  })
  // Only after a scan that read every folder, so a conversation in a folder that could not be read is not forgotten.
  projectsWatcher.on('scanned', () => listLayout.dropUnknownHiddenEntries(entryIds(list.entries())))
  listLayout.on('changed', (layout) => broadcast('list:layout-changed', layout))
  void projectsWatcher.start()
  pins.start()

  lifecycle.guard(mainWindow, holdClose)
  // Starting sesh again brings the running one forward instead, doing what it was started for.
  app.on('second-instance', (_event, argv) => {
    const request = appRequest(argv)
    void goToSesh(request.showSesh)
    if (request.restartHost) void restartHost()
  })
  if (outsideProfile(userData)) {
    notices.report(
      `sesh keeps its data in ${userData}, outside your user profile. Make sure only you can read it: it holds the ` +
        'key to your running seshes.',
    )
  }
})

/** Asks what to do about seshes running in a host this sesh cannot use, which only an older sesh can reach. */
async function askAboutOlderHost(running: number): Promise<'restart' | 'quit'> {
  const { response } = await dialog.showMessageBox({
    type: 'warning',
    title: 'sesh',
    message: 'Seshes from an older version of sesh are still running',
    detail:
      `This sesh cannot connect to them (${running} running ${running === 1 ? 'process' : 'processes'}).\n\n` +
      'Stop and resume: every running sesh is stopped now, so whatever Claude Code or a terminal is doing is cut ' +
      'off, and each sesh is then resumed with its history.\n\n' +
      'Quit sesh: nothing is stopped; the seshes keep running, and the older sesh can still show them.',
    buttons: ['Stop and resume the seshes', 'Quit sesh'],
    defaultId: 1,
    cancelId: 1,
    noLink: true,
  })
  return response === 0 ? 'restart' : 'quit'
}

/** Opens a file in the program the system uses for it. Rejects with the system's reason when it cannot. */
async function openPath(filePath: string): Promise<void> {
  const problem = await electronShell.openPath(filePath)
  if (problem) throw new Error(problem)
}
