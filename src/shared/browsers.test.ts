import { describe, expect, it } from 'vitest'
import { browserByName, effectiveBrowser } from './browsers'

describe('effectiveBrowser', () => {
  it('takes the chosen browser when installed, else Edge, else the first installed', () => {
    expect(effectiveBrowser('chrome', ['edge', 'chrome'])).toBe('chrome')
    expect(effectiveBrowser('brave', ['edge', 'chrome'])).toBe('edge')
    expect(effectiveBrowser('brave', ['chrome', 'opera'])).toBe('chrome')
    expect(effectiveBrowser('edge', [])).toBeUndefined()
  })
})

describe('browserByName', () => {
  it('matches ids and aliases without case, and nothing else', () => {
    expect(browserByName(' Chrome ')).toBe('chrome')
    expect(browserByName('msedge')).toBe('edge')
    expect(browserByName('brave-browser')).toBe('brave')
    expect(browserByName('firefox')).toBeUndefined()
  })
})
