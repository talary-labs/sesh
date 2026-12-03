import { describe, expect, it } from 'vitest'
import type { BookmarkItem, SeshBookmarks } from '../../../shared/bookmarks/types'
import { searchRows, type SearchRow } from './bookmark-search-rows'

function item(name: string, more: Partial<BookmarkItem> = {}): BookmarkItem {
  return {
    ref: { source: 'own', id: name },
    name,
    address: `https://example.com/${encodeURIComponent(name)}`,
    tags: [],
    blanks: [],
    places: [],
    lastValues: {},
    openedAt: 0,
    ...more,
  }
}

const data: SeshBookmarks = {
  sections: [
    {
      kind: 'folder',
      title: 'work',
      folder: 'C:/work',
      items: [item('Deskly ticket', { blanks: [{ name: 'ticket' }] })],
    },
    { kind: 'everywhere', title: 'Everywhere', items: [item('Notion home'), item('notion.so docs')] },
  ],
  favourites: {
    browser: 'edge',
    browserName: 'Edge',
    items: [item('notion.so calendar', { ref: { source: 'favourite', address: 'https://cal.notion.so/', name: 'x' } })],
  },
}

const describeRow = (row: SearchRow): string =>
  row.kind === 'address' ? `open ${row.address}` : `${row.section}: ${row.match.item.name}`

const rows = (query: string): string[] => searchRows(data, query).map(describeRow)

describe('searchRows', () => {
  it('offers to open a typed web address first, then the bookmarks and favourites that match it', () => {
    expect(rows('notion.so')).toEqual([
      'open https://notion.so/',
      'Everywhere: notion.so docs',
      'Edge favourites: notion.so calendar',
    ])
  })

  it('takes an address with a scheme, a path or a port', () => {
    expect(rows('https://dev.azure.com/my-org')[0]).toBe('open https://dev.azure.com/my-org')
    expect(rows('localhost:3000')[0]).toBe('open https://localhost:3000/')
  })

  it('searches bookmarks only when the text is words rather than an address', () => {
    expect(rows('ticket 4521')).toEqual(['work: Deskly ticket'])
    expect(rows('notion')).not.toContainEqual(expect.stringMatching(/^open /))
    expect(rows('javascript:alert(1)')).not.toContainEqual(expect.stringMatching(/^open /))
  })

  it('lists every bookmark of the sesh, and no favourites, before anything is typed', () => {
    expect(rows('')).toEqual(['work: Deskly ticket', 'Everywhere: Notion home', 'Everywhere: notion.so docs'])
  })

  it('puts a bookmark named exactly as typed before the typed address', () => {
    expect(rows('notion.so docs'.split(' ')[0] ?? '')).toContain('open https://notion.so/')
    const named: SeshBookmarks = {
      ...data,
      sections: [{ kind: 'everywhere', title: 'Everywhere', items: [item('Wiki.local'), item('wiki.local notes')] }],
    }
    expect(searchRows(named, 'wiki.local').map(describeRow)).toEqual([
      'Everywhere: Wiki.local',
      'open https://wiki.local/',
      'Everywhere: wiki.local notes',
    ])
  })

  it('offers a typed address while the bookmarks are still loading', () => {
    expect(searchRows(null, 'miro.com').map(describeRow)).toEqual(['open https://miro.com/'])
  })
})
