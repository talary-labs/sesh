import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, settingsChanges } from './settings'

describe('settingsChanges', () => {
  it('holds only the settings that differ', () => {
    const after = { ...DEFAULT_SETTINGS, fontSize: 18, suggestBookmarks: false }
    expect(settingsChanges(DEFAULT_SETTINGS, after)).toEqual({ fontSize: 18, suggestBookmarks: false })
    expect(settingsChanges(DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS })).toEqual({})
  })
})
