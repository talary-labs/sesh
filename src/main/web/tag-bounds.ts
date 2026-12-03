import type { Rect } from '../windows/placement'

/** The tag's largest size and its gap below the top of the browser window, in device-independent pixels. */
export const TAG_MAX_WIDTH = 240
export const TAG_HEIGHT = 22
const TAG_TOP_GAP = 4
/** Space kept between the tag and the browser window's sides when the window is narrow. */
const TAG_SIDE_MARGIN = 8
/** How near the pointer may come before the tag gets out of its way, in device-independent pixels. */
export const TAG_POINTER_MARGIN = 24

/** Windows draws everything at 96 dots per inch at 100 % scaling. */
const BASE_DPI = 96

/**
 * Where the tag of a browser window goes, in screen pixels: centred on the window's top edge. `screenTop` is the top of
 * the screen the window is on, so a maximised window, whose top lies above it, keeps its tag in view.
 */
export function tagBounds(edge: Rect, dpi: number, screenTop: number): Rect {
  const scale = dpi / BASE_DPI
  const width = Math.max(0, Math.round(Math.min(TAG_MAX_WIDTH * scale, edge.width - 2 * TAG_SIDE_MARGIN * scale)))
  const height = Math.round(TAG_HEIGHT * scale)
  return {
    x: edge.x + Math.round((edge.width - width) / 2),
    y: Math.max(edge.y, screenTop) + Math.round(TAG_TOP_GAP * scale),
    width,
    height,
  }
}

/** Whether the pointer is on the tag or within `margin` of it. All in the same pixels. */
export function pointerNearTag(point: { x: number; y: number }, tag: Rect, margin: number): boolean {
  return (
    point.x >= tag.x - margin &&
    point.x <= tag.x + tag.width + margin &&
    point.y >= tag.y - margin &&
    point.y <= tag.y + tag.height + margin
  )
}
