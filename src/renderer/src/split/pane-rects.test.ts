import { describe, expect, it } from 'vitest'
import { rowsOf, type Split, type SplitLayout } from '../../../shared/splits'
import { MIN_PANE, drawnLayout, drawnShares, evenedShares, movedShares, paneRects, type Rect } from './pane-rects'

function even(count: number): number[] {
  return Array.from({ length: count }, () => 1 / count)
}

function rects(count: number, layout: SplitLayout) {
  const rows = rowsOf(count, layout)
  return paneRects(rows, even(rows.length), rows.map(even))
}

const widthOf = (row: Rect[]): number => row.reduce((sum, pane) => sum + pane.width, 0)

describe('paneRects', () => {
  it.each([2, 3, 4, 5, 6])('puts %i columns side by side, with a bar between each two', (count) => {
    const { panes, bars } = rects(count, 'columns')
    expect(panes).toHaveLength(count)
    panes.forEach((pane, index) => {
      expect(pane.left).toBeCloseTo(index / count)
      expect(pane).toMatchObject({ top: 0, height: 1 })
      expect(pane.width).toBeCloseTo(1 / count)
    })
    expect(bars.map((bar) => bar.kind)).toEqual(Array.from({ length: count - 1 }, () => 'column'))
  })

  it.each([
    [2, 1, 1],
    [3, 2, 1],
    [4, 2, 2],
    [5, 3, 2],
    [6, 3, 3],
  ])('tiles %i panes as %i over %i, each row filling the width', (count, top, bottom) => {
    const { panes, bars } = rects(count, 'tiled')
    expect(panes.slice(0, top).every((pane) => pane.top === 0 && pane.height === 0.5)).toBe(true)
    expect(panes.slice(top).every((pane) => pane.top === 0.5 && pane.height === 0.5)).toBe(true)
    expect(panes[top]?.left).toBe(0)
    expect(panes[top]?.width).toBeCloseTo(1 / bottom)
    expect(widthOf(panes.slice(0, top))).toBeCloseTo(1)
    expect(widthOf(panes.slice(top))).toBeCloseTo(1)
    expect(bars.filter((bar) => bar.kind === 'row')).toEqual([{ kind: 'row', index: 0, at: 0.5 }])
    expect(bars.filter((bar) => bar.kind === 'column')).toHaveLength(top - 1 + bottom - 1)
  })

  it('follows unequal shares, each row with its own widths', () => {
    const { panes, bars } = paneRects([2, 1], [0.6, 0.4], [[0.25, 0.75], [1]])
    expect(panes).toEqual([
      { left: 0, top: 0, width: 0.25, height: 0.6 },
      { left: 0.25, top: 0, width: 0.75, height: 0.6 },
      { left: 0, top: 0.6, width: 1, height: 0.4 },
    ])
    expect(bars).toEqual([
      { kind: 'column', row: 0, index: 0, at: 0.25, top: 0, height: 0.6 },
      { kind: 'row', index: 0, at: 0.6 },
    ])
  })
})

describe('a narrow window', () => {
  const split: Split = {
    id: 's',
    seshIds: ['a', 'b', 'c'],
    layout: 'columns',
    rowShares: [1],
    columnShares: [[0.2, 0.3, 0.5]],
  }

  it('draws columns tiled while they cannot each have the least width', () => {
    expect(drawnLayout('columns', 6, 6 * MIN_PANE.width)).toBe('columns')
    expect(drawnLayout('columns', 6, 6 * MIN_PANE.width - 1)).toBe('tiled')
    expect(drawnLayout('tiled', 6, 100)).toBe('tiled')
    // Not measured yet: the layout chosen stands.
    expect(drawnLayout('columns', 6, 0)).toBe('columns')
  })

  it('draws equal sizes in the other layout, and the split’s own in its own', () => {
    expect(drawnShares(split, 'columns')).toEqual({ rowShares: [1], columnShares: [[0.2, 0.3, 0.5]] })
    expect(drawnShares(split, 'tiled')).toEqual({ rowShares: [0.5, 0.5], columnShares: [[0.5, 0.5], [1]] })
  })
})

describe('moving a bar', () => {
  it('changes only the two sides of the bar', () => {
    const moved = movedShares([0.25, 0.25, 0.25, 0.25], 1, 0.1, 0.05)
    expect(moved[0]).toBe(0.25)
    expect(moved[1]).toBeCloseTo(0.35)
    expect(moved[2]).toBeCloseTo(0.15)
    expect(moved[3]).toBe(0.25)
  })

  it('stops at the least share on either side', () => {
    expect(movedShares([0.5, 0.5], 0, -0.9, 0.2)).toEqual([0.2, 0.8])
    const [before = 0, after = 0] = movedShares([0.5, 0.5], 0, 0.9, 0.2)
    expect(before).toBeCloseTo(0.8)
    expect(after).toBeCloseTo(0.2)
  })

  it('does not move when both sides cannot have the least share', () => {
    expect(movedShares([0.1, 0.1, 0.8], 0, 0.05, 0.2)).toEqual([0.1, 0.1, 0.8])
  })

  it('makes the two sides equal', () => {
    const evened = evenedShares([0.1, 0.5, 0.4], 0)
    expect(evened[0]).toBeCloseTo(0.3)
    expect(evened[1]).toBeCloseTo(0.3)
    expect(evened[2]).toBe(0.4)
  })
})
