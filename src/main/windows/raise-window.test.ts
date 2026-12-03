import { describe, expect, it, vi } from 'vitest'
import { raiseWindow, type RaisableWindow } from './raise-window'

function minimisedWindow({ showInactiveRestores }: { showInactiveRestores: boolean }) {
  let minimised = true
  const window = {
    isMinimized: () => minimised,
    restore: vi.fn(() => (minimised = false)),
    focus: vi.fn(),
    showInactive: vi.fn(() => {
      if (showInactiveRestores) minimised = false
    }),
    moveTop: vi.fn(),
  } satisfies RaisableWindow
  return window
}

describe('raiseWindow', () => {
  it('restores and activates a window that takes the keyboard', () => {
    const window = minimisedWindow({ showInactiveRestores: true })
    raiseWindow(window, true)
    expect(window.restore).toHaveBeenCalled()
    expect(window.focus).toHaveBeenCalled()
  })

  it('brings a window to the front without activating it where the system allows', () => {
    const window = minimisedWindow({ showInactiveRestores: true })
    raiseWindow(window, false)
    expect(window.restore).not.toHaveBeenCalled()
    expect(window.focus).not.toHaveBeenCalled()
    expect(window.moveTop).toHaveBeenCalled()
  })

  it('restores a minimised window the usual way where showing it inactive does not', () => {
    const window = minimisedWindow({ showInactiveRestores: false })
    raiseWindow(window, false)
    expect(window.isMinimized()).toBe(false)
    expect(window.focus).not.toHaveBeenCalled()
  })
})
