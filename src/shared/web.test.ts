import { describe, expect, it } from 'vitest'
import { browserWindowTitle } from './web'

describe('browserWindowTitle for Edge', () => {
  it("removes Edge's ending, with and without the zero-width space", () => {
    expect(browserWindowTitle('Ticket 4821 - Microsoft Edge', 'edge')).toBe('Ticket 4821')
    expect(browserWindowTitle('Ticket 4821 - Microsoft\u200b Edge', 'edge')).toBe('Ticket 4821')
  })

  it('removes a known profile name before the ending', () => {
    expect(
      browserWindowTitle('Boards and 3 more pages - Work - Microsoft\u200b Edge', 'edge', ['Profile 1', 'Work']),
    ).toBe('Boards and 3 more pages')
  })

  it('keeps " - " inside a title', () => {
    expect(browserWindowTitle('Ticket 4821 - Deskly - Microsoft Edge', 'edge')).toBe('Ticket 4821 - Deskly')
    expect(browserWindowTitle('Ticket 4821 - Deskly - Work - Microsoft Edge', 'edge', ['Work'])).toBe(
      'Ticket 4821 - Deskly',
    )
    expect(browserWindowTitle('Ticket 4821 - Deskly - Microsoft Edge', 'edge', ['Work'])).toBe('Ticket 4821 - Deskly')
  })

  it('keeps a title without the ending as it is', () => {
    expect(browserWindowTitle('  Notion  ', 'edge')).toBe('Notion')
  })
})

describe('browserWindowTitle for the other browsers', () => {
  it("removes each browser's own ending", () => {
    expect(browserWindowTitle('Ticket 4821 - Google Chrome', 'chrome')).toBe('Ticket 4821')
    expect(browserWindowTitle('Ticket 4821 - Brave', 'brave')).toBe('Ticket 4821')
    expect(browserWindowTitle('Ticket 4821 - Vivaldi', 'vivaldi')).toBe('Ticket 4821')
    expect(browserWindowTitle('Ticket 4821 - Opera', 'opera')).toBe('Ticket 4821')
  })

  it('removes a known profile name before or after the ending', () => {
    expect(browserWindowTitle('Boards - Work - Google Chrome', 'chrome', ['Work'])).toBe('Boards')
    expect(browserWindowTitle('Boards - Google Chrome - Work', 'chrome', ['Work'])).toBe('Boards')
  })

  it("keeps another browser's ending", () => {
    expect(browserWindowTitle('Ticket 4821 - Google Chrome', 'edge')).toBe('Ticket 4821 - Google Chrome')
    expect(browserWindowTitle('Ticket 4821 - Microsoft Edge', 'brave')).toBe('Ticket 4821 - Microsoft Edge')
  })
})
