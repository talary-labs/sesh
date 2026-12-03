import { describe, expect, it, vi } from 'vitest'
import { focusTab, registerTabFocus } from './focus-registry'

describe('focus registry', () => {
  it('focuses the registered tab, until it is removed', () => {
    const focus = vi.fn()
    const remove = registerTabFocus('s1', focus)
    focusTab('s1')
    focusTab('other')
    expect(focus).toHaveBeenCalledTimes(1)
    remove()
    focusTab('s1')
    expect(focus).toHaveBeenCalledTimes(1)
  })

  it('keeps a newer registration when an older one is removed', () => {
    const older = vi.fn()
    const newer = vi.fn()
    const removeOlder = registerTabFocus('s1', older)
    registerTabFocus('s1', newer)
    removeOlder()
    focusTab('s1')
    expect(newer).toHaveBeenCalled()
    expect(older).not.toHaveBeenCalled()
  })
})
