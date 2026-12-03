import { describe, expect, it, vi } from 'vitest'
import type { BookmarkSuggestion } from '../../shared/bookmarks/suggestions'
import { useTempDir } from '../test/temp-dir'
import { BookmarkSuggestions } from './bookmark-suggestions'

const tempDir = useTempDir()
const ticket = (n: number): string => `https://example.deskly.com/a/tickets/${n}`

function setup(options: { dir?: string; covered?: string[] } = {}) {
  const state = { enabled: true, now: new Date(2026, 10, 13, 9) }
  const suggestions = new BookmarkSuggestions({
    userDataDir: options.dir ?? tempDir(),
    report: vi.fn(),
    enabled: () => state.enabled,
    isOpen: (seshId) => seshId !== 'closed',
    covered: (_seshId, address) => (options.covered ?? []).includes(address),
    now: () => state.now,
  })
  const changes: BookmarkSuggestion[][] = []
  suggestions.on('changed', (shown) => changes.push(shown))
  return { suggestions, state, changes }
}

describe('BookmarkSuggestions', () => {
  it("shows the agent's suggestion even with offers off, and saving it gives its bookmark to fill in", () => {
    const { suggestions, state } = setup()
    state.enabled = false
    suggestions.offerFromAgent('a', 'Booking review', 'https://stg.example.com/v/{id}/review')
    expect(suggestions.list()).toMatchObject([
      {
        seshId: 'a',
        from: 'agent',
        label: 'Booking review',
        plain: false,
        addresses: ['https://stg.example.com/v/{id}/review'],
      },
    ])
    const [offer] = suggestions.list()
    expect(suggestions.answer(offer?.id ?? '', 'save')).toEqual({
      name: 'Booking review',
      address: 'https://stg.example.com/v/{id}/review',
      tags: [],
      folders: [],
      pinned: false,
    })
  })

  it("turns the agent's suggestion down without declining any kind of page, and ignores one for a closed sesh", () => {
    const { suggestions } = setup()
    suggestions.offerFromAgent('closed', 'Dashboard', 'https://release.example.com/dashboard')
    expect(suggestions.list()).toEqual([])
    suggestions.offerFromAgent('a', 'Dashboard', 'https://release.example.com/dashboard')
    expect(suggestions.list()).toMatchObject([{ plain: true }])
    expect(suggestions.answer(suggestions.list()[0]?.id ?? '', 'never')).toBeUndefined()
    for (let i = 0; i < 3; i++) suggestions.noteOpen('a', 'https://release.example.com/dashboard')
    expect(suggestions.list()).toMatchObject([{ from: 'pages', plain: true }])
  })

  it('offers a smart address at the third page of the same kind in a day', () => {
    const { suggestions } = setup()
    suggestions.noteOpen('a', ticket(4521))
    suggestions.noteOpen('a', ticket(4533))
    expect(suggestions.list()).toEqual([])
    suggestions.noteOpen('b', ticket(4610))
    expect(suggestions.list()).toMatchObject([
      {
        seshId: 'b',
        label: 'example.deskly.com/a/tickets/...',
        plain: false,
        addresses: [ticket(4521), ticket(4533), ticket(4610)],
      },
    ])
    const [offer] = suggestions.list()
    expect(suggestions.answer(offer?.id ?? '', 'save')).toMatchObject({
      name: 'Deskly ticket',
      address: 'https://example.deskly.com/a/tickets/{ticket}',
    })
    expect(suggestions.list()).toEqual([])
  })

  it('offers a plain bookmark for the same page three times', () => {
    const { suggestions } = setup()
    for (let i = 0; i < 3; i++) suggestions.noteOpen('a', 'https://release.example.com/dashboard')
    expect(suggestions.list()).toMatchObject([{ plain: true, label: 'https://release.example.com/dashboard' }])
  })

  it('offers each kind of page once a day, and starts counting again the next day', () => {
    const { suggestions, state } = setup()
    for (const n of [1, 2, 3]) suggestions.noteOpen('a', ticket(10 + n))
    const [offer] = suggestions.list()
    suggestions.answer(offer?.id ?? '', 'later')
    for (const n of [4, 5, 6]) suggestions.noteOpen('a', ticket(10 + n))
    expect(suggestions.list()).toEqual([])
    state.now = new Date(2026, 10, 14, 9)
    suggestions.noteOpen('a', ticket(20))
    suggestions.noteOpen('a', ticket(21))
    expect(suggestions.list()).toEqual([])
    suggestions.noteOpen('a', ticket(22))
    expect(suggestions.list()).toHaveLength(1)
  })

  it('never offers a declined kind again, also after a restart', () => {
    const dir = tempDir()
    const first = setup({ dir })
    for (const n of [1, 2, 3]) first.suggestions.noteOpen('a', ticket(10 + n))
    first.suggestions.answer(first.suggestions.list()[0]?.id ?? '', 'never')
    const again = setup({ dir })
    for (const n of [1, 2, 3]) again.suggestions.noteOpen('a', ticket(10 + n))
    expect(again.suggestions.list()).toEqual([])
  })

  it('counts nothing when turned off, for pages a bookmark covers, or for addresses with a secret', () => {
    const { suggestions, state } = setup({ covered: [ticket(1), ticket(2), ticket(3)] })
    for (const n of [1, 2, 3]) suggestions.noteOpen('a', ticket(n))
    for (let i = 0; i < 3; i++) suggestions.noteOpen('a', `https://e.com/r?access_token=t${i}`)
    state.enabled = false
    for (const n of [10, 11, 12]) suggestions.noteOpen('a', ticket(n))
    expect(suggestions.list()).toEqual([])
  })

  it('keeps one offer per sesh, and drops those of closed seshes or all when cleared', () => {
    const { suggestions } = setup()
    for (const n of [1, 2, 3]) suggestions.noteOpen('a', ticket(10 + n))
    for (const n of [1, 2, 3]) suggestions.noteOpen('a', `https://dev.azure.com/o/p/_workitems/edit/${10 + n}`)
    expect(suggestions.list().map(({ label }) => label)).toEqual(['dev.azure.com/o/p/_workitems/edit/...'])
    for (const n of [4, 5, 6]) suggestions.noteOpen('b', `https://miro.com/app/board/${100 + n}/`)
    suggestions.keepOnly(['b'])
    expect(suggestions.list().map(({ seshId }) => seshId)).toEqual(['b'])
    suggestions.clear()
    expect(suggestions.list()).toEqual([])
  })

  it('offers nothing for a closed sesh, for pages that differ only in their fragment, or with a random path token', () => {
    const { suggestions } = setup()
    for (const n of [1, 2, 3]) suggestions.noteOpen('closed', ticket(10 + n))
    for (const tab of ['a', 'b', 'c']) suggestions.noteOpen('a', `https://e.com/report#${tab}`)
    for (const n of [1, 2, 3]) suggestions.noteOpen('a', `https://e.com/share/AbC123dEf456GhI789jKl012MnO345pQr67${n}`)
    expect(suggestions.list()).toEqual([])
  })

  it('offers a plain bookmark of a page with its fragment', () => {
    const { suggestions } = setup()
    for (let i = 0; i < 3; i++) suggestions.noteOpen('a', 'https://e.com/report#notes')
    const [offer] = suggestions.list()
    expect(offer).toMatchObject({ plain: true })
    expect(suggestions.answer(offer?.id ?? '', 'save')?.address).toBe('https://e.com/report#notes')
  })
})
