import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, settingsChanges, waitLimitMs, WAIT_LIMITS } from './settings'

describe('settingsChanges', () => {
  it('holds only the settings that differ', () => {
    const after = { ...DEFAULT_SETTINGS, fontSize: 18, suggestBookmarks: false }
    expect(settingsChanges(DEFAULT_SETTINGS, after)).toEqual({ fontSize: 18, suggestBookmarks: false })
    expect(settingsChanges(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS })).toEqual({})
  })
})

describe('waitLimitMs', () => {
  it('reads each choice as minutes or hours', () => {
    expect(WAIT_LIMITS.map(waitLimitMs)).toEqual([30, 60, 120, 240, 480, 720].map((minutes) => minutes * 60_000))
    expect(DEFAULT_SETTINGS.longestWait).toBe('2h')
  })
})
