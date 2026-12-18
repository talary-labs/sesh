import { hasConversationScreen, type OpenSesh } from '../../shared/sesh'
import { namedTabs, seshIdOfTab } from '../../shared/tabs'
import { sendTo, type EventTarget } from '../ipc/renderer-events'
import type { FloatingWindow, FloatingWindows } from './floating-windows'
import { nativeHandle, raiseWindow, type NativeWindow, type RaisableWindow } from './raise-window'

/** The part of sesh's main window this service uses. */
export interface MainWindow extends RaisableWindow, NativeWindow {
  readonly webContents: EventTarget
  isDestroyed(): boolean
  isFocused(): boolean
}

/** The part of the floating splits this service uses. */
export interface SplitWindows {
  /** The floating split a sesh is in, with its window, or undefined when its split is docked or it has none. */
  ofSesh(seshId: string): { splitId: string; window: FloatingWindow } | undefined
  windows(): { splitId: string; window: FloatingWindow }[]
  /** The sesh whose pane has the keyboard in a split's window. */
  shownOf(splitId: string): string | undefined
  setShown(splitId: string, seshId: string): void
  keepOnScreens(): void
}

export interface SeshWindowsOptions {
  main: MainWindow
  floating: FloatingWindows
  /** The splits that float in windows of their own. */
  floatingSplits?: SplitWindows
  /** An open sesh with its tabs, or undefined when it is not open. */
  openSesh(seshId: string): OpenSesh | undefined
  /** Shows one of an open sesh's tabs. */
  showTab(tabId: string): void
  /** Calls `listener` when a screen is removed or its size or position changes. */
  onScreensChanged(listener: () => void): void
  /** The seshes' web windows, brought forward just below the window showing the sesh's shown tab. */
  web: { switchTo(seshId: string, below?: bigint, shownWith?: readonly string[]): void }
  /** The seshes in view when a sesh is shown: its split's unless one pane is maximised, or the sesh alone. */
  shownWith?(seshId: string): string[]
  /** Every sesh of a sesh's split, in view or not, or the sesh alone. */
  panesWith?(seshId: string): string[]
  /** Called with each sesh brought into view; `front` is true for the one asked for. */
  onShown?(seshId: string, front: boolean): void
  /** Called with the sesh the main window is to show, or that floats alone in its own window. */
  onMainShown?(seshId: string): void
  /** Called with a sesh that came into view beside the shown one. */
  onLookedAt?(seshId: string): void
}

/**
 * Every window that shows a sesh: the main window, the floating tabs and the floating splits. The one place that
 * brings a sesh and its windows forward, with its web windows, whatever asks for it.
 */
export class SeshWindows {
  /** The sesh the main window shows, once one was brought forward. */
  private shownSeshId?: string
  /** The sesh brought forward last, whose web windows are in front. */
  private frontSeshId?: string

  constructor(private readonly options: SeshWindowsOptions) {
    options.floating.on('docked', (tabId) => {
      options.showTab(tabId)
      this.bringForward(seshIdOfTab(tabId), { takeKeyboard: true })
    })
    // A screen unplugged, or one whose size or position changed, can leave floating windows off every screen.
    options.onScreensChanged(() => {
      options.floating.keepOnScreens()
      options.floatingSplits?.keepOnScreens()
    })
  }

  /**
   * A sesh is about to leave its split: when its pane has the keyboard in the window that shows the split, the
   * keyboard moves to a pane that stays, so the window keeps showing what is left of the split.
   */
  leavingSplit(seshId: string): void {
    const floating = this.options.floatingSplits?.ofSesh(seshId)
    const shown = floating ? this.options.floatingSplits?.shownOf(floating.splitId) : this.shownSeshId
    if (shown !== seshId) return
    const panes = this.options.panesWith?.(seshId) ?? [seshId]
    const left = panes.filter((id) => id !== seshId)
    // A floating split left with one sesh ends and its window closes, so there is no pane to move to.
    if (floating && left.length < 2) return
    const next = left[Math.min(panes.indexOf(seshId), left.length - 1)]
    if (next !== undefined) this.bringForward(next, { takeKeyboard: true })
  }

  /** Whether a request came from sesh's main window. */
  isMain(sender: EventTarget): boolean {
    const { main } = this.options
    return !main.isDestroyed() && main.webContents === sender
  }

  /**
   * Whether the window a request came from may change a split: a floating split's window its own split only, and the
   * main window every docked split, or no split yet. With `fromActive` the main window may change a floating split
   * too, for what the Active section offers on any split.
   */
  mayChangeSplit(sender: EventTarget, splitId: string | undefined, { fromActive = false } = {}): boolean {
    const floating = this.options.floatingSplits?.windows() ?? []
    const own = floating.find(({ window }) => window.webContents === sender)
    if (own) return own.splitId === splitId
    if (!this.isMain(sender)) return false
    return fromActive || !floating.some((split) => split.splitId === splitId)
  }

  floatingTabIds(): string[] {
    return this.options.floating.tabIds()
  }

  /**
   * Brings forward the window showing the sesh's shown tab (the tab's floating window, its split's floating window,
   * or the main window, told to show the sesh), then the sesh's web windows just below it. With `takeKeyboard` that
   * window becomes active with the keyboard in the tab's terminal; without, the window the user types in keeps it.
   * Without `raise` no window moves in front of another: only what is shown, and the web windows, follow.
   */
  bringForward(seshId: string, { takeKeyboard, raise = true }: { takeKeyboard: boolean; raise?: boolean }): void {
    const { main, floating, floatingSplits, web } = this.options
    const tabId = this.options.openSesh(seshId)?.shownTabId ?? seshId
    const tabWindow = floating.windowOf(tabId)
    const split = floatingSplits?.ofSesh(seshId)
    const window = tabWindow ?? split?.window ?? (main.isDestroyed() ? undefined : main)
    if (!window) return
    // The split's window gives the pane the keyboard even while the pane's tab floats on its own.
    if (split) floatingSplits?.setShown(split.splitId, seshId)
    else {
      if (!tabWindow) this.shownSeshId = seshId
      this.options.onMainShown?.(seshId)
    }
    const inView = tabWindow ? [seshId] : this.inView(seshId)
    for (const id of inView) this.options.onShown?.(id, id === seshId)
    this.frontSeshId = seshId
    if (raise) raiseWindow(window, takeKeyboard)
    // Placed below the terminal's window straight away, so a web window never shows in front of it first.
    web.switchTo(seshId, nativeHandle(window), this.othersInView(seshId))
    const showsSesh = split?.window ?? (main.isDestroyed() || tabWindow ? undefined : main)
    if (showsSesh) sendTo(showsSesh.webContents, 'seshes:show-requested', seshId)
    if (takeKeyboard) sendTo(window.webContents, 'terminal:focus', tabId)
  }

  /**
   * A window says it now shows a sesh, having moved to it by itself: its web windows follow, and no window is raised,
   * so a window that just opened in front, such as a split that floated, stays in front.
   * Ignored from a window that is not the one to show that sesh, which can lag behind a split that just floated.
   */
  shownBy(sender: EventTarget, seshId: string): void {
    const { main, floatingSplits } = this.options
    const shows = floatingSplits?.ofSesh(seshId)?.window ?? (main.isDestroyed() ? undefined : main)
    if (shows?.webContents === sender) this.bringForward(seshId, { takeKeyboard: false, raise: false })
  }

  /**
   * What the windows show changed, such as a split that gained a sesh, floated or docked: the seshes now in view of a
   * window with the keyboard are looked at, and the web windows follow what is in view.
   */
  viewsChanged(): void {
    const { main, web } = this.options
    for (const seshId of this.lookedAtNow()) this.options.onLookedAt?.(seshId)
    const kept =
      this.frontSeshId !== undefined && this.options.openSesh(this.frontSeshId) ? this.frontSeshId : undefined
    const front = kept ?? this.mainShown()
    if (front === undefined) return
    const window = this.windowOf(front) ?? (main.isDestroyed() ? undefined : main)
    if (window) web.switchTo(front, nativeHandle(window), this.othersInView(front))
  }

  /**
   * Whether the user is looking at an open sesh: a window with the keyboard shows it, be it the main window, the
   * floating window of one of its tabs, or the floating window of its split.
   */
  isLookingAt(seshId: string): boolean {
    const { floating } = this.options
    if (this.lookedAtNow().includes(seshId)) return true
    return floating.tabIds().some((tabId) => seshIdOfTab(tabId) === seshId && floating.windowOf(tabId)?.isFocused())
  }

  /** The seshes in view of the main window or a split's window, whichever has the keyboard. */
  private lookedAtNow(): string[] {
    const shown = this.mainShown()
    if (shown !== undefined && this.mainHasKeyboard()) return this.inView(shown)
    for (const { splitId, window } of this.options.floatingSplits?.windows() ?? []) {
      const pane = this.options.floatingSplits?.shownOf(splitId)
      if (pane !== undefined && window.isFocused() && !window.isMinimized()) return this.inView(pane)
    }
    return []
  }

  /** The sesh the main window shows, unless it has closed or its split floats now. */
  private mainShown(): string | undefined {
    const shown = this.shownSeshId
    if (shown === undefined || !this.options.openSesh(shown)) return undefined
    return this.options.floatingSplits?.ofSesh(shown) ? undefined : shown
  }

  /** The other seshes whose web windows stay in view with a sesh's: those shown with it, and every floating split's. */
  private othersInView(seshId: string): string[] {
    const { floatingSplits } = this.options
    const panes = (floatingSplits?.windows() ?? []).flatMap(({ splitId }) => floatingSplits?.shownOf(splitId) ?? [])
    const inView = new Set([seshId, ...panes].flatMap((id) => this.inView(id)))
    inView.delete(seshId)
    return [...inView]
  }

  /** The floating window that shows a sesh: its shown tab's, or its split's. */
  private windowOf(seshId: string): FloatingWindow | undefined {
    const tabId = this.options.openSesh(seshId)?.shownTabId ?? seshId
    return this.options.floating.windowOf(tabId) ?? this.options.floatingSplits?.ofSesh(seshId)?.window
  }

  private mainHasKeyboard(): boolean {
    const { main } = this.options
    return !main.isDestroyed() && main.isFocused() && !main.isMinimized()
  }

  private inView(seshId: string): string[] {
    return this.options.shownWith?.(seshId) ?? [seshId]
  }

  /** Floats a tab of an open sesh in a window of its own, or docks it back when it floats. */
  toggleFloating(tabId: string): void {
    const { floating } = this.options
    if (floating.isFloating(tabId)) {
      floating.dock(tabId)
      return
    }
    const open = this.options.openSesh(seshIdOfTab(tabId))
    if (!open) return
    const tab = namedTabs(open).find(({ id }) => id === tabId)
    if (tab) floating.float(open.sesh, tab)
    else if (tabId === open.sesh.id && hasConversationScreen(open.status)) floating.float(open.sesh)
  }

  dock(tabId: string): void {
    this.options.floating.dock(tabId)
  }
}
