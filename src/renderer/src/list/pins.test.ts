import { describe, expect, it } from 'vitest'
import type { KeyInput } from '../key-input'
import { dropBefore, dropIndex, dropMoves, pinKeyAction, pinnedKeys } from './pins'

const key = (init: Partial<KeyInput>): KeyInput => ({
  key: '',
  code: '',
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...init,
})

describe('pinnedKeys', () => {
  it('gives folder keys, so a folder written another way still counts as pinned', () => {
    const keys = pinnedKeys([
      { folder: 'C:\\Repos\\Api', missing: false },
      { folder: '/work/vault/', missing: true },
    ])
    expect(keys.has('c:\\repos\\api')).toBe(true)
    expect(keys.has('/work/vault')).toBe(true)
  })

  it('leaves out a folder in Pinned only for its pinned conversations', () => {
    const keys = pinnedKeys([{ folder: '/work/api', missing: false, conversationIds: ['c1'], onlyConversations: true }])
    expect(keys.size).toBe(0)
  })
})

describe('pinKeyAction', () => {
  it('moves with Alt+Up and Alt+Down and unpins with Delete', () => {
    expect(pinKeyAction(key({ key: 'ArrowUp', altKey: true }))).toBe('move-up')
    expect(pinKeyAction(key({ key: 'ArrowDown', altKey: true }))).toBe('move-down')
    expect(pinKeyAction(key({ key: 'Delete' }))).toBe('unpin')
  })

  it('leaves other keys alone', () => {
    expect(pinKeyAction(key({ key: 'ArrowUp' }))).toBeUndefined()
    expect(pinKeyAction(key({ key: 'ArrowUp', altKey: true, ctrlKey: true }))).toBeUndefined()
    expect(pinKeyAction(key({ key: 'Delete', shiftKey: true }))).toBeUndefined()
    expect(pinKeyAction(key({ key: 'Enter' }))).toBeUndefined()
  })
})

describe('dropIndex', () => {
  it('places a pin dropped above or below where it was', () => {
    // Pins a, b, c, d. Dragging d (3) before a (0) puts it first.
    expect(dropIndex(3, 0)).toBe(0)
    // Dragging a (0) before d (3) puts it third, once a is taken out.
    expect(dropIndex(0, 3)).toBe(2)
    // Dragging a to the end.
    expect(dropIndex(0, 4)).toBe(3)
    // Dropping a pin just before or after itself leaves it in place.
    expect(dropIndex(1, 1)).toBe(1)
    expect(dropIndex(1, 2)).toBe(1)
  })
})

describe('dropBefore', () => {
  it('lands before a pin over its top half and after it over its bottom half', () => {
    // The pin at 2 spans 100 to 120.
    expect(dropBefore(2, 100, 100, 20)).toBe(2)
    expect(dropBefore(2, 109, 100, 20)).toBe(2)
    expect(dropBefore(2, 110, 100, 20)).toBe(3)
    expect(dropBefore(2, 119, 100, 20)).toBe(3)
  })
})

describe('dropMoves', () => {
  it('is false only for a drop just above or below the dragged pin', () => {
    expect(dropMoves(1, 1)).toBe(false)
    expect(dropMoves(1, 2)).toBe(false)
    expect(dropMoves(1, 0)).toBe(true)
    expect(dropMoves(1, 3)).toBe(true)
    expect(dropMoves(0, 4)).toBe(true)
  })
})
