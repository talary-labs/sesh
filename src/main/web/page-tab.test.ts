import { describe, expect, it } from 'vitest'
import { choosePageTab } from './page-tab'

describe('choosePageTab', () => {
  it('closes the whole window when the page is its only tab, whatever its name', () => {
    expect(choosePageTab(['Something else'], 'Board')).toBe('window')
  })

  it('picks the one tab named after the page, ignoring case and a state Chromium adds', () => {
    expect(choosePageTab(['Inbox', 'board 7', 'News'], 'Board 7')).toBe(1)
    expect(choosePageTab(['Inbox', 'Board 7 - Audio playing'], 'Board 7')).toBe(1)
    expect(choosePageTab(['Board 7 - Memory usage - 20.3 MB', 'Inbox'], 'Board 7')).toBe(0)
  })

  it('keeps a title that has " - " in it whole', () => {
    expect(choosePageTab(['Ticket 4821 - Deskly', 'Ticket 4821'], 'Ticket 4821 - Deskly')).toBe(0)
    expect(choosePageTab(['Ticket 4821 - Deskly - Memory usage - 20 MB', 'Inbox'], 'Ticket 4821 - Deskly')).toBe(0)
  })

  it('reads a window titled after its tab and how many more pages it has, in any language', () => {
    expect(choosePageTab(['Inbox', 'Boards'], 'Boards and 1 more page')).toBe(1)
    expect(choosePageTab(['Boards - Memory usage - 20.3 MB', 'Inbox', 'News'], 'Boards and 2 more pages')).toBe(0)
    expect(choosePageTab(['Inbox', 'Boards'], 'Boards und 1 weitere Seite')).toBe(1)
    expect(choosePageTab(['Board', 'Inbox'], 'Boards and 1 more page')).toBeUndefined()
    expect(choosePageTab(['Boards', 'Boards'], 'Boards and 1 more page')).toBeUndefined()
  })

  it('picks nothing when no tab, or more than one, is named after the page', () => {
    expect(choosePageTab(['Inbox', 'News'], 'Board 7')).toBeUndefined()
    expect(choosePageTab(['Board 7', 'Board 7'], 'Board 7')).toBeUndefined()
    expect(choosePageTab(['Board 70', 'Inbox'], 'Board 7')).toBeUndefined()
    expect(choosePageTab(['', 'Inbox'], '')).toBeUndefined()
  })

  it('picks nothing when the window has no tabs to read', () => {
    expect(choosePageTab([], 'Board 7')).toBeUndefined()
  })
})
