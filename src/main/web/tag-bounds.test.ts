import { describe, expect, it } from 'vitest'
import { pointerNearTag, tagBounds } from './tag-bounds'

describe('tagBounds', () => {
  it('centres the tag on the top edge of a normal window at 100 %', () => {
    expect(tagBounds({ x: 100, y: 50, width: 1000, height: 700 }, 96, 0)).toEqual({
      x: 480,
      y: 54,
      width: 240,
      height: 22,
    })
  })

  it('keeps the tag in view on a maximised window whose top is above the screen', () => {
    expect(tagBounds({ x: -8, y: -8, width: 1936, height: 1056 }, 96, 0)).toEqual({
      x: 840,
      y: 4,
      width: 240,
      height: 22,
    })
  })

  it('narrows the tag on a window narrower than the tag', () => {
    expect(tagBounds({ x: 0, y: 0, width: 200, height: 400 }, 96, 0)).toEqual({ x: 8, y: 4, width: 184, height: 22 })
  })

  it('scales with the screen at 150 % and 200 %', () => {
    expect(tagBounds({ x: 0, y: 0, width: 2000, height: 1000 }, 144, 0)).toEqual({
      x: 820,
      y: 6,
      width: 360,
      height: 33,
    })
    expect(tagBounds({ x: 0, y: 100, width: 2000, height: 1000 }, 192, 0)).toEqual({
      x: 760,
      y: 108,
      width: 480,
      height: 44,
    })
  })
})

describe('pointerNearTag', () => {
  const tag = { x: 100, y: 10, width: 240, height: 22 }

  it('is near when the pointer is on the tag', () => {
    expect(pointerNearTag({ x: 200, y: 20 }, tag, 24)).toBe(true)
  })

  it('is near within the margin', () => {
    expect(pointerNearTag({ x: 90, y: 50 }, tag, 24)).toBe(true)
    expect(pointerNearTag({ x: 364, y: 0 }, tag, 24)).toBe(true)
  })

  it('is not near outside the margin', () => {
    expect(pointerNearTag({ x: 365, y: 20 }, tag, 24)).toBe(false)
    expect(pointerNearTag({ x: 200, y: 57 }, tag, 24)).toBe(false)
  })
})
