import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { BROWSERS, BROWSER_IDS, effectiveBrowser, type BrowserId } from '../../shared/browsers'
import type { OpenSesh } from '../../shared/sesh'
import { folderName } from '../../shared/folders'
import { seshNames } from '../../shared/sesh-names'
import { notWebAddressMessage, webAddress } from '../../shared/web-address'
import {
  browserWindowTitle,
  type CloseWebOutcome,
  type OpenWebProblem,
  type OpenWebResult,
  type TagState,
  type WebWindow,
} from '../../shared/web'
import type { SavedWebWindow } from '../restore/workspace'
import { fitOnScreen, keepOnScreen, type Rect } from '../windows/placement'
import type { BrowserWindowControl, BrowserWindowRef, ListedBrowserWindow } from './browser-window-control'
import {
  SeshGroups,
  groupColourOf,
  groupSpecOf,
  type PendingGroup,
  type SavedGroup,
  type SeshLook,
} from './extension/sesh-groups'
import type { MenuSesh } from './extension/protocol'
import type { BrowserTabs } from './extension/tabs-server'
import { TAG_POINTER_MARGIN, pointerNearTag, tagBounds } from './tag-bounds'

/** How often browser windows are listed while waiting for a new one, and for how long at most. */
const OPEN_POLL_MS = 250
const OPEN_TIMEOUT_MS = 15_000
/** How often owned windows are checked for being closed or retitled, in case a hook event was missed. */
const CHECK_EVERY_MS = 2000
/** How long a window opened through the extension waits for it to bring its group back before opening the old way. */
export const RESTORE_WAIT_MS = 30_000
/** How long before its browser run was last seen a tab may have closed and still be brought back with its history. */
const CLOSED_MARGIN_MS = 60_000
/** How often the pointer is read while a tag is shown. */
const POINTER_EVERY_MS = 100

/** A tag window: a small window of sesh's own that sits on a browser window. */
export interface TagWindow {
  /** Its native handle. */
  readonly handle: bigint
  /** Shows it without activating it. */
  show(): void
  setOpacity(opacity: number): void
  /** Sends it a new name or colour to show. */
  update(state: TagState): void
  close(): void
}

/** The screens connected now, in screen pixels. */
export interface PixelScreens {
  workAreas(): Rect[]
  primaryWorkArea(): Rect
}

export interface WebWindowsOptions {
  control: BrowserWindowControl
  /** Where a browser's program is, or undefined when it is not installed. */
  findBrowser(browser: BrowserId): string | undefined
  /** The browser chosen in Settings. */
  chosenBrowser(): BrowserId
  /** Starts a browser's program, detached. Rejects when it cannot be started. */
  start(program: string, args: string[], browser: BrowserId): Promise<void>
  /** Whether switching to a sesh minimises the other seshes' web windows. */
  stepBackOthers(): boolean
  screens: PixelScreens
  /** The pointer's position, in screen pixels. */
  pointer(): { x: number; y: number }
  createTag(windowId: string): TagWindow
  /** The names a browser may write for the user's profiles in window titles. */
  profileNames(browser: BrowserId): string[]
  /** The tabs sesh's browser extension reports, when it can be reached at all. */
  tabs?: BrowserTabs
  /** Says why a page opened the plain way rather than through the extension. */
  warn?(message: string): void
  /** Tells the user something they should act on. */
  notice?(message: string): void
  /** Whether Do not disturb is on for a sesh, so a window sesh opens for it by itself stays back. */
  doNotDisturb?(seshId: string): boolean
  /** How often browser windows are listed while waiting for a new one; browsers in memory open theirs at once. */
  openPollMs?: number
  /** How often owned windows are checked for being closed or retitled. */
  checkEveryMs?: number
}

/** The page a sesh shows the owner, as the agent may be told: from the extension when it knows the window's tabs. */
export interface PageInView {
  title?: string
  address: string
  /** Whether the address is the page shown now, rather than the one the window was opened on. */
  current: boolean
}

/** A web window a sesh owns, with what only the main process knows of it. */
interface Owned {
  id: string
  openedAt: number
  seshId: string
  address: string
  browser: BrowserId
  title?: string
  /** The browser window. Missing where the system does not let sesh see other apps' windows. */
  ref?: BrowserWindowRef
  /** The window as sesh's browser extension names it, when sesh opened it through the extension. */
  extensionWindow?: string
  unwatch?: () => void
  tag?: { window: TagWindow; bounds?: Rect; scale: number; faded: boolean }
}

/**
 * The web windows of every sesh: the only place that knows which browser windows belong to which sesh. It only moves,
 * raises or minimises browser windows it opened for a sesh that are still listed. Emits 'changed' with every window
 * after any change to the list, and 'moved' when the user moves one.
 */
export class WebWindows extends EventEmitter<{ changed: [windows: WebWindow[]]; moved: [] }> {
  private readonly windows = new Map<string, Owned>()
  /** The open seshes' tag states. A window whose sesh is not here belongs to a closed sesh. */
  private openSeshes = new Map<string, TagState>()
  /** Each sesh's windows as they stacked when the user last left the sesh, top first. */
  private readonly stackOrder = new Map<string, bigint[]>()
  private shownSeshId?: string
  /** Every sesh in view: the shown one and the seshes shown with it in a split. */
  private shownIds: ReadonlySet<string> = new Set()
  private queue: Promise<unknown> = Promise.resolve()
  /** Each browser's profile names, read when one of its windows is taken. */
  private readonly profiles = new Map<BrowserId, string[]>()
  private checkTimer?: NodeJS.Timeout
  private pointerTimer?: NodeJS.Timeout

  /** Which browser tab groups are which sesh's, while sesh's browser extension is there to report them. */
  private readonly groups?: SeshGroups
  /** When sesh first saw a sesh's tabs in a window it did not open for that sesh, so the tab bar keeps its order. */
  private readonly firstSeen = new Map<string, number>()
  /** The windows as last emitted, so a tab report that changes nothing a sesh shows is not passed on. */
  private lastEmitted = ''
  /** The sesh shown last, whose groups are expanded and the other seshes' collapsed once the extension reports. */
  private groupsShownFor?: string
  /** Whether that was done, so showing the sesh again leaves groups as the user set them since. */
  private groupsShown = false
  /** Saved windows opened through the extension that wait for their group to come back, by extension window key. */
  private readonly awaiting = new Map<string, { window: Owned; bounds?: Rect; browserStarted?: boolean }>()
  private awaitTimer?: NodeJS.Timeout
  /** The browsers the extension was used in: connected while sesh runs, or holding a sesh's saved group. */
  private readonly extensionBrowsers = new Set<string>()
  /** The browsers the user was told the extension is not connected in. */
  private readonly noticedBrowsers = new Set<string>()
  /** The browsers the user was told run an extension too old to open pages in the background. */
  private readonly noticedOldExtension = new Set<string>()
  private pendingTimer?: NodeJS.Timeout

  constructor(private readonly options: WebWindowsOptions) {
    super()
    if (options.tabs) {
      this.groups = new SeshGroups(options.tabs)
      options.tabs.on('changed', () => {
        for (const browser of options.tabs?.connectedBrowsers() ?? []) this.extensionBrowsers.add(browser)
        this.groups?.update(this.seshLooks())
        this.showGroups()
        this.bringBackGroups()
        this.emitChanged(true)
      })
      options.tabs.on('move', (windowKey, tabId, seshId) => void this.moveTab(windowKey, tabId, seshId))
    }
  }

  /**
   * Opens `text` as a web address in a new window owned by the sesh: in `browser` when it is installed, else in the one
   * chosen in Settings, else in Edge, else in any browser installed. Opens run one at a time. With `background` the
   * page neither comes to the front nor takes the keyboard: a tab that is not selected, or a minimised window.
   */
  open(seshId: string, text: string, browser?: BrowserId, { background = false } = {}): Promise<OpenWebResult> {
    return this.inTurn(() => this.openNow(seshId, text, browser, background))
  }

  /**
   * Whether a page can open in the background in the browser `open` would use: through the extension where it is
   * connected, else by minimising the new window. An extension too old for it gets the user a notice, once per browser.
   */
  canOpenInBackground(asked?: BrowserId): boolean {
    const found = this.browserFor(asked)
    const { tabs, control } = this.options
    if (!('browser' in found)) return control.canControl
    const { browser } = found
    if (!tabs || (browser !== 'edge' && browser !== 'chrome') || !this.groups?.connected(browser)) {
      return control.canControl
    }
    if (tabs.opensInBackground(browser)) return true
    if (!this.noticedOldExtension.has(browser)) {
      this.noticedOldExtension.add(browser)
      this.options.notice?.(
        `The browser extension running in ${BROWSERS[browser].name} is an older version that cannot open pages in the background, so during Do not disturb pages wait for your yes. Restart ${BROWSERS[browser].name}, or reload the extension on its extensions page.`,
      )
    }
    return false
  }

  /**
   * Every web window: each window sesh opened, with the tabs of its sesh's groups in it while the extension is connected
   * in its browser, and each other window holding tabs of a sesh's groups.
   */
  all(): WebWindow[] {
    const owned = [...this.windows.values()].map((window) => this.toWebWindow(window))
    return [...owned, ...this.groupWindows()]
  }

  /** The browsers installed now, Edge first. */
  installedBrowsers(): BrowserId[] {
    return BROWSER_IDS.filter((browser) => this.options.findBrowser(browser) !== undefined)
  }

  windowsOf(seshId: string): WebWindow[] {
    return this.all().filter((window) => window.seshId === seshId)
  }

  /** The browser window of a web window, for the end-to-end tests. */
  browserWindowOf(windowId: string): BrowserWindowRef | undefined {
    return this.windows.get(windowId)?.ref
  }

  /** What a tag shows, or undefined when its window has no tag. */
  tagState(windowId: string): TagState | undefined {
    const window = this.windows.get(windowId)
    return window?.tag ? this.openSeshes.get(window.seshId) : undefined
  }

  /** Selects one tab of a sesh's groups in the browser and brings its window forward. */
  showTab(windowId: string, tabId: number): void {
    const found = this.seshTab(windowId, tabId)
    if (!found) return
    this.options.tabs?.showTab(found.windowKey, tabId)
    if (this.windows.has(windowId)) this.bringForward(windowId)
  }

  /** Closes one tab of a sesh's groups; the browser closes the window with its last tab. */
  closeTab(windowId: string, tabId: number): void {
    const found = this.seshTab(windowId, tabId)
    if (found) this.options.tabs?.closeTab(found.windowKey, tabId)
  }

  /**
   * The page the owner sees in a sesh: the tab of its groups the owner looked at last; without the extension, the
   * selected tab of its window highest in the stacking order, or of its newest window where windows cannot be seen.
   * Undefined when the sesh has no web pages.
   */
  pageInView(seshId: string): PageInView | undefined {
    const tab = this.groups?.lastLookedAt(seshId)
    if (tab) return { address: tab.url, current: true, ...(tab.title ? { title: tab.title } : {}) }
    const own = [...this.windows.values()].filter((window) => window.seshId === seshId && !this.showsGroups(window))
    const stacking = this.options.control.list().map(({ handle }) => handle)
    const depth = (window: Owned): number => {
      const at = window.ref ? stacking.indexOf(window.ref.handle) : -1
      return at === -1 ? Number.MAX_SAFE_INTEGER : at
    }
    const [top] = own.sort((a, b) => depth(a) - depth(b) || b.openedAt - a.openedAt)
    if (!top) return undefined
    return { address: top.address, current: false, ...(top.title ? { title: top.title } : {}) }
  }

  /** The extension's key for a web window's tab, when the window is an open sesh's and the tab is in its groups. */
  private seshTab(windowId: string, tabId: number): { windowKey: string } | undefined {
    const window = this.all().find(({ id }) => id === windowId)
    if (!window || !this.openSeshes.has(window.seshId) || !window.tabs?.some(({ id }) => id === tabId)) return undefined
    const windowKey = this.windows.get(windowId)?.extensionWindow ?? windowId.slice(windowId.indexOf('@') + 1)
    return { windowKey }
  }

  /** Brings one window of an open sesh forward, restored if minimised, and gives it the keyboard. */
  bringForward(windowId: string): void {
    const window = this.windows.get(windowId)
    if (!window?.ref || !this.openSeshes.has(window.seshId) || !this.stillOpen(window)) return
    this.keepOnScreen(window.ref)
    this.options.control.activate(window.ref)
  }

  /**
   * Whether the sesh still has a window opened on the address `text` means, in `browser` when given, else in any
   * browser. If so, and the sesh is shown, that window comes forward, unless `raise` is false.
   */
  showOpen(seshId: string, text: string, browser?: BrowserId, { raise = true } = {}): boolean {
    const address = webAddress(text)
    const tab = address ? this.groups?.tabOn(seshId, address) : undefined
    const shown = raise && (this.shownSeshId === undefined || this.shownIds.has(seshId))
    if (tab && (browser === undefined || tab.browser === browser)) {
      if (shown) {
        this.options.tabs?.showTab(tab.windowKey, tab.tabId)
      }
      return true
    }
    const window = [...this.windows.values()].find(
      (w) => w.seshId === seshId && w.address === address && (browser === undefined || w.browser === browser),
    )
    if (!window || !this.stillOpen(window)) return false
    if (shown) this.bringForward(window.id)
    return true
  }

  /**
   * Takes a window out of its sesh at once, then closes its page: the window when the page is alone in it, else only the
   * page's tab. Where other apps' windows cannot be seen, it is only taken out.
   */
  async close(windowId: string): Promise<CloseWebOutcome> {
    const window = this.windows.get(windowId)
    if (!window) return 'removed'
    const { control } = this.options
    const open = window.ref !== undefined && control.isOpen(window.ref)
    // The web tab showed the selected browser tab's title, so that is the tab the user asked to close.
    if (open) this.refreshTitle(window)
    this.remove(window)
    this.emitChanged()
    if (!window.ref) return 'removed'
    if (!open) return 'window-closed'
    return control.closePage(window.ref, window.title ?? '')
  }

  /**
   * Steps back the windows of the open seshes not in view, when the setting is on, and brings this sesh's windows
   * forward in the order they stacked when the user left it, just below the window `below` when given. The seshes
   * `shownWith` it in a split stay in view, behind this sesh's windows.
   */
  switchTo(seshId: string, below?: bigint, shownWith: readonly string[] = []): void {
    const { control } = this.options
    const inView = new Set([seshId, ...shownWith])
    const groupsFor = [...inView].sort().join('\n')
    if (this.groupsShownFor !== groupsFor) {
      this.groupsShownFor = groupsFor
      this.groupsShown = false
    }
    const before = this.shownIds
    const left = this.shownSeshId
    this.shownIds = inView
    this.showGroups()
    if (!control.canControl) return
    this.checkWindows()
    const cameIntoView = [...inView].filter((id) => id !== seshId && !before.has(id))
    const wentOutOfView = [...before].some((id) => !inView.has(id))
    // Showing what is shown already leaves the windows as the user has arranged them since.
    if (left === seshId && cameIntoView.length === 0 && !wentOutOfView) return
    this.shownSeshId = seshId
    if (left !== undefined && left !== seshId) this.rememberStacking(left)
    if (this.options.stepBackOthers()) {
      for (const window of this.windows.values()) {
        if (window.ref && !inView.has(window.seshId) && this.openSeshes.has(window.seshId)) {
          control.stepBack(window.ref)
        }
      }
    }
    // Raised last, this sesh's windows end in front of the others in view.
    const toRaise = left === seshId && cameIntoView.length === 0 ? [] : [...cameIntoView, seshId]
    for (const id of toRaise) {
      if (!this.openSeshes.has(id)) continue
      for (const ref of this.inRaiseOrder(id)) {
        this.keepOnScreen(ref)
        control.raise(ref, below)
      }
    }
  }

  /** Follows the open seshes: tags show their names and colours, and a closed sesh's windows lose theirs. */
  update(open: OpenSesh[]): void {
    this.openSeshes = new Map(
      open.map(({ sesh }) => [sesh.id, { name: seshNames(sesh).name, colour: sesh.colour ?? 0 }]),
    )
    for (const window of this.windows.values()) {
      const state = this.openSeshes.get(window.seshId)
      if (!state) this.removeTag(window)
      else if (window.tag) window.tag.window.update(state)
      else this.addTag(window)
    }
    this.updateTimers()
    this.groups?.update(this.seshLooks())
    this.options.tabs?.setSeshes(menuSeshesOf(open))
    this.bringBackGroups()
  }

  /** Which sesh each browser tab group is, to keep across a restart of sesh. */
  groupsToSave(): SavedGroup[] {
    return this.groups?.toSave() ?? []
  }

  /** Takes back which sesh each group was when sesh last stopped. */
  restoreGroups(saved: readonly SavedGroup[]): void {
    for (const { browser } of saved) if (browser) this.extensionBrowsers.add(browser)
    this.groups?.restore(saved)
  }

  /** Every window with what is needed to find it again or reopen it after a restart. */
  toSave(): SavedWebWindow[] {
    return [...this.windows.values()].map(({ id, seshId, address, browser, title, ref, openedAt, extensionWindow }) => {
      const bounds = ref && this.options.control.placement(ref)
      return {
        id,
        seshId,
        address,
        browser,
        openedAt,
        ...(title ? { title } : {}),
        ...(ref ? { handle: ref.handle.toString(), pid: ref.pid } : {}),
        ...(bounds ? { bounds } : {}),
        ...(extensionWindow ? { extensionWindow } : {}),
      }
    })
  }

  /**
   * Takes back saved windows after a restart: those still open as they are, and for open seshes, those that are gone
   * opened again on their first page at their saved place. Runs in turn with opening pages.
   */
  restore(saved: SavedWebWindow[]): Promise<void> {
    return this.inTurn(() => this.restoreNow(saved))
  }

  /** Stops the checks and removes the hooks, as sesh quits. Browser windows stay as they are. */
  stop(): void {
    clearInterval(this.checkTimer)
    clearInterval(this.pointerTimer)
    clearTimeout(this.awaitTimer)
    clearTimeout(this.pendingTimer)
    this.checkTimer = this.pointerTimer = undefined
    for (const window of this.windows.values()) window.unwatch?.()
    this.options.control.stop()
  }

  private async openNow(seshId: string, text: string, asked?: BrowserId, background = false): Promise<OpenWebResult> {
    const address = webAddress(text)
    if (!address) return problem('not-a-web-address', notWebAddressMessage(text))
    const found = this.browserFor(asked)
    if ('missing' in found) {
      const { name, download } = BROWSERS[found.missing]
      return problem('browser-not-found', `${name} was not found. Install it from ${download} and try again.`)
    }
    const window: Owned = { id: randomUUID(), seshId, address, browser: found.browser, openedAt: Date.now() }
    const grouped = await this.openInGroup(window, background)
    if ('window' in grouped) return { outcome: 'opened', window: grouped.window }
    if (grouped.reason) {
      this.options.warn?.(
        `Opened a page on ${siteOf(address) ?? 'an address'} in a plain ${BROWSERS[found.browser].name} window, not in a tab group: ${grouped.reason}.`,
      )
    }
    if (grouped.notConnected) this.noticeNotConnected(found.browser)
    if (background && !this.options.control.canControl) {
      return problem('browser-did-not-open', 'The page could not open in the background, so it was not opened.')
    }
    const opened = await this.startBrowser(found, [address])
    if (opened.outcome === 'problem') return opened
    if (opened.found) this.take(window, opened.found)
    this.own(window, background)
    this.emitChanged()
    return { outcome: 'opened', window: this.toWebWindow(window) }
  }

  /**
   * Opens a page through the extension, where it is connected in the window's browser: as a tab of the sesh's group
   * there, else in a new window with a new group named after the sesh, which sesh then owns. Otherwise says why not;
   * with no reason where the extension has no part in that browser.
   */
  private async openInGroup(
    window: Owned,
    background: boolean,
  ): Promise<{ window: WebWindow } | { reason?: string; notConnected?: boolean }> {
    const { tabs } = this.options
    const browser = window.browser
    if (!tabs || !this.groups || (browser !== 'edge' && browser !== 'chrome')) return {}
    if (!this.groups.connected(browser)) {
      // Where the extension was never used, the plain way is simply how pages open.
      if (!this.extensionBrowsers.has(browser)) return {}
      const connected = tabs.connectedBrowsers().map((other) => BROWSERS[other].name)
      const elsewhere = connected.length > 0 ? ` (it is in ${connected.join(', ')})` : ''
      return { reason: `the extension is not connected in ${BROWSERS[browser].name}${elsewhere}`, notConnected: true }
    }
    const existing = this.groups.groupFor(window.seshId, browser)
    let failed: string | undefined
    if (existing) {
      const opened = await tabs.open(window.address, { groupKey: existing }, background)
      if (!('failed' in opened)) {
        this.emitChanged()
        const { seshId, address, openedAt } = window
        return { window: { id: `${seshId}@${opened.windowKey}`, seshId, address, browser, openedAt } }
      }
      // A group the browser no longer has, as when its report is behind, still leaves a new group to open in.
      failed = `opening it in the sesh's group failed (${opened.failed})`
    }
    const state = this.openSeshes.get(window.seshId)
    const look = { name: state?.name ?? 'sesh', colour: state?.colour ?? 0 }
    const { control } = this.options
    const before = this.listedHandles()
    const opened = await tabs.open(window.address, { browser, group: groupSpecOf(look) }, background)
    if ('failed' in opened) {
      const inNewWindow = `opening it in a new window failed (${opened.failed})`
      return { reason: failed ? `${failed}, and ${inNewWindow}` : inNewWindow }
    }
    this.groups.own(opened.groupKey, window.seshId, look)
    window.extensionWindow = opened.windowKey
    const found = control.canControl ? await this.newBrowserWindow(before, window.address, browser) : undefined
    if (found) this.take(window, found)
    this.own(window, background)
    this.emitChanged()
    return { window: this.toWebWindow(window) }
  }

  /**
   * Tells the user, once per browser while sesh runs, that the extension they used there is off while the browser runs,
   * so pages open in their own windows. A browser that is merely closed says nothing.
   */
  private noticeNotConnected(browser: BrowserId): void {
    if (!this.browserRuns(browser) || this.noticedBrowsers.has(browser)) return
    this.noticedBrowsers.add(browser)
    this.options.notice?.(
      `The browser extension is not connected in ${BROWSERS[browser].name}, so this page opened in its own window. Settings > Browser extension says how to turn it on.`,
    )
  }

  /** Expands the shown sesh's groups and collapses the others', once per switch, as soon as the extension reports. */
  private showGroups(): void {
    if (this.groupsShown || this.groupsShownFor === undefined || !this.groups) return
    if (this.options.tabs?.windows().length === 0) return
    this.groupsShown = true
    this.groups.show(this.shownIds, new Set(this.openSeshes.keys()))
  }

  /**
   * Moves a browser tab into an open sesh's group in the tab's window, making a group for the sesh there when it has
   * none, as the user asked from the browser.
   */
  private async moveTab(windowKey: string, tabId: number, seshId: string): Promise<void> {
    const { tabs } = this.options
    const state = this.openSeshes.get(seshId)
    if (!tabs || !this.groups || !state) return
    const existing = this.groups.groupIn(seshId, windowKey)
    if (existing) {
      await tabs.groupTab(windowKey, tabId, { groupKey: existing })
      return
    }
    const look = { name: state.name, colour: state.colour }
    const made = await tabs.groupTab(windowKey, tabId, {
      group: groupSpecOf(look),
    })
    if (made && this.openSeshes.has(seshId)) {
      this.groups.own(made, seshId, look)
      this.emitChanged(true)
    }
  }

  /** `asked` when it is installed, else the browser pages open in (see `effectiveBrowser`); else the one wanted. */
  private browserFor(asked?: BrowserId): { browser: BrowserId; program: string } | { missing: BrowserId } {
    const askedProgram = asked && this.options.findBrowser(asked)
    if (asked && askedProgram) return { browser: asked, program: askedProgram }
    const chosen = this.options.chosenBrowser()
    const browser = effectiveBrowser(chosen, this.installedBrowsers())
    const program = browser && this.options.findBrowser(browser)
    return browser && program ? { browser, program } : { missing: asked ?? chosen }
  }

  /** Starts a browser on `addresses`, as the tabs of a new window, and finds that window where windows can be seen. */
  private async startBrowser(
    { browser, program }: { browser: BrowserId; program: string },
    addresses: string[],
  ): Promise<{ outcome: 'started'; found?: ListedBrowserWindow } | Extract<OpenWebResult, { outcome: 'problem' }>> {
    const { control } = this.options
    const { name } = BROWSERS[browser]
    const before = this.listedHandles()
    try {
      await this.options.start(program, ['--new-window', ...addresses], browser)
    } catch {
      return problem('browser-did-not-open', `${name} could not be started.`)
    }
    if (!control.canControl) return { outcome: 'started' }
    const found = await this.newBrowserWindow(before, addresses[0] ?? '', browser)
    if (!found) return problem('browser-did-not-open', `${name} did not open a window in time. Try again.`)
    return { outcome: 'started', found }
  }

  /** Makes the browser window `found` the web window's own, taking its title. */
  private take(window: Owned, found: BrowserWindowRef & { title: string }): void {
    this.profiles.set(window.browser, this.options.profileNames(window.browser))
    window.ref = { handle: found.handle, pid: found.pid }
    window.title = this.cleanTitle(window, found.title) || window.title
  }

  private cleanTitle(window: Owned, raw: string): string {
    return browserWindowTitle(raw, window.browser, this.profiles.get(window.browser))
  }

  /**
   * Adds a window to its sesh: listed, followed in its browser, tagged, and stepped back with the sesh, or in any case
   * with `back`.
   */
  private own(window: Owned, back = false): void {
    this.windows.set(window.id, window)
    if (window.ref) this.watch(window, window.ref)
    if (this.openSeshes.has(window.seshId)) this.addTag(window)
    if (window.ref && (back || this.isSteppedBack(window.seshId))) this.options.control.stepBack(window.ref)
    this.updateTimers()
  }

  private async restoreNow(saved: SavedWebWindow[]): Promise<void> {
    const { control } = this.options
    for (const entry of saved) {
      if (this.windows.has(entry.id)) continue
      const seshOpen = this.openSeshes.has(entry.seshId)
      const window: Owned = {
        id: entry.id,
        // Windows saved before tabs kept their order go first, in their saved order.
        openedAt: entry.openedAt ?? 0,
        seshId: entry.seshId,
        address: entry.address,
        browser: entry.browser,
        ...(entry.title ? { title: entry.title } : {}),
        ...(entry.extensionWindow ? { extensionWindow: entry.extensionWindow } : {}),
      }
      const listed = this.stillListed(entry)
      if (listed) {
        this.take(window, listed)
      } else if (!seshOpen) {
        continue
      } else if (entry.extensionWindow && this.keptGroupsOf(window, entry.extensionWindow).length > 0) {
        this.awaiting.set(entry.extensionWindow, { window, ...(entry.bounds ? { bounds: entry.bounds } : {}) })
        this.awaitTimer ??= setTimeout(() => this.stopAwaiting(), RESTORE_WAIT_MS)
        continue
      } else if (control.canControl && !(await this.reopen(window, [entry.address], entry.bounds))) {
        continue
      }
      this.own(window)
      // Kept at once, so a quit or crash while later windows open does not open this one twice next time.
      this.emitChanged()
    }
    this.emitChanged()
  }

  /**
   * Opens a saved window again the old way, outside the extension, on its pages as tabs of one new window at its saved
   * place; false when it could not.
   */
  private async reopen(window: Owned, addresses: string[], bounds?: Rect): Promise<boolean> {
    const { control, screens } = this.options
    const found = this.browserFor(window.browser)
    if ('browser' in found) window.browser = found.browser
    const opened = 'browser' in found ? await this.startBrowser(found, addresses) : undefined
    if (opened?.outcome !== 'started' || !opened.found) {
      console.warn(`Web window ${addresses.join(' ')} could not be opened again:`, opened)
      return false
    }
    // Opened again outside the extension, so it is a window of its own, not the group it held.
    delete window.extensionWindow
    this.take(window, opened.found)
    if (bounds && window.ref) {
      control.setPlacement(window.ref, fitOnScreen(bounds, screens.workAreas(), screens.primaryWorkArea()))
    }
    return true
  }

  /** Opens a window the old way on a group's pages, owned by its sesh, where browser windows can be seen. */
  private async openOldWay(window: Owned, addresses: string[], bounds?: Rect): Promise<void> {
    if (this.options.control.canControl && (await this.reopen(window, addresses, bounds))) {
      this.own(window, this.options.doNotDisturb?.(window.seshId))
    }
    this.emitChanged()
  }

  /** Runs `step` in turn with opening pages, one at a time. */
  private inTurn<T>(step: () => Promise<T>): Promise<T> {
    const result = this.queue.then(step)
    this.queue = result.catch(() => undefined)
    return result
  }

  /** The browser windows listed now, to tell a window opened afterwards from those before it. */
  private listedHandles(): Set<bigint> {
    return new Set(this.options.control.list().map(({ handle }) => handle))
  }

  /** Whether `browser` runs, where windows can be seen. */
  private browserRuns(browser: BrowserId): boolean {
    const { control } = this.options
    return control.canControl && control.list().some((listed) => listed.browser === browser)
  }

  /** The kept groups of a saved window's sesh that were in its browser window. */
  private keptGroupsOf(window: Owned, windowKey: string): ReturnType<SeshGroups['keptIn']> {
    const groups = this.groups
    return groups?.keptIn(windowKey).filter(({ key }) => groups.ownerOf(key) === window.seshId) ?? []
  }

  /** Brings back the groups whose browser run is gone, through the extension, one at a time with opens. */
  private bringBackGroups(): void {
    const { groups } = this
    if (!groups) return
    clearTimeout(this.pendingTimer)
    const { ready, waitMs } = groups.takePending(new Set(this.openSeshes.keys()))
    if (waitMs !== undefined) this.pendingTimer = setTimeout(() => this.bringBackGroups(), waitMs)
    // A window whose group the browser brought back itself has nothing left to wait for.
    for (const [windowKey, { window }] of this.awaiting) {
      if (this.keptGroupsOf(window, windowKey).length === 0) this.awaiting.delete(windowKey)
    }
    for (const pending of ready) void this.inTurn(() => this.restoreGroup(pending))
  }

  /**
   * Has the extension bring a group back in a new window and owns that window: the saved window that waited for the
   * group, else a new one. When it cannot, the window opens the old way on the group's pages. A group the browser
   * reopened itself meanwhile, or a sesh closed meanwhile, leaves nothing open.
   */
  private async restoreGroup(pending: PendingGroup): Promise<void> {
    const { tabs, control } = this.options
    const { groups } = this
    if (!tabs || !groups) return
    const { key, seshId, browser } = pending
    const waiting = this.awaiting.get(pending.windowKey)
    const mine = waiting?.window.seshId === seshId ? waiting : undefined
    if (mine) this.awaiting.delete(pending.windowKey)
    const state = this.openSeshes.get(seshId)
    groups.adopt(this.seshLooks())
    const urls = pending.tabs.map(({ address }) => address)
    const [first] = urls
    if (!state || !first || groups.hasGroupIn(seshId, browser)) {
      groups.forget(key)
      return
    }
    const look = { name: state.name, colour: state.colour }
    const window: Owned = mine?.window ?? { id: randomUUID(), seshId, address: first, browser, openedAt: Date.now() }
    const before = this.listedHandles()
    const restored = await tabs.restoreGroup(browser, {
      group: groupSpecOf(look),
      urls,
      ...(pending.seenAt === undefined ? {} : { closedAfter: pending.seenAt - CLOSED_MARGIN_MS }),
    })
    if (!restored) {
      groups.forget(key)
      await this.openOldWay(window, urls, mine?.bounds)
      return
    }
    groups.replace(key, restored.groupKey, seshId, look)
    groups.adopt(this.seshLooks())
    if (!this.openSeshes.has(seshId) || groups.hasGroupIn(seshId, browser, restored.groupKey)) {
      groups.forget(restored.groupKey)
      tabs.takeBack(restored)
      this.emitChanged()
      return
    }
    window.extensionWindow = restored.windowKey
    const found = control.canControl ? await this.newBrowserWindow(before, first, browser) : undefined
    if (found) this.take(window, found)
    this.own(window)
    this.emitChanged()
  }

  /**
   * Called when windows have waited for their groups for a while: starts their browser, where it is not running, so
   * its extension can bring the groups back; after a second wait, opens each the old way on its group's pages. A
   * window whose group is being brought back waits on.
   */
  private stopAwaiting(): void {
    this.awaitTimer = undefined
    for (const [windowKey, waiting] of this.awaiting) {
      const { window, bounds } = waiting
      const kept = this.keptGroupsOf(window, windowKey)
      if (kept.length === 0 || !this.openSeshes.has(window.seshId)) {
        this.awaiting.delete(windowKey)
        continue
      }
      if (kept.some(({ key }) => this.groups?.isRestoring(key))) continue
      if (!waiting.browserStarted && !this.groups?.connected(window.browser)) {
        waiting.browserStarted = true
        this.startIfNotRunning(window.browser)
        continue
      }
      this.awaiting.delete(windowKey)
      for (const { key } of kept) this.groups?.forget(key)
      const urls = kept.flatMap(({ tabs }) => tabs.map(({ address }) => address))
      void this.inTurn(() => this.openOldWay(window, urls, bounds))
    }
    if (this.awaiting.size > 0) this.awaitTimer = setTimeout(() => this.stopAwaiting(), RESTORE_WAIT_MS)
  }

  /** Starts a browser with no page of sesh's, where windows can be seen and it has none open. */
  private startIfNotRunning(browser: BrowserId): void {
    if (!this.options.control.canControl || this.browserRuns(browser)) return
    const found = this.browserFor(browser)
    if ('program' in found) this.options.start(found.program, [], found.browser).catch(() => undefined)
  }

  /**
   * The saved window as it is listed now, when it is still a window of the same browser with the same handle and
   * process, and no other web window has it.
   */
  private stillListed(entry: SavedWebWindow): ListedBrowserWindow | undefined {
    const { control } = this.options
    if (!control.canControl || entry.handle === undefined || entry.pid === undefined) return undefined
    const handle = BigInt(entry.handle)
    if ([...this.windows.values()].some(({ ref }) => ref?.handle === handle)) return undefined
    return control
      .list()
      .find((listed) => listed.handle === handle && listed.pid === entry.pid && listed.browser === entry.browser)
  }

  /**
   * Waits for a window of `browser` that was not there `before`, then a moment more, as a browser can restore its last
   * session along with it, and picks the one opened on `address`.
   */
  private async newBrowserWindow(before: Set<bigint>, address: string, browser: BrowserId) {
    const owned = new Set([...this.windows.values()].flatMap(({ ref }) => (ref ? [ref.handle] : [])))
    const fresh = (): ListedBrowserWindow[] =>
      this.options.control
        .list()
        .filter(({ handle, browser: b }) => b === browser && !before.has(handle) && !owned.has(handle))
    const pollMs = this.options.openPollMs ?? OPEN_POLL_MS
    for (let waited = 0; waited <= OPEN_TIMEOUT_MS; waited += pollMs) {
      await delay(pollMs)
      if (fresh().length === 0) continue
      await delay(pollMs)
      return pickNewWindow(fresh(), address)
    }
    return undefined
  }

  private watch(window: Owned, ref: BrowserWindowRef): void {
    window.unwatch = this.options.control.watch(ref, {
      moved: () => {
        this.placeTag(window)
        this.emit('moved')
      },
      restored: () => this.placeTag(window),
      titleChanged: () => {
        if (this.refreshTitle(window)) this.emitChanged()
      },
      destroyed: () => {
        if (this.windows.get(window.id) === window && !this.options.control.isOpen(ref)) {
          this.remove(window)
          this.emitChanged()
        }
      },
    })
  }

  /** Removes windows closed in their browser and takes new titles. */
  private checkWindows(): void {
    let changed = false
    for (const window of [...this.windows.values()]) {
      if (!window.ref) continue
      if (!this.options.control.isOpen(window.ref)) {
        this.remove(window)
        changed = true
      } else if (this.refreshTitle(window)) {
        changed = true
      }
    }
    if (changed) this.emitChanged()
  }

  /** Whether an open sesh's windows are out of the way because another sesh is shown. */
  private isSteppedBack(seshId: string): boolean {
    const hidden = this.shownSeshId !== undefined && !this.shownIds.has(seshId)
    return hidden && this.openSeshes.has(seshId) && this.options.stepBackOthers()
  }

  private stillOpen(window: Owned): boolean {
    if (!window.ref || this.options.control.isOpen(window.ref)) return true
    this.remove(window)
    this.emitChanged()
    return false
  }

  private refreshTitle(window: Owned): boolean {
    if (!window.ref) return false
    const title = this.cleanTitle(window, this.options.control.title(window.ref)) || undefined
    if (title === undefined || title === window.title) return false
    window.title = title
    return true
  }

  private remove(window: Owned): void {
    window.unwatch?.()
    this.removeTag(window)
    this.windows.delete(window.id)
    this.updateTimers()
  }

  private rememberStacking(seshId: string): void {
    const mine = new Set(this.refsOf(seshId).map(({ handle }) => handle))
    if (mine.size === 0) return
    const order = this.options.control
      .list()
      .map(({ handle }) => handle)
      .filter((handle) => mine.has(handle))
    if (order.length > 0) this.stackOrder.set(seshId, order)
  }

  /** The sesh's windows bottom first, as they stacked when the user left it; windows opened since come last. */
  private inRaiseOrder(seshId: string): BrowserWindowRef[] {
    const order = this.stackOrder.get(seshId) ?? []
    const depth = (handle: bigint): number => order.indexOf(handle)
    return this.refsOf(seshId).sort((a, b) => depth(b.handle) - depth(a.handle))
  }

  private refsOf(seshId: string): BrowserWindowRef[] {
    return [...this.windows.values()].flatMap((window) => (window.ref && window.seshId === seshId ? [window.ref] : []))
  }

  /** A window whose normal place is on no connected screen is moved onto one, so it comes back where it can be seen. */
  private keepOnScreen(ref: BrowserWindowRef): void {
    const { control, screens } = this.options
    const place = control.placement(ref)
    if (!place) return
    const kept = keepOnScreen(place, screens.workAreas(), screens.primaryWorkArea())
    if (kept !== place) control.setPlacement(ref, kept)
  }

  private addTag(window: Owned): void {
    const state = this.openSeshes.get(window.seshId)
    if (!window.ref || window.tag || !state || !this.options.control.canControl) return
    const tag = this.options.createTag(window.id)
    window.tag = { window: tag, scale: 1, faded: false }
    this.placeTag(window)
    tag.show()
    this.options.control.attachTag(tag.handle, window.ref)
    tag.update(state)
  }

  private removeTag(window: Owned): void {
    window.tag?.window.close()
    window.tag = undefined
  }

  private placeTag(window: Owned): void {
    if (!window.ref || !window.tag) return
    const frame = this.options.control.frame(window.ref)
    if (!frame || frame.minimised) return
    const bounds = tagBounds(frame.bounds, frame.dpi, this.screenTop(frame.bounds))
    window.tag.bounds = bounds
    window.tag.scale = frame.dpi / 96
    this.options.control.placeTag(window.tag.window.handle, bounds)
  }

  /** The top of the screen holding the middle of `bounds`, or the top of `bounds` when it is on none. */
  private screenTop(bounds: Rect): number {
    const x = bounds.x + bounds.width / 2
    const y = bounds.y + bounds.height / 2
    const area = this.options.screens
      .workAreas()
      .find((a) => x >= a.x && x < a.x + a.width && y >= a.y && y < a.y + a.height)
    return area?.y ?? bounds.y
  }

  /** Fades out every tag the pointer is near, and back in once it leaves. */
  private checkPointer(): void {
    const point = this.options.pointer()
    for (const window of this.windows.values()) {
      const tag = window.tag
      if (!tag?.bounds) continue
      const near = pointerNearTag(point, tag.bounds, TAG_POINTER_MARGIN * tag.scale)
      if (near === tag.faded) continue
      tag.faded = near
      tag.window.setOpacity(near ? 0 : 1)
    }
  }

  /** Runs the closed-window check while there are browser windows, and the pointer check while a tag is shown. */
  private updateTimers(): void {
    const windows = [...this.windows.values()]
    const anyBrowserWindow = windows.some(({ ref }) => ref)
    if (anyBrowserWindow && !this.checkTimer) {
      this.checkTimer = setInterval(() => this.checkWindows(), this.options.checkEveryMs ?? CHECK_EVERY_MS)
    } else if (!anyBrowserWindow && this.checkTimer) {
      clearInterval(this.checkTimer)
      this.checkTimer = undefined
    }
    const anyTag = windows.some(({ tag }) => tag)
    if (anyTag && !this.pointerTimer) {
      this.pointerTimer = setInterval(() => this.checkPointer(), POINTER_EVERY_MS)
    } else if (!anyTag && this.pointerTimer) {
      clearInterval(this.pointerTimer)
      this.pointerTimer = undefined
    }
  }

  /** Emits every window; with `onlyIfChanged`, only when one changed. */
  private emitChanged(onlyIfChanged = false): void {
    const windows = this.all()
    const serialised = JSON.stringify(windows)
    if (onlyIfChanged && serialised === this.lastEmitted) return
    this.lastEmitted = serialised
    this.emit('changed', windows)
  }

  /** Whether a window shows its sesh's group tabs rather than itself: sesh opened it through the connected extension. */
  private showsGroups(window: Owned): boolean {
    return window.extensionWindow !== undefined && this.groups?.connected(window.browser) === true
  }

  private toWebWindow(window: Owned): WebWindow {
    const { id, seshId, address, browser, title, openedAt, extensionWindow } = window
    const tabs =
      extensionWindow && this.showsGroups(window) ? (this.groups?.tabsIn(extensionWindow, seshId) ?? []) : undefined
    return { id, seshId, address, browser, openedAt, ...(title ? { title } : {}), ...(tabs ? { tabs } : {}) }
  }

  /** Windows sesh did not open for a sesh that hold tabs of its groups, such as a group the user dragged elsewhere. */
  private groupWindows(): WebWindow[] {
    const groups = this.groups
    if (!groups) return []
    const seshIds = new Set([...this.openSeshes.keys(), ...[...this.windows.values()].map(({ seshId }) => seshId)])
    const shown = [...seshIds].flatMap((seshId) => {
      const opened = new Set(
        [...this.windows.values()].flatMap((window) =>
          window.seshId === seshId && window.extensionWindow && this.showsGroups(window)
            ? [window.extensionWindow]
            : [],
        ),
      )
      return groups
        .windowsOf(seshId)
        .filter(({ windowKey }) => !opened.has(windowKey))
        .map(({ windowKey, browser, tabs }): WebWindow => {
          const id = `${seshId}@${windowKey}`
          const openedAt = this.firstSeen.get(id) ?? Date.now()
          this.firstSeen.set(id, openedAt)
          const [first] = tabs
          const title = first?.title
          return { id, seshId, address: first?.address ?? '', browser, openedAt, ...(title ? { title } : {}), tabs }
        })
    })
    // A window gone from the report is forgotten, so a window the browser numbers the same later starts afresh.
    const ids = new Set(shown.map(({ id }) => id))
    for (const id of [...this.firstSeen.keys()]) if (!ids.has(id)) this.firstSeen.delete(id)
    return shown
  }

  /** The open seshes' names and colours, which their groups take. */
  private seshLooks(): Map<string, SeshLook> {
    return new Map([...this.openSeshes].map(([id, { name, colour }]) => [id, { name, colour }]))
  }
}

/** The open seshes as Move to sesh lists them: by name, with the folder's name beside a name two seshes share. */
export function menuSeshesOf(open: readonly OpenSesh[]): MenuSesh[] {
  const named = open.map(({ sesh }) => ({ sesh, name: seshNames(sesh).name }))
  const shared = (name: string): boolean => named.filter((other) => other.name === name).length > 1
  return named.map(({ sesh, name }) => ({
    id: sesh.id,
    name: shared(name) ? `${name} (${folderName(sesh.folder)})` : name,
    color: groupColourOf(sesh.colour ?? 0),
  }))
}

/**
 * Of a browser's new windows, the one opened on `address`: titled after its site, else with the keyboard, else the top
 * one. The others are the user's.
 */
export function pickNewWindow(fresh: ListedBrowserWindow[], address: string): ListedBrowserWindow | undefined {
  const site = siteOf(address)
  const titled = site ? fresh.filter(({ title }) => title.toLowerCase().includes(site)) : []
  const candidates = titled.length > 0 ? titled : fresh
  return candidates.find(({ foreground }) => foreground) ?? candidates[0]
}

/** The address's host without a leading "www.", lower case. */
function siteOf(address: string): string | undefined {
  try {
    return new URL(address).hostname.replace(/^www\./, '').toLowerCase() || undefined
  } catch {
    return undefined
  }
}

function problem(kind: OpenWebProblem['kind'], message: string): Extract<OpenWebResult, { outcome: 'problem' }> {
  return { outcome: 'problem', problem: { kind, message } }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
