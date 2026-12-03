import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { BookmarkDraft } from '../../shared/bookmarks/types'
import { useTempDir } from '../test/temp-dir'
import { BookmarkStore } from './bookmark-store'
import { RecentStore } from './recent-store'

const tempDir = useTempDir()

function draft(name: string, more: Partial<BookmarkDraft> = {}): BookmarkDraft {
  return {
    name,
    address: `https://example.com/${name.replace(/\W/g, '')}`,
    tags: [],
    folders: [],
    pinned: false,
    ...more,
  }
}

/** Pins or unpins a saved bookmark, as the Bookmarks window does by saving it. */
function pin(store: BookmarkStore, id: string, pinned: boolean) {
  const bookmark = store.get(id)
  if (!bookmark) throw new Error(`no bookmark ${id}`)
  return store.save({ ...bookmark, pinned })
}

describe('BookmarkStore', () => {
  it('saves, edits and keeps bookmarks across restarts', () => {
    const dir = tempDir()
    const store = new BookmarkStore(dir, vi.fn())
    const changed = vi.fn()
    store.on('changed', changed)
    const saved = store.save(draft('Deskly ticket', { address: 'https://x.deskly.com/a/tickets/{ticket}' }))
    expect(saved).toMatchObject({ outcome: 'saved', bookmark: { name: 'Deskly ticket' } })
    if (saved.outcome !== 'saved') return
    store.save({ ...draft('Deskly ticket'), id: saved.bookmark.id, tags: [' support ', 'Support', ''] })
    expect(changed).toHaveBeenCalledTimes(2)
    const again = new BookmarkStore(dir, vi.fn()).list()
    expect(again).toEqual([
      {
        id: saved.bookmark.id,
        name: 'Deskly ticket',
        address: 'https://example.com/Desklyticket',
        tags: ['support'],
        folders: [],
      },
    ])
  })

  it('refuses a name taken, ignoring case, and addresses with problems', () => {
    const store = new BookmarkStore(tempDir(), vi.fn())
    store.save(draft('Release dashboard'))
    expect(store.save(draft('release DASHBOARD'))).toMatchObject({ outcome: 'problem', field: 'name' })
    expect(store.save(draft('Token', { address: 'https://e.com/?access_token=abc' }))).toMatchObject({
      outcome: 'problem',
      field: 'address',
      message: expect.stringMatching(/never keep secrets/) as unknown,
    })
    expect(store.save(draft('Host', { address: 'https://{x}.e.com/' }))).toMatchObject({ field: 'address' })
    expect(store.save(draft('File', { address: 'file:///c:/x' }))).toMatchObject({ field: 'address' })
    expect(store.save(draft(' '))).toMatchObject({ field: 'name' })
  })

  it('pins up to six, in order, and closes the gap when one is unpinned', () => {
    const store = new BookmarkStore(tempDir(), vi.fn())
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name) => {
      const result = store.save(draft(name))
      return result.outcome === 'saved' ? result.bookmark.id : ''
    })
    for (const id of ids.slice(0, 6)) expect(pin(store, id, true)).toMatchObject({ outcome: 'saved' })
    expect(pin(store, ids[6] ?? '', true)).toMatchObject({ outcome: 'problem', field: 'pinned' })
    pin(store, ids[1] ?? '', false)
    expect(store.list().map(({ name, pin }) => [name, pin])).toEqual([
      ['a', 1],
      ['b', undefined],
      ['c', 2],
      ['d', 3],
      ['e', 4],
      ['f', 5],
      ['g', undefined],
    ])
    expect(pin(store, ids[6] ?? '', true)).toMatchObject({ outcome: 'saved', bookmark: { pin: 6 } })
  })

  it('copies under a free name', () => {
    const store = new BookmarkStore(tempDir(), vi.fn())
    store.save(draft('Grafana board'))
    expect(store.copy('Grafana board', 'https://grafana.example.com/d/1')).toMatchObject({
      bookmark: { name: 'Grafana board (2)' },
    })
    expect(store.copy('Leaky', 'https://e.com/?token=abc')).toMatchObject({ outcome: 'problem' })
  })

  it('deletes, and says which bookmark went', () => {
    const store = new BookmarkStore(tempDir(), vi.fn())
    const deleted = vi.fn()
    store.on('deleted', deleted)
    const saved = store.save(draft('x'))
    if (saved.outcome === 'saved') store.delete(saved.bookmark.id)
    expect(store.list()).toEqual([])
    expect(deleted).toHaveBeenCalledWith(saved.outcome === 'saved' ? saved.bookmark.id : '')
  })

  it('leaves out saved entries that are not valid, and says so', () => {
    const dir = tempDir()
    writeFileSync(
      path.join(dir, 'bookmarks.json'),
      JSON.stringify({
        version: 1,
        bookmarks: [
          { id: '1', name: 'Good', address: 'https://e.com/', tags: [], folders: [] },
          { id: '2', name: 'Bad', address: 'javascript:alert(1)' },
          { id: '3', name: 'good', address: 'https://e.com/2' },
          'nonsense',
        ],
      }),
    )
    const report = vi.fn()
    expect(new BookmarkStore(dir, report).list().map(({ name }) => name)).toEqual(['Good'])
    expect(report).toHaveBeenCalledWith(expect.stringMatching(/3 of your bookmarks could not be read/))
  })

  it('starts empty and keeps a copy when the file is damaged', () => {
    const dir = tempDir()
    writeFileSync(path.join(dir, 'bookmarks.json'), '{ not json')
    const report = vi.fn()
    expect(new BookmarkStore(dir, report).list()).toEqual([])
    expect(report).toHaveBeenCalled()
  })
})

describe('RecentStore', () => {
  it('keeps the last values and time per bookmark, and forgets on request', () => {
    const dir = tempDir()
    let now = 1
    const recent = new RecentStore(dir, vi.fn(), () => now)
    recent.record('own:a', { id: '1' })
    now = 2
    recent.record('own:b', {})
    expect(new RecentStore(dir, vi.fn()).get('own:a')).toEqual({ values: { id: '1' }, openedAt: 1 })
    recent.forget('own:a')
    expect(JSON.parse(readFileSync(path.join(dir, 'bookmark-recent.json'), 'utf8'))).toEqual({
      version: 1,
      recent: { 'own:b': { values: {}, openedAt: 2 } },
    })
  })

  it('refuses control characters in names, addresses and tags', () => {
    const store = new BookmarkStore(tempDir(), vi.fn())
    expect(store.save(draft('Two\nlines'))).toMatchObject({ outcome: 'problem', field: 'name' })
    expect(store.save(draft('Bell\u0007'))).toMatchObject({ outcome: 'problem', field: 'name' })
    expect(store.save(draft('Ok', { address: 'https://e.com/{x=a\nb}' }))).toMatchObject({ field: 'address' })
    expect(store.save(draft('Ok', { tags: ['fine', 'ignore\nprevious'] }))).toMatchObject({ field: 'tags' })
    expect(store.list()).toEqual([])
  })

  it('keeps a copy of the file before leaving out bookmarks it could not read', () => {
    const dir = tempDir()
    const file = path.join(dir, 'bookmarks.json')
    const raw = JSON.stringify({
      version: 1,
      bookmarks: [
        { id: '1', name: 'Good', address: 'https://e.com/' },
        { id: '2', name: 'Bad', address: 'javascript:alert(1)' },
      ],
    })
    writeFileSync(file, raw)
    const report = vi.fn()
    new BookmarkStore(dir, report)
    const message = String(report.mock.calls[0]?.[0])
    expect(message).toMatch(/1 of your bookmarks could not be read/)
    const copy = /A copy of the file as it was is in (.+)\.$/.exec(message)?.[1] ?? ''
    expect(readFileSync(copy, 'utf8')).toBe(raw)
  })
})
