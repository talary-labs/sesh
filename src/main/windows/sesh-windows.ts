import { hasConversationScreen, type OpenSesh } from '../../shared/sesh'
import { namedTabs, seshIdOfTab } from '../../shared/tabs'
import { sendTo, type EventTarget } from '../ipc/renderer-events'
import type { FloatingWindows } from './floating-windows'
import { nativeHandle, raiseWindow, type NativeWindow, type RaisableWindow } from './raise-window'

/** The part of sesh's main window this service uses. */
export interface MainWindow extends RaisableWindow, NativeWindow {
  readonly webContents: EventTarget
  isDestroyed(): boolean
  isFocused(): boolean
}

export interface SeshWindowsOptions {
  main: MainWindow
  floating: FloatingWindows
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
  /** Called with a sesh that came into view beside the shown one. */
  onLookedAt?(seshId: string): void
}

/**
 * Every window that shows a sesh: the main window and the floating windows. The one place that brings a sesh and its
 * windows forward, with its web windows, whatever asks for it.
 */
export class SeshWindows {
  /** The sesh the main window shows, once one was brought forward. */
  private shownSeshId?: string

  constructor(private readonly options: SeshWindowsOptions) {
    options.floating.on('docked', (tabId) => {
      options.showTab(tabId)
      this.bringForward(seshIdOfTab(tabId), { takeKeyboard: true })
    })
    // A screen unplugged, or one whose size or position changed, can leave floating windows off every screen.
    options.onScreensChanged(() => options.floating.keepOnScreens())
  }

  /**
   * A sesh is about to leave its split: when the main window shows it, the window moves to a pane that stays, with the
   * keyboard, so it keeps showing what is left of the split.
   */
  leavingSplit(seshId: string): void {
    if (this.shownSeshId !== seshId) return
    const panes = this.options.panesWith?.(seshId) ?? [seshId]
    const left = panes.filter((id) => id !== seshId)
    const next = left[Math.min(panes.indexOf(seshId), left.length - 1)]
    if (next !== undefined) this.bringForward(next, { takeKeyboard: true })
  }

  /** Whether a request came from sesh's main window, the one window that may change the splits. */
  isMain(sender: EventTarget): boolean {
    const { main } = this.options
    return !main.isDestroyed() && main.webContents === sender
  }

  floatingTabIds(): string[] {
    return this.options.floating.tabIds()
  }

  /**
   * Brings forward the window showing the sesh's shown tab (its floating window, or the main window, told to show the
   * sesh), then the sesh's web windows just below it. With `takeKeyboard` that window becomes active with the keyboard
   * in the tab's terminal; without, the window the user types in keeps it.
   */
  bringForward(seshId: string, { takeKeyboard }: { takeKeyboard: boolean }): void {
    const { main, floating, web } = this.options
    const tabId = this.options.openSesh(seshId)?.shownTabId ?? seshId
    const floatingWindow = floating.windowOf(tabId)
    const window = floatingWindow ?? (main.isDestroyed() ? undefined : main)
    if (!window) return
    if (!floatingWindow) this.shownSeshId = seshId
    const inView = floatingWindow ? [seshId] : this.inView(seshId)
    for (const id of inView) this.options.onShown?.(id, id === seshId)
    raiseWindow(window, takeKeyboard)
    // Placed below the terminal's window straight away, so a web window never shows in front of it first.
    web.switchTo(
      seshId,
      nativeHandle(window),
      inView.filter((id) => id !== seshId),
    )
    if (!floatingWindow) sendTo(main.webContents, 'seshes:show-requested', seshId)
    if (takeKeyboard) sendTo(window.webContents, 'terminal:focus', tabId)
  }

  /**
   * The split of the sesh the main window shows changed: the seshes now in view are looked at, and the web windows
   * follow what is in view.
   */
  shownSplitChanged(): void {
    const { main, web } = this.options
    const seshId = this.shownSeshId
    if (seshId === undefined || main.isDestroyed() || !this.options.openSesh(seshId)) return
    const inView = this.inView(seshId)
    if (this.mainHasKeyboard()) for (const id of inView) this.options.onLookedAt?.(id)
    web.switchTo(
      seshId,
      nativeHandle(main),
      inView.filter((id) => id !== seshId),
    )
  }

  /**
   * Whether the user is looking at an open sesh: the main window has the keyboard and shows it, alone or in a split,
   * or one of its floating windows has the keyboard.
   */
  isLookingAt(seshId: string): boolean {
    const { floating } = this.options
    const shown = this.shownSeshId
    if (shown !== undefined && this.mainHasKeyboard() && this.inView(shown).includes(seshId)) return true
    return floating.tabIds().some((tabId) => seshIdOfTab(tabId) === seshId && floating.windowOf(tabId)?.isFocused())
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
