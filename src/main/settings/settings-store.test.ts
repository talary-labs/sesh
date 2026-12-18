import { chmodSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { useTempDir } from '../test/temp-dir'
import { SettingsStore } from './settings-store'

const tempDir = useTempDir()

function store(report = vi.fn()): SettingsStore {
  return new SettingsStore(tempDir(), report)
}

const settingsFile = (): string => path.join(tempDir(), 'settings.json')

describe('SettingsStore', () => {
  it('starts with the defaults when there is no file', () => {
    expect(store().get()).toEqual(DEFAULT_SETTINGS)
  })

  it('says whether quiet mode was on in settings an older sesh saved, and no longer keeps it', () => {
    expect(store().quietModeWasOn).toBe(false)
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { fontSize: 18, quietNotifications: true } }))
    const settings = store()
    expect(settings.quietModeWasOn).toBe(true)
    expect(settings.get()).toEqual({ ...DEFAULT_SETTINGS, fontSize: 18 })
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { quietNotifications: false } }))
    expect(store().quietModeWasOn).toBe(false)
  })

  it('keeps changes for next time and announces them', () => {
    const settings = store()
    const listener = vi.fn()
    settings.on('changed', listener)
    settings.update({ fontSize: 18, fontFamily: 'Fira Code' })
    expect(listener).toHaveBeenCalledWith({ ...DEFAULT_SETTINGS, fontSize: 18, fontFamily: 'Fira Code' })
    expect(store().get()).toEqual({ ...DEFAULT_SETTINGS, fontSize: 18, fontFamily: 'Fira Code' })
  })

  it('writes atomically, leaving no temp file behind', () => {
    store().update({ fontSize: 16 })
    expect(readdirSync(tempDir())).toEqual(['settings.json'])
    expect(JSON.parse(readFileSync(settingsFile(), 'utf8'))).toMatchObject({ version: 1 })
  })

  it('keeps sizes within limits and falls back to the default font when cleared', () => {
    const settings = store()
    expect(settings.update({ fontSize: 400 }).fontSize).toBe(32)
    expect(settings.update({ fontSize: 2 }).fontSize).toBe(8)
    expect(settings.update({ fontFamily: '  ' }).fontFamily).toBe(DEFAULT_SETTINGS.fontFamily)
  })

  it('zooms from the current size and saves once the zooming stops', () => {
    vi.useFakeTimers()
    try {
      const settings = store()
      settings.zoom(1)
      settings.zoom(1)
      expect(settings.get().fontSize).toBe(16)
      expect(existsSync(settingsFile())).toBe(false)
      vi.runAllTimers()
      expect(store().get().fontSize).toBe(16)
      settings.zoom(0)
      settings.flush()
      expect(store().get().fontSize).toBe(DEFAULT_SETTINGS.fontSize)
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the longest wait, and takes the default for one it does not know', () => {
    expect(store().get().longestWait).toBe('2h')
    store().update({ longestWait: '8h' })
    expect(store().get().longestWait).toBe('8h')
    expect(store().update({ longestWait: '3h' as never }).longestWait).toBe('2h')
  })

  it("minimises other seshes' web windows unless turned off, and keeps the choice", () => {
    expect(store().get().stepBackOtherWebWindows).toBe(true)
    store().update({ stepBackOtherWebWindows: false })
    expect(store().get().stepBackOtherWebWindows).toBe(false)
  })

  it('restores open seshes unless turned off, also when read from a file written before the setting', () => {
    expect(store().get().restoreOnStart).toBe(true)
    store().update({ restoreOnStart: false })
    expect(store().get().restoreOnStart).toBe(false)
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { fontSize: 14 } }))
    expect(store().get().restoreOnStart).toBe(true)
  })

  it('lets sesh choose the shell until the user does, and keeps the choice', () => {
    expect(store().get().defaultShell).toBe('')
    store().update({ defaultShell: 'git-bash' })
    expect(store().get().defaultShell).toBe('git-bash')
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { defaultShell: 7 } }))
    expect(store().get().defaultShell).toBe('')
  })

  it('reads a file written before the web windows setting with it turned on', () => {
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { fontSize: 16, fontFamily: 'Fira Code' } }))
    expect(store().get()).toEqual({ ...DEFAULT_SETTINGS, fontSize: 16, fontFamily: 'Fira Code' })
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { stepBackOtherWebWindows: 'no' } }))
    expect(store().get().stepBackOtherWebWindows).toBe(true)
  })

  it('keeps the choice for pages the agent opens, and reads older or broken files as always', () => {
    expect(store().get().agentPages).toBe('always')
    store().update({ agentPages: 'ask' })
    expect(store().get().agentPages).toBe('ask')
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { agentPages: 'sometimes' } }))
    expect(store().get().agentPages).toBe('always')
  })

  it('keeps the browser for web pages, and reads older or broken files as Edge', () => {
    expect(store().get().webBrowser).toBe('edge')
    store().update({ webBrowser: 'vivaldi' })
    expect(store().get().webBrowser).toBe('vivaldi')
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { webBrowser: 'firefox' } }))
    expect(store().get().webBrowser).toBe('edge')
  })

  it('keeps whether to suggest bookmarks, on unless turned off', () => {
    expect(store().get().suggestBookmarks).toBe(true)
    store().update({ suggestBookmarks: false })
    expect(store().get().suggestBookmarks).toBe(false)
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { suggestBookmarks: 'no' } }))
    expect(store().get().suggestBookmarks).toBe(true)
  })

  it('keeps whether the Conversations panel groups by folder, which it does out of the box', () => {
    expect(store().get().groupConversationsByFolder).toBe(true)
    store().update({ groupConversationsByFolder: false })
    expect(store().get().groupConversationsByFolder).toBe(false)
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { groupConversationsByFolder: 'no' } }))
    expect(store().get().groupConversationsByFolder).toBe(true)
  })

  it('keeps whether the Active section is grouped by folder, off unless turned on', () => {
    expect(store().get().groupActiveByFolder).toBe(false)
    store().update({ groupActiveByFolder: true })
    expect(store().get().groupActiveByFolder).toBe(true)
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { groupActiveByFolder: 'yes' } }))
    expect(store().get().groupActiveByFolder).toBe(false)
  })

  it('keeps the choice for Markdown files the agent opens apart from pages, and reads older files as always', () => {
    expect(store().get().agentMarkdown).toBe('always')
    store().update({ agentPages: 'never', agentMarkdown: 'ask' })
    expect(store().get()).toMatchObject({ agentPages: 'never', agentMarkdown: 'ask' })
    writeFileSync(settingsFile(), JSON.stringify({ version: 1, settings: { agentPages: 'ask' } }))
    expect(store().get().agentMarkdown).toBe('always')
  })

  it('sets an unreadable file aside, starts with the defaults and says so', () => {
    writeFileSync(settingsFile(), '{ not json')
    const report = vi.fn()
    expect(store(report).get()).toEqual(DEFAULT_SETTINGS)
    expect(existsSync(settingsFile())).toBe(false)
    expect(readdirSync(tempDir()).some((name) => name.startsWith('settings.json.unreadable-'))).toBe(true)
    expect(report).toHaveBeenCalledWith(expect.stringContaining('could not be read'))
  })

  it('never overwrites settings saved by a newer sesh', () => {
    const newer = JSON.stringify({ version: 2, settings: { fontSize: 20, theme: 'light' } })
    writeFileSync(settingsFile(), newer)
    const report = vi.fn()
    const settings = store(report)
    expect(settings.get()).toEqual(DEFAULT_SETTINGS)
    expect(report).toHaveBeenCalledWith(expect.stringContaining('newer version of sesh'))
    settings.update({ fontSize: 18 })
    expect(readFileSync(settingsFile(), 'utf8')).toBe(newer)
  })

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    'reports a failed save instead of throwing',
    () => {
      const report = vi.fn()
      const settings = store(report)
      chmodSync(tempDir(), 0o500)
      try {
        expect(() => settings.update({ fontSize: 18 })).not.toThrow()
        expect(report).toHaveBeenCalledWith(expect.stringContaining('could not be saved'))
      } finally {
        chmodSync(tempDir(), 0o700)
      }
    },
  )
})
