import { describe, expect, it } from 'vitest'
import { AGENT_INSTRUCTIONS, bookmarkInstructions, browserInstructions, MAX_NAMED_BOOKMARKS } from './instructions'

describe('bookmarkInstructions', () => {
  it('tells the agent how to list and open bookmarks, and names those for the folder', () => {
    const text = bookmarkInstructions(['Deskly ticket', 'Release dashboard'])
    expect(text).toContain('sesh-open --bookmark "<name>" [values]')
    expect(text).toContain('sesh-open --bookmarks --favourites [words]')
    expect(text).toContain('You cannot add or change bookmarks yourself')
    expect(text).toContain('sesh-open --suggest-bookmark')
    expect(text).toContain('Bookmarks for this folder: Deskly ticket, Release dashboard.')
  })

  it('names the first ones and counts the rest', () => {
    const names = Array.from({ length: MAX_NAMED_BOOKMARKS + 2 }, (_, i) => `B${i}`)
    expect(bookmarkInstructions(names)).toContain(`B${MAX_NAMED_BOOKMARKS - 1}, and 2 more.`)
    expect(bookmarkInstructions([])).toContain('None apply to this folder yet.')
  })
})

describe('browserInstructions', () => {
  it('tells the agent how to name a browser and which browsers are installed', () => {
    const text = browserInstructions(['edge', 'chrome'])
    expect(text).toContain('sesh-open --browser <name> <address>')
    expect(text).toContain('Browsers on this computer: edge, chrome.')
    expect(browserInstructions(['brave'])).toContain('Browsers on this computer: brave.')
    expect(browserInstructions([])).toContain('Browsers on this computer: none found.')
  })
})

describe('AGENT_INSTRUCTIONS', () => {
  it('tells the agent to declare a wait for work outside this computer, and to end it', () => {
    expect(AGENT_INSTRUCTIONS).toContain('sesh-wait <time> "<what>"')
    expect(AGENT_INSTRUCTIONS).toContain('doubled')
    expect(AGENT_INSTRUCTIONS).toContain('sesh-wait --done')
  })
})
