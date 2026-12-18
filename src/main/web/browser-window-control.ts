import type { BrowserId } from '../../shared/browsers'
import type { CloseWebOutcome } from '../../shared/web'
import type { Rect } from '../windows/placement'

/** A browser window, named by its native handle and the browser process that owns it. */
export interface BrowserWindowRef {
  readonly handle: bigint
  readonly pid: number
}

/** A browser window as `list()` finds it. */
export interface ListedBrowserWindow extends BrowserWindowRef {
  readonly browser: BrowserId
  /** The title as the browser writes it, with the browser's own ending. */
  readonly title: string
  /** Whether it is the window that has the keyboard. */
  readonly foreground: boolean
}

/** Where a window is: its outer bounds and the scaling of its screen, in screen pixels. */
export interface WindowFrame {
  bounds: Rect
  /** Dots per inch of the window's screen; 96 is 100 % scaling. */
  dpi: number
  minimised: boolean
}

/** What closing a page in its browser window did. */
export type ClosePageOutcome = Extract<CloseWebOutcome, 'window-closed' | 'tab-closed' | 'left-open'>

/** What a watched window reports. */
export interface BrowserWindowEvents {
  moved(): void
  titleChanged(): void
  restored(): void
  destroyed(): void
}

/** The platform's functions for finding and moving browser windows. Only the registry calls them. */
export interface BrowserWindowControl {
  /** Whether this system lets sesh raise and minimise other apps' windows. */
  readonly canControl: boolean
  /** Every supported browser's visible top-level windows with a title, top of the stacking order first. */
  list(): ListedBrowserWindow[]
  /** The handle still names a visible window of the same browser process. */
  isOpen(window: BrowserWindowRef): boolean
  title(window: BrowserWindowRef): string
  /** Minimises without activating; a window that has the keyboard hands it to the window below. */
  stepBack(window: BrowserWindowRef): void
  /** Restores if minimised and puts it just below the window `below`, or on top, without activating. */
  raise(window: BrowserWindowRef, below?: bigint): void
  /**
   * Closes the page titled `title`: the whole window when the page is its only tab, else only the page's tab. Closes
   * nothing when that tab cannot be told apart or the tabs cannot be read.
   */
  closePage(window: BrowserWindowRef, title: string): Promise<ClosePageOutcome>
  /** Restores if minimised, puts on top and gives it the keyboard. */
  activate(window: BrowserWindowRef): void
  /** The window's bounds when neither minimised nor maximised, in screen pixels. */
  placement(window: BrowserWindowRef): Rect | undefined
  setPlacement(window: BrowserWindowRef, bounds: Rect): void
  frame(window: BrowserWindowRef): WindowFrame | undefined
  /** Calls back on the window's events until the returned function is called. */
  watch(window: BrowserWindowRef, events: BrowserWindowEvents): () => void
  /** Makes a shown window of sesh's own an owned window of the browser window, so it stacks and minimises with it. */
  attachTag(tag: bigint, window: BrowserWindowRef): void
  /** Moves a window of sesh's own without activating it or changing its stacking, in screen pixels. */
  placeTag(tag: bigint, bounds: Rect): void
  /** Removes every hook. */
  stop(): void
}
