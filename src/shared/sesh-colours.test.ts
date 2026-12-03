import { describe, expect, it } from 'vitest'
import { SESH_COLOURS, pickColour, seshColour } from './sesh-colours'

describe('sesh colours', () => {
  it('has ten distinct colours', () => {
    expect(SESH_COLOURS).toHaveLength(10)
    expect(new Set(SESH_COLOURS.map(({ background }) => background.toLowerCase())).size).toBe(10)
    expect(new Set(SESH_COLOURS.map(({ name }) => name)).size).toBe(10)
  })

  it('picks the first colour no open sesh has', () => {
    expect(pickColour([])).toBe(0)
    expect(pickColour([0, 1, 3])).toBe(2)
  })

  it('picks the least used colour when all are taken', () => {
    const all = SESH_COLOURS.map((_, index) => index)
    expect(pickColour([...all, 0, 1, 2])).toBe(3)
    expect(pickColour([...all, ...all, 4])).toBe(0)
  })

  it('falls back to the first colour for a sesh without one', () => {
    expect(seshColour(undefined)).toBe(SESH_COLOURS[0])
    expect(seshColour(99)).toBe(SESH_COLOURS[0])
    expect(seshColour(3)).toBe(SESH_COLOURS[3])
  })
})
