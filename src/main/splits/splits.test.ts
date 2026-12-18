import { describe, expect, it } from 'vitest'
import type { Split } from '../../shared/splits'
import { Splits } from './splits'

function service(): { splits: Splits; changes: Split[][] } {
  let id = 0
  const splits = new Splits(() => `split-${++id}`)
  const changes: Split[][] = []
  splits.on('changed', (current) => changes.push(current))
  return { splits, changes }
}

describe('Splits', () => {
  it('makes a split, adds to it, and says so each time', () => {
    const { splits, changes } = service()
    expect(splits.join('b', 'a', 'after')).toBe('joined')
    expect(splits.join('c', 'b', 'bottom')).toBe('joined')
    expect(splits.list()).toMatchObject([{ id: 'split-1', seshIds: ['a', 'b', 'c'], layout: 'tiled' }])
    expect(changes).toHaveLength(2)
  })

  it('refuses a seventh sesh and changes nothing', () => {
    const { splits, changes } = service()
    const ids = ['a', 'b', 'c', 'd', 'e', 'f']
    ids.slice(1).forEach((id, index) => splits.join(id, ids[index] ?? '', 'after'))
    changes.length = 0
    expect(splits.join('g', 'a', 'after')).toBe('full')
    expect(changes).toEqual([])
  })

  it('takes a closed sesh out, and ends a split left with one', () => {
    const { splits } = service()
    splits.join('b', 'a', 'after')
    splits.join('c', 'b', 'after')
    splits.update(new Set(['a', 'b']))
    expect(splits.list().map((split) => split.seshIds)).toEqual([['a', 'b']])
    splits.update(new Set(['a']))
    expect(splits.list()).toEqual([])
  })

  it('swaps, lays out and sizes a split, and says nothing when nothing changed', () => {
    const { splits, changes } = service()
    splits.join('b', 'a', 'after')
    splits.swap('a', 'b')
    splits.setShares('split-1', [1], [[0.25, 0.75]])
    expect(splits.list()[0]).toMatchObject({ seshIds: ['b', 'a'], columnShares: [[0.25, 0.75]] })
    splits.setLayout('split-1', 'tiled')
    expect(splits.list()[0]).toMatchObject({ layout: 'tiled', rowShares: [0.5, 0.5] })
    changes.length = 0
    splits.setLayout('split-1', 'tiled')
    splits.leave('z')
    expect(changes).toEqual([])
  })

  it('brings saved splits back with the seshes that are open', () => {
    const { splits } = service()
    splits.join('b', 'a', 'after')
    splits.join('c', 'b', 'bottom')
    splits.setShares('split-1', [0.7, 0.3], [[0.4, 0.6], [1]])
    const saved = splits.snapshot()

    const all = service().splits
    all.restore(saved, new Set(['a', 'b', 'c']))
    expect(all.snapshot()).toEqual(saved)

    const two = service().splits
    two.restore(saved, new Set(['a', 'b']))
    expect(two.list()).toMatchObject([{ seshIds: ['a', 'b'], layout: 'tiled', rowShares: [0.5, 0.5] }])

    const one = service().splits
    one.restore([...saved, 'not a split'], new Set(['a']))
    expect(one.list()).toEqual([])
  })

  it('maximises a pane, follows the sesh shown, shows all again, and keeps it for the next start', () => {
    const { splits, changes } = service()
    splits.join('b', 'a', 'after')
    splits.setShares('split-1', [1], [[0.3, 0.7]])
    splits.setMaximised('a', true)
    expect(splits.list()[0]).toMatchObject({ maximised: 'a', columnShares: [[0.3, 0.7]] })
    splits.shown('b')
    expect(splits.list()[0]?.maximised).toBe('b')
    changes.length = 0
    splits.shown('b')
    splits.shown('other')
    expect(changes).toEqual([])

    const next = service().splits
    next.restore(splits.snapshot(), new Set(['a', 'b']))
    expect(next.list()[0]).toMatchObject({ maximised: 'b', columnShares: [[0.3, 0.7]] })

    splits.setMaximised('a', false)
    expect(splits.list()[0]).not.toHaveProperty('maximised')
    // Not maximised, showing a sesh changes nothing.
    changes.length = 0
    splits.shown('a')
    expect(changes).toEqual([])
  })

  it('shows all panes again when the maximised sesh is taken out, even as another pane is shown in its place', () => {
    const { splits } = service()
    splits.join('b', 'a', 'after')
    splits.join('c', 'b', 'after')
    splits.setMaximised('b', true)
    // The window moves to a pane that stays before the sesh leaves, which a maximised split would follow.
    splits.leave('b', () => splits.shown('c'))
    expect(splits.list()[0]?.seshIds).toEqual(['a', 'c'])
    expect(splits.list()[0]).not.toHaveProperty('maximised')
    // Another sesh leaving leaves the maximised one as it is.
    splits.join('b', 'c', 'after')
    splits.setMaximised('a', true)
    splits.leave('b', () => undefined)
    expect(splits.list()[0]?.maximised).toBe('a')
  })

  it('keeps the id a split was saved with, so what is saved by split id still finds it', () => {
    const { splits } = service()
    splits.join('b', 'a', 'after')
    const [saved] = splits.snapshot()
    const next = service().splits
    next.restore(
      [
        { ...saved, id: 'kept-id' },
        { ...saved, id: 'kept-id', seshIds: ['c', 'd'] },
      ],
      new Set(['a', 'b', 'c', 'd']),
    )
    const ids = next.list().map((split) => split.id)
    expect(ids[0]).toBe('kept-id')
    // The second one saved under the same id gets a new one.
    expect(ids[1]).toMatch(/^split-\d+$/)
  })

  it('does not put a sesh in two restored splits', () => {
    const { splits } = service()
    splits.restore(
      [
        { seshIds: ['a', 'b'], layout: 'columns' },
        { seshIds: ['b', 'c'], layout: 'columns' },
      ],
      new Set(['a', 'b', 'c']),
    )
    expect(splits.list().map((split) => split.seshIds)).toEqual([['a', 'b']])
  })
})
