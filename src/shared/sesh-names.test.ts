import { describe, expect, it } from 'vitest'
import { seshLabel, seshNames } from './sesh-names'

describe('sesh names', () => {
  it('names a sesh after its folder until it has a title', () => {
    expect(seshNames({ folder: '/work/support' })).toEqual({ name: 'support' })
    expect(seshLabel({ folder: 'C:\\work\\support\\' })).toBe('support')
  })

  it('names a sesh after its title, with its folder beside it', () => {
    const sesh = { folder: '/work/support', title: 'Ticket 4821 refund' }
    expect(seshNames(sesh)).toEqual({ name: 'Ticket 4821 refund', folder: 'support' })
    expect(seshLabel(sesh)).toBe('Ticket 4821 refund · support')
  })
})
