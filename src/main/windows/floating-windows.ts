import { EventEmitter } from 'node:events'
import { hasConversationScreen, type OpenSesh, type Sesh } from '../../shared/sesh'
import type { EventTarget } from '../ipc/renderer-events'
import { namedTabs, seshIdOfTab, tabWindowTitle, type NamedTab } from '../../shared/tabs'
import { firstFloatBounds, fitOnScreen, keepOnScreen, placeExactly, type Rect } from './placement'
import type { NativeWindow, RaisableWindow } from './raise-window'

/** Events of a floating window the registry follows. */
type FloatingWindowEvent = 'close' | 'closed' | 'move' | 'resize' | 'maximize' | 'unmaximize'

/** The part of a floating window the registry uses. */
export interface FloatingWindow extends RaisableWindow, NativeWindow {
  readonly webContents: EventTarget
  getNormalBounds(): Rect
  setBounds(bounds: Rect): void
  setTitle(title: string): void
  isMaximized(): boolean
  isFocused(): boolean
  maximize(): void
  close(): void
  on(event: FloatingWindowEvent, listener: () => void): unknown
}

/** The screens connected now, by their work areas (the screen without task bars and docks). */
export interface Screens {
  workAreas(): Rect[]
  primaryWorkArea(): Rect
  /** The work area of the screen that holds most of `bounds`. */
  workAreaMatching(bounds: Rect): Rect
}

export interface FloatingWindowsOptions {
  /** Opens a floating window showing the tab, with the keyboard. */
  createWindow(tabId: string, bounds: Rect, title: string): FloatingWindow
  screens: Screens
  /** The main window's bounds when not minimised or maximised. */
  mainWindowBounds(): Rect
  /** While sesh quits, closing windows is not docking them. */
  isQuitting(): boolean
  /** Where a window with no last place opens, given the main window's bounds, its screen and how many float now. */
  firstBounds?(main: Rect, workArea: Rect, floatingNow: number): Rect
}

/** Where a tab's floating window is, or was when it last closed. */
export interface FloatingPlace {
  /** The window's bounds when not maximised. */
  bounds: Rect
  maximised: boolean
}

/** A tab's floating state, as saved for the next start and given back then. */
export interface FloatingState extends FloatingPlace {
  tabId: string
  /** Whether the tab floats now, or only has a place from an earlier float. */
  floating: boolean
}

/** Moving and resizing fire many events; the place is read once they stop. */
const PLACE_RECORD_DELAY_MS = 500

interface Entry {
  window: FloatingWindow
  /** Whether closing the window docks the tab back. Not when the window closes because its tab closed. */
  dockOnClose: boolean
  placeTimer?: NodeJS.Timeout
}

/**
 * The floating windows, one per tab at most, by tab id (see `src/shared/tabs.ts`), and the place of each tab's window.
 * Closing a floating window by any means the user has is docking it: 'docked' follows. Emits 'changed' with the
 * floating tab ids whenever a window opens or starts closing, and 'placed' once a window stops moving.
 */
export class FloatingWindows extends EventEmitter<{
  changed: [tabIds: string[]]
  docked: [tabId: string]
  placed: []
}> {
  private readonly windows = new Map<string, Entry>()
  /** The place of each open tab's window, kept while it is docked, so floating again puts it back. */
  private readonly places = new Map<string, FloatingPlace>()
  /** Saved states of seshes that came back without their conversation, by sesh id, applied once they are restored. */
  private readonly waiting = new Map<string, FloatingState[]>()

  constructor(private readonly options: FloatingWindowsOptions) {
    super()
  }

  tabIds(): string[] {
    return [...this.windows.keys()]
  }

  isFloating(tabId: string): boolean {
    return this.windows.has(tabId)
  }

  /** The tab's floating window, or undefined when it does not float. */
  windowOf(tabId: string): FloatingWindow | undefined {
    return this.windows.get(tabId)?.window
  }

  /**
   * Floats a tab in a window of its own, at its last place: the sesh's conversation, or `tab` when given.
   * Does nothing when it floats already.
   */
  float(sesh: Pick<Sesh, 'id' | 'title' | 'folder'>, tab?: NamedTab): void {
    this.open(tab?.id ?? sesh.id, tabWindowTitle(sesh, tab))
  }

  /** Opens the floating window of `tabId`, or of whatever else that id names, at its last place. */
  open(tabId: string, title: string): void {
    if (this.windows.has(tabId)) return
    const place = this.placeFor(tabId)
    const window = this.options.createWindow(tabId, place.bounds, title)
    if (place.maximised) window.maximize()
    const entry: Entry = { window, dockOnClose: true }
    this.windows.set(tabId, entry)
    for (const event of ['move', 'resize', 'maximize', 'unmaximize'] as const) {
      window.on(event, () => this.schedulePlaceRecord(tabId, entry))
    }
    window.on('close', () => this.onClose(tabId, entry))
    window.on('closed', () => this.onClosed(tabId, entry))
    this.emitChanged()
  }

  /** Docks a floating tab back into the main window by closing its window. */
  dock(tabId: string): void {
    this.windows.get(tabId)?.window.close()
  }

  /** Closes a window because what it showed is gone, which is not docking it. */
  closeWithoutDocking(tabId: string): void {
    const entry = this.windows.get(tabId)
    if (!entry) return
    entry.dockOnClose = false
    entry.window.close()
  }

  /** Every id with a place, floating now or not. */
  placedKeys(): string[] {
    return [...new Set([...this.places.keys(), ...this.windows.keys()])]
  }

  /** Takes a saved place, fitted fully on a connected screen, for the next time `tabId` floats. */
  setPlace(tabId: string, place: FloatingPlace): void {
    const { screens } = this.options
    const bounds = fitOnScreen(place.bounds, screens.workAreas(), screens.primaryWorkArea())
    this.places.set(tabId, { bounds, maximised: place.maximised })
  }

  /** Forgets the place of something that no longer exists. */
  forget(tabId: string): void {
    this.places.delete(tabId)
  }

  /**
   * Follows the open seshes and their tabs: titles change with them, and the window of a tab that closed closes
   * without docking. Places of closed tabs are forgotten.
   */
  update(open: OpenSesh[]): void {
    this.applyWaiting(open)
    const titles = tabTitles(open)
    for (const tabId of this.places.keys()) if (!titles.has(tabId)) this.places.delete(tabId)
    for (const [tabId, entry] of this.windows) {
      const title = titles.get(tabId)
      if (title !== undefined) {
        entry.window.setTitle(title)
      } else {
        this.closeWithoutDocking(tabId)
      }
    }
  }

  /** Moves windows that are on no connected screen onto one, for example after a screen is unplugged. */
  keepOnScreens(): void {
    const { screens } = this.options
    for (const { window } of this.windows.values()) {
      // A maximised window fills a screen; the system moves it with the screen.
      if (window.isMaximized()) continue
      const bounds = window.getNormalBounds()
      const kept = keepOnScreen(bounds, screens.workAreas(), screens.primaryWorkArea())
      if (kept !== bounds) placeExactly(window, kept)
    }
  }

  /** Every tab with a place, and whether it floats now. Places of floating windows are read as they are now. */
  snapshot(): FloatingState[] {
    for (const [tabId, { window }] of this.windows) this.places.set(tabId, placeOf(window))
    const current = [...this.places].map(([tabId, place]) => ({ tabId, ...place, floating: this.windows.has(tabId) }))
    return [...current, ...[...this.waiting.values()].flat()]
  }

  /**
   * Takes back saved places of the open seshes' tabs, fully on a connected screen, and floats again those that floated.
   * The states of a sesh that came back without its conversation wait until it is restored, as on trying again.
   */
  restore(saved: FloatingState[], open: OpenSesh[]): void {
    const withoutScreen = new Set(open.flatMap(({ sesh, status }) => (hasConversationScreen(status) ? [] : [sesh.id])))
    const tabs = new Map<string, { sesh: Sesh; tab?: NamedTab }>(
      open.flatMap((openSesh) => [
        ...(hasConversationScreen(openSesh.status) ? [[openSesh.sesh.id, { sesh: openSesh.sesh }] as const] : []),
        ...namedTabs(openSesh).map((tab) => [tab.id, { sesh: openSesh.sesh, tab }] as const),
      ]),
    )
    for (const state of saved) {
      const { tabId, bounds, maximised, floating } = state
      const seshId = seshIdOfTab(tabId)
      if (withoutScreen.has(seshId)) {
        this.waiting.set(seshId, [...(this.waiting.get(seshId) ?? []), state])
        continue
      }
      const found = tabs.get(tabId)
      if (!found) continue
      this.setPlace(tabId, { bounds, maximised })
      if (floating) this.float(found.sesh, found.tab)
    }
  }

  /** Restores the waiting states of seshes that now run their conversation, and forgets those of closed seshes. */
  private applyWaiting(open: OpenSesh[]): void {
    for (const [seshId, states] of this.waiting) {
      const now = open.find(({ sesh }) => sesh.id === seshId)
      if (now && !hasConversationScreen(now.status)) continue
      this.waiting.delete(seshId)
      if (now) this.restore(states, open)
    }
  }

  /** The tab's last place, fitted to the screens there now, or else a first place beside the main window's header. */
  private placeFor(tabId: string): FloatingPlace {
    const { screens } = this.options
    const last = this.places.get(tabId)
    if (last) return { ...last, bounds: keepOnScreen(last.bounds, screens.workAreas(), screens.primaryWorkArea()) }
    const main = this.options.mainWindowBounds()
    const workArea = screens.workAreaMatching(main)
    const bounds = this.options.firstBounds
      ? this.options.firstBounds(main, workArea, this.windows.size)
      : firstFloatBounds(main, workArea, this.windows.size)
    return { bounds, maximised: false }
  }

  private schedulePlaceRecord(tabId: string, entry: Entry): void {
    clearTimeout(entry.placeTimer)
    entry.placeTimer = setTimeout(() => {
      if (this.windows.get(tabId) !== entry) return
      this.places.set(tabId, placeOf(entry.window))
      this.emit('placed')
    }, PLACE_RECORD_DELAY_MS)
  }

  /**
   * The window is closing: its place is kept and the tab no longer floats, so floating it again at once opens a new
   * window instead of reaching the one that is going.
   */
  private onClose(tabId: string, entry: Entry): void {
    if (this.windows.get(tabId) !== entry) return
    clearTimeout(entry.placeTimer)
    if (entry.dockOnClose) this.places.set(tabId, placeOf(entry.window))
    this.windows.delete(tabId)
    this.emitChanged()
  }

  private onClosed(tabId: string, entry: Entry): void {
    clearTimeout(entry.placeTimer)
    // A window can close without a 'close' event first, as when it is destroyed.
    if (this.windows.get(tabId) === entry) {
      this.windows.delete(tabId)
      this.emitChanged()
    }
    if (entry.dockOnClose && !this.options.isQuitting() && !this.windows.has(tabId)) this.emit('docked', tabId)
  }

  private emitChanged(): void {
    this.emit('changed', this.tabIds())
  }
}

/** The window title of every tab of the open seshes, by tab id. */
function tabTitles(open: OpenSesh[]): Map<string, string> {
  return new Map(
    open.flatMap((openSesh) => [
      [openSesh.sesh.id, tabWindowTitle(openSesh.sesh)] as const,
      ...namedTabs(openSesh).map((tab) => [tab.id, tabWindowTitle(openSesh.sesh, tab)] as const),
    ]),
  )
}

function placeOf(window: FloatingWindow): FloatingPlace {
  return { bounds: window.getNormalBounds(), maximised: window.isMaximized() }
}
