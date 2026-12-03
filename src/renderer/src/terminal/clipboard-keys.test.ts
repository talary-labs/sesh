import { describe, expect, it } from 'vitest'
import type { KeyInput } from '../key-input'
import { clipboardKeyAction } from './clipboard-keys'

function ctrlKey(code: string, shiftKey = false): KeyInput {
  return { key: code.slice(3).toLowerCase(), code, ctrlKey: true, shiftKey, altKey: false, metaKey: false }
}

describe('clipboardKeyAction', () => {
  it('copies with Ctrl+C only when text is selected', () => {
    expect(clipboardKeyAction(ctrlKey('KeyC'), true)).toBe('copy')
    expect(clipboardKeyAction(ctrlKey('KeyC'), false)).toBeNull()
  })

  it('always treats Ctrl+Shift+C as copy, never as an interrupt', () => {
    expect(clipboardKeyAction(ctrlKey('KeyC', true), true)).toBe('copy')
    expect(clipboardKeyAction(ctrlKey('KeyC', true), false)).toBe('ignore')
  })

  it('pastes with Ctrl+V and Ctrl+Shift+V', () => {
    expect(clipboardKeyAction(ctrlKey('KeyV'), false)).toBe('paste')
    expect(clipboardKeyAction(ctrlKey('KeyV', true), true)).toBe('paste')
  })

  it('knows Ctrl+V and Ctrl+C by their virtual key when a tool sends them with no code, on any layout', () => {
    const sent = (key: string, keyCode: number): KeyInput => ({ ...ctrlKey('KeyV'), code: '', key, keyCode })
    expect(clipboardKeyAction(sent('v', 86), false)).toBe('paste')
    expect(clipboardKeyAction(sent('м', 86), false)).toBe('paste')
    expect(clipboardKeyAction(sent('c', 67), true)).toBe('copy')
    expect(clipboardKeyAction(sent('x', 88), true)).toBeNull()
    expect(clipboardKeyAction({ ...sent('v', 86), keyCode: undefined }, false)).toBeNull()
  })

  it('goes by where the key is when the code is there', () => {
    expect(clipboardKeyAction({ ...ctrlKey('KeyB'), key: 'v', keyCode: 86 }, false)).toBeNull()
  })

  it('leaves other keys to the terminal', () => {
    expect(clipboardKeyAction(ctrlKey('KeyX'), true)).toBeNull()
    expect(clipboardKeyAction({ ...ctrlKey('KeyC'), altKey: true }, true)).toBeNull()
    expect(clipboardKeyAction({ ...ctrlKey('KeyC'), ctrlKey: false }, true)).toBeNull()
  })
})
