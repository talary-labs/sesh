import { describe, expect, it } from 'vitest'
import { fullDateTime, relativeTime } from './relative-time'

const now = new Date('2026-11-08T12:00:00.000Z')
const ago = (ms: number): string => new Date(now.getTime() - ms).toISOString()

describe('relativeTime', () => {
  it('says how long ago, in steps that fit a list entry', () => {
    expect(relativeTime(ago(20_000), now)).toBe('just now')
    expect(relativeTime(ago(5 * 60_000), now)).toBe('5 min ago')
    expect(relativeTime(ago(3 * 3_600_000), now)).toBe('3 h ago')
    expect(relativeTime(ago(30 * 3_600_000), now)).toBe('yesterday')
    expect(relativeTime(ago(4 * 86_400_000), now)).toBe('4 days ago')
  })

  it('gives the date for anything older than a week, with the year when it is not this year', () => {
    expect(relativeTime('2026-10-01T12:00:00.000Z', now)).toBe('1 Oct')
    expect(relativeTime('2025-10-01T12:00:00.000Z', now)).toBe('1 Oct 2025')
  })

  it('says nothing for a time it cannot read', () => {
    expect(relativeTime('', now)).toBe('')
    expect(fullDateTime('nonsense')).toBe('')
    expect(fullDateTime('2026-10-01T12:00:00.000Z')).toContain('2026')
  })
})
