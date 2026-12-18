import { describe, expect, it } from 'vitest'
import { SPLIT_FULL_TEXT, type Split } from '../../../shared/splits'
import { SHOW_ALL_TO_ADD_TEXT, SHOW_ALL_TO_MOVE_TEXT, activeDrop, dropZones, type Zone, type Zones } from './drop-zones'
import type { Rect } from './pane-rects'

const FULL: Rect = { left: 0, top: 0, width: 1, height: 1 }
const name = (seshId: string): string => seshId.toUpperCase()

/** Equal columns for a number of panes. */
function columns(count: number): Rect[] {
  return Array.from({ length: count }, (_, index) => ({ left: index / count, top: 0, width: 1 / count, height: 1 }))
}

function zonesOf(offered: Zones): Zone[] {
  return offered && 'zones' in offered ? offered.zones : []
}

const keys = (offered: Zones): string[] => zonesOf(offered).map((zone) => zone.key)

describe('dropZones', () => {
  it('offers left, right and bottom on a sesh shown alone', () => {
    const zones = zonesOf(dropZones(['a'], [FULL], { seshId: 'b', from: 'active' }, name))
    expect(zones.map((zone) => [zone.key, zone.action])).toEqual([
      ['left', { kind: 'join', targetSeshId: 'a', place: 'before' }],
      ['right', { kind: 'join', targetSeshId: 'a', place: 'after' }],
      ['bottom', { kind: 'join', targetSeshId: 'a', place: 'bottom' }],
    ])
  })

  it('offers nothing for the shown sesh dragged onto itself', () => {
    expect(dropZones(['a'], [FULL], { seshId: 'a', from: 'active' }, name)).toBeNull()
  })

  it('offers a half before and after each pane of a split, and the bottom', () => {
    const zones = zonesOf(dropZones(['a', 'b'], columns(2), { seshId: 'c', from: 'active' }, name))
    expect(zones.map((zone) => zone.key)).toEqual(['before-a', 'after-a', 'before-b', 'after-b', 'bottom'])
    expect(zones[1]).toMatchObject({ label: 'After A', rect: { left: 0.25, width: 0.25 } })
    expect(zones.at(-1)?.action).toEqual({ kind: 'join', targetSeshId: 'b', place: 'bottom' })
  })

  it('leaves out the places that would not move a sesh of the split', () => {
    const middle = dropZones(['a', 'b', 'c'], columns(3), { seshId: 'b', from: 'active' }, name)
    expect(keys(middle)).toEqual(['before-a', 'after-c', 'bottom'])
    const last = dropZones(['a', 'b', 'c'], columns(3), { seshId: 'c', from: 'active' }, name)
    expect(keys(last)).toEqual(['before-a', 'after-a', 'before-b'])
  })

  it('refuses a seventh sesh, but lets a sesh of the full split move', () => {
    const six = ['a', 'b', 'c', 'd', 'e', 'f']
    expect(dropZones(six, columns(6), { seshId: 'g', from: 'active' }, name)).toEqual({ refused: SPLIT_FULL_TEXT })
    expect(keys(dropZones(six, columns(6), { seshId: 'a', from: 'active' }, name))).toContain('after-f')
  })

  it('offers every other pane to swap with for a pane dragged by its header', () => {
    const zones = zonesOf(dropZones(['a', 'b', 'c'], columns(3), { seshId: 'b', from: 'pane' }, name))
    expect(zones.map((zone) => zone.action)).toEqual([
      { kind: 'swap', otherSeshId: 'a' },
      { kind: 'swap', otherSeshId: 'c' },
    ])
  })
})

describe('dropZones on a split with one pane maximised', () => {
  const zones = (seshId: string, from: 'active' | 'pane', panes: string[]) =>
    dropZones(['b'], [FULL], { seshId, from }, name, panes)

  it('offers no place to a sesh from outside, and says to show all panes', () => {
    expect(zones('x', 'active', ['a', 'b', 'c'])).toEqual({ refused: SHOW_ALL_TO_ADD_TEXT })
  })

  it('says a full split is full, hidden panes counted', () => {
    expect(zones('x', 'active', ['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({ refused: SPLIT_FULL_TEXT })
  })

  it('offers no place to a hidden pane of the same split either', () => {
    expect(zones('a', 'active', ['a', 'b', 'c'])).toEqual({ refused: SHOW_ALL_TO_MOVE_TEXT })
  })

  it('offers nothing for the maximised sesh itself, or for a pane dragged by its header', () => {
    expect(zones('b', 'active', ['a', 'b', 'c'])).toBeNull()
    expect(zones('b', 'pane', ['a', 'b', 'c'])).toBeNull()
  })
})

describe('activeDrop', () => {
  const split = (id: string, ...seshIds: string[]): Split => ({
    id,
    seshIds,
    layout: 'columns',
    rowShares: [1],
    columnShares: [[]],
  })
  const splits = [split('one', 'a', 'b'), split('six', 'c', 'd', 'e', 'f', 'g', 'h')]

  it('adds a sesh to a group it is not in', () => {
    expect(activeDrop(splits, 'x', { split: 'one' })).toBe('join')
    expect(activeDrop(splits, 'c', { split: 'one' })).toBe('join')
  })

  it('does nothing over the sesh’s own group', () => {
    expect(activeDrop(splits, 'a', { split: 'one' })).toBe('none')
  })

  it('refuses a full group', () => {
    expect(activeDrop(splits, 'x', { split: 'six' })).toBe('full')
  })

  it('makes a split with a sesh on its own, from a split or from none, and not with itself', () => {
    expect(activeDrop(splits, 'x', { sesh: 'y' })).toBe('split')
    expect(activeDrop(splits, 'a', { sesh: 'y' })).toBe('split')
    expect(activeDrop(splits, 'x', { sesh: 'x' })).toBe('none')
  })

  it('takes a sesh out of its group outside every group and row, and does nothing for a sesh in none', () => {
    expect(activeDrop(splits, 'a', null)).toBe('leave')
    expect(activeDrop(splits, 'x', null)).toBe('none')
  })
})
