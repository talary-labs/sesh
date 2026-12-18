import { describe, expect, it } from 'vitest'
import {
  DO_NOT_DISTURB_DURATIONS,
  arrivedText,
  durationText,
  isDoNotDisturb,
  isDoNotDisturbDuration,
  isDoNotDisturbOn,
  nextTimeLeftChange,
  timeLeftText,
} from './do-not-disturb'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

describe('Do not disturb', () => {
  it('offers the durations in order, the last with no end', () => {
    expect(DO_NOT_DISTURB_DURATIONS.map(({ id, ms }) => [id, ms])).toEqual([
      ['15m', 15 * MINUTE],
      ['30m', 30 * MINUTE],
      ['1h', HOUR],
      ['2h', 2 * HOUR],
      ['4h', 4 * HOUR],
      ['1d', 24 * HOUR],
      ['until-off', undefined],
    ])
    expect(isDoNotDisturbDuration('2h')).toBe(true)
    expect(isDoNotDisturbDuration('3h')).toBe(false)
    expect(durationText('30m')).toBe('for 30 minutes')
    expect(durationText('until-off')).toBe('until I turn it off')
  })

  it('is on until its end passes, or until turned off without one', () => {
    expect(isDoNotDisturbOn(undefined, 1000)).toBe(false)
    expect(isDoNotDisturbOn({ since: 0 }, 1000)).toBe(true)
    expect(isDoNotDisturbOn({ since: 0, until: 1001 }, 1000)).toBe(true)
    expect(isDoNotDisturbOn({ since: 0, until: 1000 }, 1000)).toBe(false)
  })

  it('reads only a period with times', () => {
    expect(isDoNotDisturb({ since: 5 })).toBe(true)
    expect(isDoNotDisturb({ since: 5, until: 9 })).toBe(true)
    expect(isDoNotDisturb({ since: '5' })).toBe(false)
    expect(isDoNotDisturb({ since: 5, until: null })).toBe(false)
    expect(isDoNotDisturb(null)).toBe(false)
    expect(isDoNotDisturb(true)).toBe(false)
  })

  it('says the time left, rounded up to the minute', () => {
    expect(timeLeftText(45 * MINUTE, 0)).toBe('45 min')
    expect(timeLeftText(45 * MINUTE, 1)).toBe('45 min')
    expect(timeLeftText(45 * MINUTE, MINUTE)).toBe('44 min')
    expect(timeLeftText(30_000, 0)).toBe('1 min')
    expect(timeLeftText(0, 5)).toBe('1 min')
    expect(timeLeftText(HOUR, 0)).toBe('1 h')
    expect(timeLeftText(80 * MINUTE, 0)).toBe('1 h 20 min')
    expect(timeLeftText(24 * HOUR, 0)).toBe('24 h')
    expect(timeLeftText(72 * HOUR, 0)).toBe('3 days')
  })

  it('knows when the time left next reads differently', () => {
    expect(nextTimeLeftChange(45 * MINUTE, 0)).toBe(MINUTE)
    expect(nextTimeLeftChange(45 * MINUTE, 20_000)).toBe(40_000)
    expect(nextTimeLeftChange(30_000, 0)).toBe(30_000)
    expect(nextTimeLeftChange(0, 10)).toBe(MINUTE)
  })

  it('counts what arrived', () => {
    expect(arrivedText(1)).toBe('1 thing arrived while Do not disturb was on.')
    expect(arrivedText(3)).toBe('3 things arrived while Do not disturb was on.')
  })
})
