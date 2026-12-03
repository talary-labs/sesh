import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ExtensionStatus } from '../../../shared/extension'
import { ExtensionStatusRows, extensionBrowsers } from './ExtensionSection'

/** The rows' text, one line per browser. */
function rowsText(status: ExtensionStatus | null): string[] {
  const html = renderToStaticMarkup(createElement(ExtensionStatusRows, { browsers: ['edge', 'chrome'], status }))
  return [...html.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map(([, row]) => (row ?? '').replace(/<[^>]+>/g, ''))
}

describe('extensionBrowsers', () => {
  it('lists Edge and Chrome where installed, with any other browser the extension is connected in', () => {
    expect(extensionBrowsers(['chrome', 'brave', 'edge'], [])).toEqual(['edge', 'chrome'])
    expect(extensionBrowsers(['chrome'], ['edge'])).toEqual(['chrome', 'edge'])
    expect(extensionBrowsers(['brave'], [])).toEqual(['edge'])
  })
})

describe('ExtensionStatusRows', () => {
  it('shows each browser with its status in words, and where to turn the extension on when it is off', () => {
    expect(rowsText({ connected: ['edge'], folder: 'x' })).toEqual([
      'Microsoft EdgeConnected',
      'Google ChromeNot connectedTurn the extension on in chrome://extensions',
    ])
    expect(rowsText(null)).toEqual(['Microsoft EdgeChecking...', 'Google ChromeChecking...'])
  })

  it('is one live region for the whole list', () => {
    const html = renderToStaticMarkup(
      createElement(ExtensionStatusRows, { browsers: ['edge'], status: { connected: [], folder: 'x' } }),
    )
    expect(html.match(/role="status"/g)).toHaveLength(1)
  })
})
