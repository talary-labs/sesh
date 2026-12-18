import { describe, expect, it } from 'vitest'
import type { KeyInput } from './key-input'
import { SHORTCUTS, shortcutFor, shortcutKey } from './shortcuts'

function key(init: Partial<KeyInput> & Pick<KeyInput, 'key'>): KeyInput {
  return { code: '', ctrlKey: false, shiftKey: false, altKey: false, metaKey: false, ...init }
}

describe('shortcuts', () => {
  it('maps the app shortcuts', () => {
    expect(shortcutFor(key({ key: 'T', code: 'KeyT', ctrlKey: true, shiftKey: true }))).toBe('new-sesh')
    expect(shortcutFor(key({ key: 'W', code: 'KeyW', ctrlKey: true, shiftKey: true }))).toBe('close-sesh')
    expect(shortcutFor(key({ key: 'P', code: 'KeyP', ctrlKey: true, shiftKey: true }))).toBe('pages')
    expect(shortcutFor(key({ key: 'Tab', ctrlKey: true }))).toBe('next-sesh')
    expect(shortcutFor(key({ key: 'Tab', ctrlKey: true, shiftKey: true }))).toBe('previous-sesh')
    expect(shortcutFor(key({ key: 'PageDown', ctrlKey: true }))).toBe('next-sesh')
    expect(shortcutFor(key({ key: 'PageUp', ctrlKey: true }))).toBe('previous-sesh')
    expect(shortcutFor(key({ key: '=', code: 'Equal', ctrlKey: true }))).toBe('zoom-in')
    expect(shortcutFor(key({ key: '+', code: 'Equal', ctrlKey: true, shiftKey: true }))).toBe('zoom-in')
    expect(shortcutFor(key({ key: '+', code: 'NumpadAdd', ctrlKey: true }))).toBe('zoom-in')
    expect(shortcutFor(key({ key: '-', code: 'Minus', ctrlKey: true }))).toBe('zoom-out')
    expect(shortcutFor(key({ key: '-', code: 'NumpadSubtract', ctrlKey: true }))).toBe('zoom-out')
    expect(shortcutFor(key({ key: '0', code: 'Digit0', ctrlKey: true }))).toBe('zoom-reset')
    expect(shortcutFor(key({ key: ',', code: 'Comma', ctrlKey: true }))).toBe('settings')
    expect(shortcutFor(key({ key: 'F1' }))).toBe('help')
    expect(shortcutFor(key({ key: 'F', code: 'KeyF', ctrlKey: true, shiftKey: true }))).toBe('search-list')
    expect(shortcutFor(key({ key: 'B', code: 'KeyB', ctrlKey: true, shiftKey: true }))).toBe('toggle-list')
    expect(shortcutFor(key({ key: 'L', code: 'KeyL', ctrlKey: true, shiftKey: true }))).toBe('toggle-list-collapsed')
    expect(shortcutFor(key({ key: 'D', code: 'KeyD', ctrlKey: true, shiftKey: true }))).toBe('float-sesh')
    expect(shortcutFor(key({ key: 'O', code: 'KeyO', ctrlKey: true, shiftKey: true }))).toBe('open-web-page')
    expect(shortcutFor(key({ key: '~', code: 'Backquote', ctrlKey: true, shiftKey: true }))).toBe('new-terminal')
    expect(shortcutFor(key({ key: 'M', code: 'KeyM', ctrlKey: true, shiftKey: true }))).toBe('new-markdown')
    expect(shortcutFor(key({ key: 'K', code: 'KeyK', ctrlKey: true, shiftKey: true }))).toBe('open-web-page')
    expect(shortcutFor(key({ key: 'PageDown', ctrlKey: true, altKey: true }))).toBe('next-tab')
    expect(shortcutFor(key({ key: 'PageUp', ctrlKey: true, altKey: true }))).toBe('previous-tab')
  })

  it('works by key position on other keyboard layouts, such as French AZERTY', () => {
    expect(shortcutFor(key({ key: 'à', code: 'Digit0', ctrlKey: true }))).toBe('zoom-reset')
    expect(shortcutFor(key({ key: '=', code: 'Equal', ctrlKey: true }))).toBe('zoom-in')
    expect(shortcutFor(key({ key: ')', code: 'Minus', ctrlKey: true }))).toBe('zoom-out')
    expect(shortcutFor(key({ key: ';', code: 'Comma', ctrlKey: true }))).toBe('settings')
  })

  it('leaves the keys the agent uses alone', () => {
    // Ctrl+P is the shell's "previous command"; only Ctrl+Shift+P is sesh's.
    expect(shortcutFor(key({ key: 'p', code: 'KeyP', ctrlKey: true }))).toBeUndefined()
    const agentKeys: KeyInput[] = [
      key({ key: 't', code: 'KeyT', ctrlKey: true }),
      key({ key: 'r', code: 'KeyR', ctrlKey: true }),
      key({ key: 'o', code: 'KeyO', ctrlKey: true }),
      key({ key: 'w', code: 'KeyW', ctrlKey: true }),
      key({ key: 'b', code: 'KeyB', ctrlKey: true }),
      key({ key: 'f', code: 'KeyF', ctrlKey: true }),
      key({ key: 'd', code: 'KeyD', ctrlKey: true }),
      key({ key: 'c', code: 'KeyC', ctrlKey: true }),
      key({ key: 'm', code: 'KeyM', ctrlKey: true }),
      key({ key: '_', code: 'Minus', ctrlKey: true, shiftKey: true }),
      key({ key: 'Escape' }),
      key({ key: 'Tab' }),
      key({ key: 'Tab', shiftKey: true }),
      key({ key: 'Enter', shiftKey: true }),
      key({ key: 'ArrowUp' }),
    ]
    for (const event of agentKeys) expect(shortcutFor(event), JSON.stringify(event)).toBeUndefined()
  })

  it('has a key to show in every tooltip', () => {
    for (const shortcut of SHORTCUTS) expect(shortcutKey(shortcut.action)).not.toBe('')
  })
})
