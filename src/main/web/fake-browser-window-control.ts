import { existsSync, readFileSync } from 'node:fs'
import type { BrowserId } from '../../shared/browsers'
import { browserWindowTitle } from '../../shared/web'
import { writeJsonFileAtomic } from '../persistence/json-file'
import type { Rect } from '../windows/placement'
import type {
  BrowserWindowControl,
  ClosePageOutcome,
  BrowserWindowEvents,
  BrowserWindowRef,
  ListedBrowserWindow,
  WindowFrame,
} from './browser-window-control'
import { choosePageTab } from './page-tab'

/** A browser window kept in memory. */
interface FakeBrowserWindow {
  handle: bigint
  pid: number
  browser: BrowserId
  /** Its title as the browser writes it, from its tabs and `ending`. */
  title: string
  /** The names of its tabs: its own page's first and selected, then the tabs the user added. */
  tabs: string[]
  /** What the browser writes after the selected tab's name in the title, such as " - Microsoft Edge". */
  ending: string
  bounds: Rect
  minimised: boolean
  open: boolean
}

/** A call that changes a window, as the fake records it. */
export type FakeBrowserCall = [
  kind: 'stepBack' | 'raise' | 'activate' | 'setPlacement' | 'close' | 'closeTab',
  handle: bigint,
]

/**
 * Browser windows in memory, for unit tests and the end-to-end tests. Records every call that changes a window, and
 * lets a test open, close and retitle windows as the user would in the browser. With a `file`, its windows are kept
 * there, so they outlive sesh as real browsers' windows do.
 */
export class FakeBrowserWindowControl implements BrowserWindowControl {
  readonly calls: FakeBrowserCall[] = []
  /** Every window, top of the stacking order first. */
  private windows: FakeBrowserWindow[] = []
  private readonly watchers = new Map<bigint, BrowserWindowEvents>()
  private readonly tags = new Map<bigint, { owner: bigint; bounds?: Rect }>()
  private foregroundHandle?: bigint
  private nextHandle = 100n

  constructor(
    readonly canControl = true,
    private readonly file?: string,
  ) {
    if (file && existsSync(file)) this.load(file)
  }

  /** Opens a browser window, on top and with the keyboard, as a browser does for a new window. */
  openWindow(
    title: string,
    bounds: Rect = { x: 100, y: 100, width: 1000, height: 700 },
    pid = 1,
    browser: BrowserId = 'edge',
  ): BrowserWindowRef {
    const window: FakeBrowserWindow = {
      handle: this.nextHandle++,
      pid,
      browser,
      ...pageAndEnding(title, browser),
      bounds,
      minimised: false,
      open: true,
    }
    this.windows.unshift(window)
    this.foregroundHandle = window.handle
    this.persist()
    return { handle: window.handle, pid }
  }

  /** The user closes a window in its browser. */
  closeWindow(handle: bigint): void {
    const window = this.find(handle)
    if (!window) return
    window.open = false
    this.windows = this.windows.filter((w) => w !== window)
    this.persist()
    this.watchers.get(handle)?.destroyed()
  }

  /** The user quits the browsers: every window closes, without anyone being told. */
  quit(): void {
    for (const window of this.windows) window.open = false
    this.windows = []
    this.persist()
  }

  /** The user adds a tab named `name` to a window, leaving its own page's tab selected. */
  addTab(handle: bigint, name: string): void {
    const window = this.find(handle)
    if (!window) return
    window.tabs.push(name)
    this.entitle(window)
  }

  /** The names of a window's tabs, or none once it is closed. */
  tabsOf(handle: bigint): string[] {
    return [...(this.find(handle)?.tabs ?? [])]
  }

  /** The page in a window changes its title, and with it the name of its tab. */
  retitle(handle: bigint, title: string): void {
    const window = this.find(handle)
    if (!window) return
    const { tabs, ending } = pageAndEnding(title, window.browser)
    window.tabs[0] = tabs[0] ?? ''
    window.ending = ending
    this.entitle(window)
  }

  /** Moves a window, as the user dragging it. */
  move(handle: bigint, bounds: Rect): void {
    const window = this.find(handle)
    if (!window) return
    window.bounds = bounds
    this.persist()
    this.watchers.get(handle)?.moved()
  }

  minimise(handle: bigint): void {
    const window = this.find(handle)
    if (window) window.minimised = true
    this.persist()
  }

  isMinimised(handle: bigint): boolean {
    return this.find(handle)?.minimised ?? false
  }

  /** Handles top of the stacking order first. */
  stacking(): bigint[] {
    return this.windows.map(({ handle }) => handle)
  }

  /** The window a tag is attached to, and where it was placed last. */
  tag(tag: bigint): { owner: bigint; bounds?: Rect } | undefined {
    return this.tags.get(tag)
  }

  isWatched(handle: bigint): boolean {
    return this.watchers.has(handle)
  }

  list(): ListedBrowserWindow[] {
    return this.canControl
      ? this.windows.map(({ handle, pid, browser, title }) => ({
          handle,
          pid,
          browser,
          title,
          foreground: handle === this.foregroundHandle,
        }))
      : []
  }

  isOpen({ handle, pid }: BrowserWindowRef): boolean {
    return this.find(handle)?.pid === pid
  }

  title({ handle }: BrowserWindowRef): string {
    return this.find(handle)?.title ?? ''
  }

  stepBack({ handle }: BrowserWindowRef): void {
    this.calls.push(['stepBack', handle])
    const window = this.find(handle)
    if (window) window.minimised = true
    if (this.foregroundHandle === handle) this.foregroundHandle = undefined
    this.persist()
  }

  // Holds only browser windows, so a window raised below sesh's is on top of them all.
  raise({ handle }: BrowserWindowRef): void {
    this.calls.push(['raise', handle])
    this.toTop(handle)
  }

  closePage({ handle }: BrowserWindowRef, title: string): Promise<ClosePageOutcome> {
    const window = this.find(handle)
    const choice = window && choosePageTab(window.tabs, title)
    if (!window || choice === undefined) return Promise.resolve('left-open')
    if (choice === 'window') {
      this.calls.push(['close', handle])
      this.closeWindow(handle)
      return Promise.resolve('window-closed')
    }
    this.calls.push(['closeTab', handle])
    window.tabs.splice(choice, 1)
    this.entitle(window)
    return Promise.resolve('tab-closed')
  }

  activate({ handle }: BrowserWindowRef): void {
    this.calls.push(['activate', handle])
    this.toTop(handle)
    this.foregroundHandle = handle
  }

  placement({ handle }: BrowserWindowRef): Rect | undefined {
    return this.find(handle)?.bounds
  }

  setPlacement({ handle }: BrowserWindowRef, bounds: Rect): void {
    this.calls.push(['setPlacement', handle])
    const window = this.find(handle)
    if (window) window.bounds = bounds
    this.persist()
  }

  frame({ handle }: BrowserWindowRef): WindowFrame | undefined {
    const window = this.find(handle)
    return window && { bounds: window.bounds, dpi: 96, minimised: window.minimised }
  }

  watch({ handle }: BrowserWindowRef, events: BrowserWindowEvents): () => void {
    this.watchers.set(handle, events)
    return () => {
      if (this.watchers.get(handle) === events) this.watchers.delete(handle)
    }
  }

  attachTag(tag: bigint, { handle }: BrowserWindowRef): void {
    this.tags.set(tag, { ...this.tags.get(tag), owner: handle })
  }

  placeTag(tag: bigint, bounds: Rect): void {
    const owner = this.tags.get(tag)?.owner ?? 0n
    this.tags.set(tag, { owner, bounds })
  }

  stop(): void {
    this.watchers.clear()
  }

  /** Titles a window after its selected tab, as Edge does: with how many more pages it holds, when it holds more. */
  private entitle(window: FakeBrowserWindow): void {
    const [selected = '', ...others] = window.tabs
    const more = window.browser === 'edge' && others.length > 0
    const count = others.length === 1 ? '1 more page' : `${others.length} more pages`
    window.title = `${selected}${more ? ` and ${count}` : ''}${window.ending}`
    this.persist()
    this.watchers.get(window.handle)?.titleChanged()
  }

  private find(handle: bigint): FakeBrowserWindow | undefined {
    return this.windows.find((window) => window.handle === handle && window.open)
  }

  private toTop(handle: bigint): void {
    const window = this.find(handle)
    if (!window) return
    window.minimised = false
    this.windows = [window, ...this.windows.filter((w) => w !== window)]
    this.persist()
  }

  private persist(): void {
    if (!this.file) return
    const windows = this.windows.map((window) => ({ ...window, handle: window.handle.toString() }))
    // Atomic, as the end-to-end tests read the file while sesh runs.
    writeJsonFileAtomic(this.file, { nextHandle: this.nextHandle.toString(), windows })
  }

  private load(file: string): void {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as {
      nextHandle: string
      windows: (Omit<FakeBrowserWindow, 'handle' | 'browser' | 'tabs' | 'ending'> & {
        handle: string
        browser?: BrowserId
        tabs?: string[]
        ending?: string
      })[]
    }
    this.nextHandle = BigInt(saved.nextHandle)
    this.windows = saved.windows.map((window) => ({
      ...window,
      handle: BigInt(window.handle),
      browser: window.browser ?? 'edge',
      ...(window.tabs && window.ending !== undefined
        ? { tabs: window.tabs, ending: window.ending }
        : pageAndEnding(window.title, window.browser ?? 'edge')),
    }))
  }
}

/** A window's one tab and the ending its browser writes after the tab's name, from a title as the browser writes it. */
function pageAndEnding(title: string, browser: BrowserId): Pick<FakeBrowserWindow, 'title' | 'tabs' | 'ending'> {
  const page = browserWindowTitle(title, browser)
  const at = title.indexOf(page)
  return { title, tabs: [page], ending: at >= 0 ? title.slice(at + page.length) : '' }
}
