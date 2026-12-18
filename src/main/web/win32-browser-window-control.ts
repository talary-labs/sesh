import type { BrowserId } from '../../shared/browsers'
import type { Rect } from '../windows/placement'
import type {
  BrowserWindowControl,
  BrowserWindowEvents,
  BrowserWindowRef,
  ClosePageOutcome,
  ListedBrowserWindow,
} from './browser-window-control'
import { choosePageTab } from './page-tab'
import {
  EVENT_OBJECT_DESTROY,
  EVENT_OBJECT_LOCATIONCHANGE,
  EVENT_OBJECT_NAMECHANGE,
  EVENT_SYSTEM_MINIMIZEEND,
  HWND_TOP,
  OBJID_WINDOW,
  SWP_NOACTIVATE,
  SWP_NOMOVE,
  SWP_NOSIZE,
  SWP_NOZORDER,
  SW_MINIMIZE,
  SW_RESTORE,
  SW_SHOWMINNOACTIVE,
  SW_SHOWNOACTIVATE,
  WM_CLOSE,
  win32,
  type Hwnd,
  type PixelRect,
  type Win32,
} from './win32'
import { browserOfProgram } from './find-browser'
import { uiAutomationTabStrip, type TabStrip } from './win32-tab-strip'

/** The class of every Chromium browser's top-level windows, and of other Chromium-based apps' too. */
const BROWSER_WINDOW_CLASS = 'Chrome_WidgetWin_1'

/** The hooks on one browser process, and the watched windows of that process. */
interface ProcessHooks {
  hooks: Hwnd[]
  windows: Map<Hwnd, BrowserWindowEvents>
}

/** Browser windows on Windows, through the system's own window functions. */
export class Win32BrowserWindowControl implements BrowserWindowControl {
  readonly canControl = true
  private readonly processes = new Map<number, ProcessHooks>()

  constructor(
    private readonly api: () => Win32 = win32,
    private readonly tabStrip: TabStrip = uiAutomationTabStrip,
  ) {}

  list(): ListedBrowserWindow[] {
    const w = this.api()
    const foreground = w.foregroundWindow()
    const found: ListedBrowserWindow[] = []
    // Per listing only, because Windows reuses the ids of processes that have ended.
    const browsers = new Map<number, BrowserId | undefined>()
    const browserOf = (pid: number): BrowserId | undefined => {
      if (!browsers.has(pid)) browsers.set(pid, browserOfProgram(w.processImage(pid)))
      return browsers.get(pid)
    }
    for (const handle of w.topLevelWindows()) {
      if (!w.isVisible(handle) || w.className(handle) !== BROWSER_WINDOW_CLASS) continue
      const pid = w.processId(handle)
      const browser = browserOf(pid)
      if (!browser) continue
      const title = w.windowText(handle)
      if (title) found.push({ handle, pid, browser, title, foreground: handle === foreground })
    }
    return found
  }

  isOpen({ handle, pid }: BrowserWindowRef): boolean {
    const w = this.api()
    return w.isWindow(handle) && w.isVisible(handle) && w.processId(handle) === pid
  }

  title({ handle }: BrowserWindowRef): string {
    return this.api().windowText(handle)
  }

  stepBack({ handle }: BrowserWindowRef): void {
    const w = this.api()
    // Minimising the window with the keyboard the plain way hands the keyboard to the window below it.
    w.showWindow(handle, w.foregroundWindow() === handle ? SW_MINIMIZE : SW_SHOWMINNOACTIVE)
  }

  raise({ handle }: BrowserWindowRef, below?: bigint): void {
    const w = this.api()
    if (w.isIconic(handle)) w.showWindow(handle, SW_SHOWNOACTIVATE)
    w.setWindowPos(handle, below ?? HWND_TOP, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
  }

  async closePage(window: BrowserWindowRef, title: string): Promise<ClosePageOutcome> {
    const read = await this.tabStrip(window, (names) => {
      const choice = choosePageTab(names, title)
      // UI Automation does not tell which process a browser window is of, so the handle is checked here, last thing.
      return typeof choice === 'number' && this.isOpen(window) ? choice : undefined
    })
    if (!read) return 'left-open'
    if (read.closed) return 'tab-closed'
    // The window may have closed, and its handle been reused, while the tabs were read.
    if (choosePageTab(read.names, title) !== 'window' || !this.isOpen(window)) return 'left-open'
    this.api().postMessage(window.handle, WM_CLOSE, 0n, 0n)
    return 'window-closed'
  }

  activate({ handle, pid }: BrowserWindowRef): void {
    const w = this.api()
    // Windows lets the foreground app hand the foreground on; sesh is the foreground app right after the user's click.
    w.allowSetForegroundWindow(pid)
    if (w.isIconic(handle)) w.showWindow(handle, SW_RESTORE)
    w.setForegroundWindow(handle)
  }

  placement({ handle }: BrowserWindowRef): Rect | undefined {
    const placement = this.api().getPlacement(handle)
    return placement && toRect(placement.normal)
  }

  setPlacement({ handle }: BrowserWindowRef, bounds: Rect): void {
    const w = this.api()
    const placement = w.getPlacement(handle)
    if (!placement) return
    // Showing it the way it is shown now, so moving a minimised window's normal place does not restore it.
    const showCmd = w.isIconic(handle) ? SW_SHOWMINNOACTIVE : SW_SHOWNOACTIVATE
    w.setPlacement(handle, { ...placement, showCmd, normal: toPixelRect(bounds) })
  }

  frame({ handle }: BrowserWindowRef) {
    const w = this.api()
    const rect = w.windowRect(handle)
    if (!rect) return undefined
    return { bounds: toRect(rect), dpi: w.dpiForWindow(handle) || 96, minimised: w.isIconic(handle) }
  }

  watch({ handle, pid }: BrowserWindowRef, events: BrowserWindowEvents): () => void {
    const process = this.processes.get(pid) ?? this.hookProcess(pid)
    process.windows.set(handle, events)
    return () => {
      if (process.windows.get(handle) !== events) return
      process.windows.delete(handle)
      if (process.windows.size === 0) this.unhookProcess(pid, process)
    }
  }

  attachTag(tag: bigint, { handle }: BrowserWindowRef): void {
    const w = this.api()
    w.setOwner(tag, handle)
    // Owning keeps the tag above its browser window from now on, but showing it put it above every window.
    const above = w.windowAbove(handle)
    if (above !== tag) w.setWindowPos(tag, above, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
  }

  placeTag(tag: bigint, { x, y, width, height }: Rect): void {
    this.api().setWindowPos(tag, HWND_TOP, x, y, width, height, SWP_NOACTIVATE | SWP_NOZORDER)
  }

  stop(): void {
    for (const [pid, process] of this.processes) this.unhookProcess(pid, process)
  }

  private hookProcess(pid: number): ProcessHooks {
    const w = this.api()
    const process: ProcessHooks = { hooks: [], windows: new Map() }
    const listener = (event: number, hwnd: Hwnd, idObject: number, idChild: number): void => {
      if (idObject !== OBJID_WINDOW || idChild !== 0) return
      const events = process.windows.get(hwnd)
      if (events) dispatch(event, events)
    }
    // Narrow ranges, so the hooks do not also receive every show, focus, selection and state event in between.
    for (const [min, max] of [
      [EVENT_SYSTEM_MINIMIZEEND, EVENT_SYSTEM_MINIMIZEEND],
      [EVENT_OBJECT_DESTROY, EVENT_OBJECT_DESTROY],
      [EVENT_OBJECT_LOCATIONCHANGE, EVENT_OBJECT_NAMECHANGE],
    ] as const) {
      const hook = w.setWinEventHook(min, max, pid, listener)
      if (hook) process.hooks.push(hook)
    }
    this.processes.set(pid, process)
    return process
  }

  private unhookProcess(pid: number, process: ProcessHooks): void {
    for (const hook of process.hooks) this.api().unhookWinEvent(hook)
    this.processes.delete(pid)
  }
}

function dispatch(event: number, events: BrowserWindowEvents): void {
  switch (event) {
    case EVENT_OBJECT_LOCATIONCHANGE:
      events.moved()
      break
    case EVENT_OBJECT_NAMECHANGE:
      events.titleChanged()
      break
    case EVENT_SYSTEM_MINIMIZEEND:
      events.restored()
      break
    case EVENT_OBJECT_DESTROY:
      events.destroyed()
      break
  }
}

function toRect({ left, top, right, bottom }: PixelRect): Rect {
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function toPixelRect({ x, y, width, height }: Rect): PixelRect {
  return { left: x, top: y, right: x + width, bottom: y + height }
}
