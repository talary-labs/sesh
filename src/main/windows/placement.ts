/** A rectangle on the desktop, in screen coordinates, as Electron reports window bounds and screen work areas. */
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** The largest size a floating window gets the first time. */
const FIRST_MAX_WIDTH = 960
const FIRST_MAX_HEIGHT = 680
/** Share of the screen's work area a first floating window takes, at most. */
const FIRST_SCREEN_SHARE = 0.6
/** Below the main window's title bar and header, so the header stays visible. */
const BELOW_HEADER = 100
/** Space kept between a first floating window and the main window's right edge. */
const RIGHT_MARGIN = 24
/** How far each window already floating shifts the next first place. */
const CASCADE_STEP = 32
/**
 * Screens with different scaling on Windows can leave a pixel or two between their work areas in Electron's
 * coordinates; a centre that falls in such a gap still counts as on a screen.
 */
const SCREEN_EDGE_TOLERANCE = 2

/**
 * Where a tab floats the first time: against the right side of the main window and below its header, on the screen the
 * main window is on. `cascade` (the number of windows floating already) shifts it down and right.
 */
export function firstFloatBounds(main: Rect, workArea: Rect, cascade: number): Rect {
  const width = Math.round(Math.min(FIRST_MAX_WIDTH, workArea.width * FIRST_SCREEN_SHARE))
  const height = Math.round(Math.min(FIRST_MAX_HEIGHT, workArea.height * FIRST_SCREEN_SHARE))
  const shift = cascade * CASCADE_STEP
  return moveInside(
    {
      x: main.x + main.width - width - RIGHT_MARGIN + shift,
      y: main.y + BELOW_HEADER + shift,
      width,
      height,
    },
    workArea,
  )
}

/**
 * Keeps a window on a screen that is there. Bounds whose centre is on a screen stay as they are. Otherwise the window
 * goes to the screen it overlaps most, or to `fallback` (the primary screen) when it overlaps none, shrunk to fit.
 */
export function keepOnScreen(bounds: Rect, workAreas: Rect[], fallback: Rect): Rect {
  const centreX = bounds.x + bounds.width / 2
  const centreY = bounds.y + bounds.height / 2
  if (workAreas.some((area) => contains(area, centreX, centreY))) return bounds
  return moveInside(bounds, mostOverlapped(bounds, workAreas) ?? fallback)
}

function mostOverlapped(bounds: Rect, workAreas: Rect[]): Rect | undefined {
  return workAreas
    .map((area) => ({ area, overlap: overlap(bounds, area) }))
    .filter(({ overlap }) => overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)[0]?.area
}

function inside(bounds: Rect, area: Rect): boolean {
  return (
    bounds.x >= area.x &&
    bounds.y >= area.y &&
    bounds.x + bounds.width <= area.x + area.width &&
    bounds.y + bounds.height <= area.y + area.height
  )
}

/**
 * Makes a window fully visible on one screen. Bounds fully inside a work area stay as they are; others move to the
 * screen they overlap most, or to `fallback` (the primary screen) when they overlap none, shrunk to fit.
 */
export function fitOnScreen(bounds: Rect, workAreas: Rect[], fallback: Rect): Rect {
  if (workAreas.some((area) => inside(bounds, area))) return bounds
  return moveInside(bounds, mostOverlapped(bounds, workAreas) ?? fallback)
}

/** The bounds moved, and shrunk if needed, so they lie fully inside `area`. */
function moveInside(bounds: Rect, area: Rect): Rect {
  const width = Math.min(bounds.width, area.width)
  const height = Math.min(bounds.height, area.height)
  return {
    x: clamp(bounds.x, area.x, area.x + area.width - width),
    y: clamp(bounds.y, area.y, area.y + area.height - height),
    width,
    height,
  }
}

function contains(area: Rect, x: number, y: number): boolean {
  const t = SCREEN_EDGE_TOLERANCE
  return x >= area.x - t && x < area.x + area.width + t && y >= area.y - t && y < area.y + area.height + t
}

function overlap(a: Rect, b: Rect): number {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  return width > 0 && height > 0 ? width * height : 0
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max))
}

/** Whether two rectangles are the same place and size. */
function sameRect(a: Rect, b: Rect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

/** A window whose place can be read and set, as far as `placeExactly` needs it. */
export interface Placeable {
  getNormalBounds(): Rect
  setBounds(bounds: Rect): void
}

/** How many times `placeExactly` corrects a window before it takes the place it got. */
const PLACE_ATTEMPTS = 3

/**
 * Sets a window's bounds so that it reports exactly `bounds`. On a scaled screen Windows rounds a window's place to
 * whole device pixels both ways, so a window set to bounds it reported can come back a pixel larger or moved, and grow
 * at each restart. Each attempt asks for `bounds` less the error the last one left.
 */
export function placeExactly(window: Placeable, bounds: Rect): void {
  let asked = bounds
  for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
    const got = window.getNormalBounds()
    if (sameRect(got, bounds)) return
    asked = {
      x: asked.x + bounds.x - got.x,
      y: asked.y + bounds.y - got.y,
      width: asked.width + bounds.width - got.width,
      height: asked.height + bounds.height - got.height,
    }
    window.setBounds(asked)
  }
}
