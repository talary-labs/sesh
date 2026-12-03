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
  web: { switchTo(seshId: string, below?: bigint): void }
  /** Called with the sesh brought forward, which the main window shows. */
  onShown?(seshId: string): void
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
    this.options.onShown?.(seshId)
    raiseWindow(window, takeKeyboard)
    // Placed below the terminal's window straight away, so a web window never shows in front of it first.
    web.switchTo(seshId, nativeHandle(window))
    if (!floatingWindow) sendTo(main.webContents, 'seshes:show-requested', seshId)
    if (takeKeyboard) sendTo(window.webContents, 'terminal:focus', tabId)
  }

  /**
   * Whether the user is looking at an open sesh: the main window has the keyboard and shows it, or one of its floating
   * windows has the keyboard.
   */
  isLookingAt(seshId: string): boolean {
    const { main, floating } = this.options
    if (!main.isDestroyed() && main.isFocused() && !main.isMinimized() && this.shownSeshId === seshId) return true
    return floating.tabIds().some((tabId) => seshIdOfTab(tabId) === seshId && floating.windowOf(tabId)?.isFocused())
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
