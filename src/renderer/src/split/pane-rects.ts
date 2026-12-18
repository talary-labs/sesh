import type { CSSProperties } from 'react'
import { rowsOf, type Split, type SplitLayout } from '../../../shared/splits'

/** A place inside the split's area, in shares of its width and height (0 to 1). */
export interface Rect {
  left: number
  top: number
  width: number
  height: number
}

/** A place as CSS, for an element placed inside the split's area. */
export function rectStyle({ left, top, width, height }: Rect): CSSProperties {
  const percent = (share: number): string => `${share * 100}%`
  return { left: percent(left), top: percent(top), width: percent(width), height: percent(height) }
}

/** The bar between two panes of a row (`column`), or between the two rows (`row`). */
export type Bar =
  | { kind: 'column'; row: number; index: number; at: number; top: number; height: number }
  | { kind: 'row'; index: number; at: number }

/** The least size of a pane, in pixels, at which its tab bar and a terminal still work. */
export const MIN_PANE = { width: 300, height: 160 }

/** The layout drawn: tiled while the area is too narrow to give every column its least width. */
export function drawnLayout(layout: SplitLayout, count: number, width: number): SplitLayout {
  return layout === 'columns' && width > 0 && width < count * MIN_PANE.width ? 'tiled' : layout
}

function equal(count: number): number[] {
  return Array.from({ length: count }, () => 1 / count)
}

/** The sizes to draw: the split's own, or equal ones while it is drawn in another layout than its own. */
export function drawnShares(split: Split, layout: SplitLayout): Pick<Split, 'rowShares' | 'columnShares'> {
  if (layout === split.layout) return { rowShares: split.rowShares, columnShares: split.columnShares }
  const rows = rowsOf(split.seshIds.length, layout)
  return { rowShares: equal(rows.length), columnShares: rows.map(equal) }
}

/** Where every pane and bar is, panes in their order, from how many panes each row holds and the shares. */
export function paneRects(
  rows: readonly number[],
  rowShares: readonly number[],
  columnShares: readonly (readonly number[])[],
): { panes: Rect[]; bars: Bar[] } {
  const panes: Rect[] = []
  const bars: Bar[] = []
  let top = 0
  rows.forEach((count, row) => {
    const height = rowShares[row] ?? 1 / rows.length
    if (row > 0) bars.push({ kind: 'row', index: row - 1, at: top })
    let left = 0
    for (let index = 0; index < count; index++) {
      const width = columnShares[row]?.[index] ?? 1 / count
      if (index > 0) bars.push({ kind: 'column', row, index: index - 1, at: left, top, height })
      panes.push({ left, top, width, height })
      left += width
    }
    top += height
  })
  return { panes, bars }
}

/**
 * The shares after the bar following `index` moved by `delta` (a share of the whole). Only its two sides change, and
 * neither goes below `least`; when they cannot both have it, nothing changes.
 */
export function movedShares(shares: readonly number[], index: number, delta: number, least: number): number[] {
  const before = shares[index]
  const after = shares[index + 1]
  if (before === undefined || after === undefined) return [...shares]
  const pair = before + after
  if (pair < least * 2) return [...shares]
  const moved = Math.min(Math.max(before + delta, least), pair - least)
  const next = [...shares]
  next[index] = moved
  next[index + 1] = pair - moved
  return next
}

/** The shares with the two sides of the bar following `index` made equal. */
export function evenedShares(shares: readonly number[], index: number): number[] {
  const before = shares[index]
  const after = shares[index + 1]
  if (before === undefined || after === undefined) return [...shares]
  const next = [...shares]
  next[index] = next[index + 1] = (before + after) / 2
  return next
}
