import { describe, expect, it } from 'vitest'
import {
  canJoin,
  joinSplit,
  layoutText,
  leaveSplit,
  sharesFit,
  maximisedFollows,
  withMaximised,
  otherLayout,
  parseSplit,
  rowsOf,
  shownWith,
  swapPanes,
  withLayout,
  withShares,
  withoutClosed,
  type JoinPlace,
  type Split,
} from './splits'

let nextId = 0
const newId = (): string => `s${++nextId}`

function join(splits: Split[], seshId: string, target: string, place: JoinPlace = 'after'): Split[] {
  const joined = joinSplit(splits, seshId, target, place, newId)
  if (joined === 'full') throw new Error('full')
  return joined
}

/** One split of these seshes, in columns. */
function columns(...ids: string[]): Split[] {
  return ids.slice(1).reduce<Split[]>((splits, id, index) => join(splits, id, ids[index] ?? ''), [])
}

/** The one split of `columns`. */
function oneSplit(...ids: string[]): Split {
  const [split] = columns(...ids)
  if (!split) throw new Error('no split')
  return split
}

describe('rowsOf', () => {
  it('puts every pane in one row in columns', () => {
    for (const count of [2, 3, 4, 5, 6]) expect(rowsOf(count, 'columns')).toEqual([count])
  })

  it('tiles in two rows, the top row holding half rounded up', () => {
    expect([2, 3, 4, 5, 6].map((count) => rowsOf(count, 'tiled'))).toEqual([
      [1, 1],
      [2, 1],
      [2, 2],
      [3, 2],
      [3, 3],
    ])
  })

  it('names a layout for its number of panes', () => {
    expect(layoutText(5, 'tiled')).toBe('three over two')
    expect(layoutText(4, 'columns')).toBe('four columns')
    expect(otherLayout('columns')).toBe('tiled')
  })
})

describe('joinSplit', () => {
  it('makes two columns of two seshes, the dropped one on its side', () => {
    expect(join([], 'b', 'a', 'after')[0]).toMatchObject({ seshIds: ['a', 'b'], layout: 'columns' })
    expect(join([], 'b', 'a', 'before')[0]).toMatchObject({ seshIds: ['b', 'a'], layout: 'columns' })
  })

  it('makes two rows for a drop at the bottom', () => {
    expect(join([], 'b', 'a', 'bottom')[0]).toMatchObject({
      seshIds: ['a', 'b'],
      layout: 'tiled',
      rowShares: [0.5, 0.5],
      columnShares: [[1], [1]],
    })
  })

  it('puts a sesh just before or after a pane and keeps the layout', () => {
    const two = columns('a', 'b')
    expect(join(two, 'c', 'a', 'after')[0]?.seshIds).toEqual(['a', 'c', 'b'])
    expect(join(two, 'c', 'a', 'before')[0]).toMatchObject({ seshIds: ['c', 'a', 'b'], layout: 'columns' })
  })

  it('puts a sesh last and tiles the split for a drop at the bottom', () => {
    expect(join(columns('a', 'b'), 'c', 'b', 'bottom')[0]).toMatchObject({
      seshIds: ['a', 'b', 'c'],
      layout: 'tiled',
      columnShares: [[0.5, 0.5], [1]],
    })
  })

  it('takes the sesh out of the split it was in, which ends when one is left', () => {
    const joined = join([...columns('a', 'b'), ...columns('c', 'd')], 'd', 'b')
    expect(joined.map((split) => split.seshIds)).toEqual([['a', 'b', 'd']])
  })

  it('moves a sesh within its own split', () => {
    expect(join(columns('a', 'b', 'c'), 'a', 'c', 'after')[0]?.seshIds).toEqual(['b', 'c', 'a'])
  })

  it('makes the sizes equal again', () => {
    const sized = withShares(oneSplit('a', 'b'), [1], [[0.3, 0.7]])
    expect(join([sized], 'c', 'b')[0]?.columnShares).toEqual([[1 / 3, 1 / 3, 1 / 3]])
  })

  it('refuses a seventh sesh, but lets a sesh of the full split move', () => {
    const six = columns('a', 'b', 'c', 'd', 'e', 'f')
    expect(joinSplit(six, 'g', 'a', 'after', newId)).toBe('full')
    expect(canJoin(six, 'g', 'a')).toBe(false)
    expect(join(six, 'a', 'f', 'after')[0]?.seshIds).toEqual(['b', 'c', 'd', 'e', 'f', 'a'])
  })

  it('changes nothing for a sesh dropped on itself', () => {
    const two = columns('a', 'b')
    expect(join(two, 'a', 'a')).toEqual(two)
  })
})

describe('leaving, swapping and layout', () => {
  it('keeps the order and the layout of the seshes left', () => {
    const split = oneSplit('a', 'b', 'c', 'd', 'e')
    const tiled = withLayout([split], split.id, 'tiled')
    expect(tiled[0]?.columnShares.map((row) => row.length)).toEqual([3, 2])
    expect(leaveSplit(tiled, 'b')[0]).toMatchObject({
      seshIds: ['a', 'c', 'd', 'e'],
      layout: 'tiled',
      columnShares: [
        [0.5, 0.5],
        [0.5, 0.5],
      ],
    })
    // Another split's id changes nothing.
    expect(withLayout([split], 'other', 'tiled')[0]?.layout).toBe('columns')
  })

  it('ends a split left with one sesh', () => {
    expect(leaveSplit(columns('a', 'b'), 'b')).toEqual([])
  })

  it('takes closed seshes out', () => {
    const left = withoutClosed(columns('a', 'b', 'c'), new Set(['a', 'c']))
    expect(left.map((split) => split.seshIds)).toEqual([['a', 'c']])
    expect(withoutClosed(columns('a', 'b'), new Set(['a']))).toEqual([])
  })

  it('swaps two panes and keeps the sizes of the places', () => {
    const sized = withShares(oneSplit('a', 'b'), [1], [[0.3, 0.7]])
    expect(swapPanes([sized], 'a', 'b')[0]).toMatchObject({ seshIds: ['b', 'a'], columnShares: [[0.3, 0.7]] })
    expect(swapPanes([sized], 'a', 'a')).toEqual([sized])
  })

  it('names the seshes shown with a sesh', () => {
    const splits = columns('a', 'b')
    expect(shownWith(splits, 'b')).toEqual(['a', 'b'])
    expect(shownWith(splits, 'c')).toEqual(['c'])
  })
})

describe('shares', () => {
  it('makes shares sum to 1 and keeps each above the least share', () => {
    const two = oneSplit('a', 'b')
    expect(withShares(two, [1], [[3, 1]]).columnShares).toEqual([[0.75, 0.25]])
    const [small = 0, large = 0] = withShares(two, [1], [[0.001, 0.999]]).columnShares[0] ?? []
    expect(small).toBeGreaterThanOrEqual(0.04)
    expect(small + large).toBeCloseTo(1)
  })

  it('falls back to equal shares for a wrong shape or values that are not sizes', () => {
    const two = oneSplit('a', 'b')
    expect(withShares(two, [0.5, 0.5], [[1]]).columnShares).toEqual([[0.5, 0.5]])
    expect(withShares(two, [1], [[0.5, -1]]).columnShares).toEqual([[0.5, 0.5]])
    expect(withShares(two, 'x', null)).toMatchObject({ rowShares: [1], columnShares: [[0.5, 0.5]] })
  })

  it('tells sizes of a split’s shape from sizes of another', () => {
    const three = oneSplit('a', 'b', 'c')
    expect(sharesFit(three, [1], [[0.2, 0.3, 0.5]])).toBe(true)
    // Measured for two panes, or for the tiled layout.
    expect(sharesFit(three, [1], [[0.5, 0.5]])).toBe(false)
    expect(sharesFit(three, [0.5, 0.5], [[0.5, 0.5], [1]])).toBe(false)
    const [tiled] = withLayout([three], three.id, 'tiled')
    expect(sharesFit(tiled as Split, [0.5, 0.5], [[0.5, 0.5], [1]])).toBe(true)
  })

  it('reads a saved split, and refuses what cannot be one', () => {
    const saved = { seshIds: ['a', 'b', 'c'], layout: 'tiled', rowShares: [0.6, 0.4], columnShares: [[0.5, 0.5], [1]] }
    expect(parseSplit(saved, 'id')).toEqual({ id: 'id', ...saved })
    expect(parseSplit({ ...saved, rowShares: 'bad' }, 'id')?.rowShares).toEqual([0.5, 0.5])
    expect(parseSplit({ ...saved, seshIds: ['a'] }, 'id')).toBeUndefined()
    expect(parseSplit({ ...saved, seshIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }, 'id')).toBeUndefined()
    expect(parseSplit({ ...saved, seshIds: ['a', 'a'] }, 'id')).toBeUndefined()
    expect(parseSplit({ ...saved, layout: 'grid' }, 'id')).toBeUndefined()
    expect(parseSplit(null, 'id')).toBeUndefined()
  })
})

describe('a maximised pane', () => {
  const sized = (): Split => withShares(oneSplit('a', 'b', 'c'), [1], [[0.2, 0.3, 0.5]])

  it('fills the split and leaves the layout and the sizes as they are, and all come back', () => {
    const split = sized()
    const [maximised] = withMaximised([split], 'b', true)
    expect(maximised).toEqual({ ...split, maximised: 'b' })
    expect(withMaximised([maximised as Split], 'a', false)).toEqual([split])
  })

  it('is the only sesh in view, whichever sesh of the split is shown', () => {
    const splits = withMaximised([sized()], 'b', true)
    expect(shownWith(splits, 'b')).toEqual(['b'])
    expect(shownWith(splits, 'a')).toEqual(['a'])
    expect(shownWith([sized()], 'a')).toEqual(['a', 'b', 'c'])
  })

  it('moves to another sesh of the split when that one is shown, and only while maximised', () => {
    const splits = withMaximised([sized()], 'b', true)
    expect(maximisedFollows(splits, 'c')[0]?.maximised).toBe('c')
    expect(maximisedFollows(splits, 'x')).toEqual(splits)
    const all = [sized()]
    expect(maximisedFollows(all, 'c')).toEqual(all)
  })

  it('stays when another sesh leaves or the layout changes, and ends when it leaves or a sesh joins', () => {
    const splits = withMaximised([sized()], 'b', true)
    expect(leaveSplit(splits, 'a')[0]?.maximised).toBe('b')
    expect(withLayout(splits, splits[0]?.id ?? '', 'tiled')[0]?.maximised).toBe('b')
    expect(swapPanes(splits, 'a', 'b')[0]?.maximised).toBe('b')
    expect(leaveSplit(splits, 'b')[0]).not.toHaveProperty('maximised')
    expect(join(splits, 'd', 'a')[0]).not.toHaveProperty('maximised')
  })

  it('is read from a saved split only for a sesh of that split', () => {
    const saved = { seshIds: ['a', 'b'], layout: 'columns', rowShares: [1], columnShares: [[0.5, 0.5]] }
    expect(parseSplit({ ...saved, maximised: 'b' }, 'id')?.maximised).toBe('b')
    expect(parseSplit({ ...saved, maximised: 'x' }, 'id')).not.toHaveProperty('maximised')
    expect(parseSplit({ ...saved, maximised: 7 }, 'id')).not.toHaveProperty('maximised')
  })
})
