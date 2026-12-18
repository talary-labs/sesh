import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BookmarkItem, SeshBookmarks } from '../../shared/bookmarks/types'
import type { HistoryRow } from '../../shared/pages'
import { useTempDir } from '../test/temp-dir'
import { Pages } from './pages'

const tempDir = useTempDir()
const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 20, 12)

function visit(address: string, title: string, visits: number): HistoryRow {
  return { address, title, visits, typed: 0, visitedAt: NOW - DAY, hidden: false }
}

const ticket: BookmarkItem = {
  ref: { source: 'own', id: 'b1' },
  name: 'Ticket',
  address: 'https://tracker.example.com/t/{ticket}',
  tags: [],
  blanks: [{ name: 'ticket' }],
  places: [],
  lastValues: {},
  openedAt: 0,
}
const wiki: BookmarkItem = {
  ref: { source: 'favourite', name: 'Wiki', address: 'https://wiki.example.com/' },
  name: 'Wiki',
  address: 'https://wiki.example.com/',
  tags: [],
  blanks: [],
  places: ['Favourites bar'],
  lastValues: {},
  openedAt: 0,
}

function setup(options: { showHistory?: boolean; problem?: string } = {}) {
  const asked: (string | null)[] = []
  const opened: [string, string][] = []
  const outside: string[] = []
  const reads: string[] = []
  const bookmarks: SeshBookmarks = {
    sections: [{ kind: 'everywhere', title: 'Everywhere', items: [ticket] }],
    favourites: { browser: 'edge', browserName: 'Microsoft Edge', items: [wiki] },
  }
  const pages = new Pages({
    userDataDir: tempDir(),
    report: () => undefined,
    bookmarks: (seshId) => {
      asked.push(seshId)
      return bookmarks
    },
    history: {
      read: (browser) => {
        reads.push(browser)
        return Promise.resolve({
          browser,
          rows: options.problem
            ? []
            : [
                visit('https://docs.example.com/guide', 'Guide', 30),
                visit('https://docs.example.com/api', 'Api', 4),
                visit('https://login.example.com/', 'Sign in', 50),
                visit('https://wiki.example.com/', 'Wiki home', 8),
              ],
          ...(options.problem ? { problem: options.problem } : {}),
        })
      },
    },
    browser: () => 'edge',
    showHistory: () => options.showHistory ?? true,
    web: {
      open: (seshId, address) => {
        opened.push([seshId, address])
        return Promise.resolve(
          address.includes('broken')
            ? { outcome: 'problem', problem: { kind: 'failed', message: 'The page did not open.' } }
            : { outcome: 'opened' },
        ) as ReturnType<ConstructorParameters<typeof Pages>[0]['web']['open']>
      },
    },
    openOutside: (address) => outside.push(address),
    now: () => NOW,
  })
  return { pages, asked, opened, outside, reads }
}

describe('Pages.list', () => {
  it('lists bookmarks, favourites and history by site, most used first, without the noise', async () => {
    const { pages, asked } = setup()
    const list = await pages.list('s1')
    expect(asked).toEqual(['s1'])
    expect(list.browserName).toBe('Microsoft Edge')
    expect(list.history).toEqual({ state: 'shown' })
    expect(list.sites.map(({ site, pages: sitePages }) => [site, sitePages.map(({ name }) => name)])).toEqual([
      ['docs.example.com', ['Guide', 'Api']],
      ['wiki.example.com', ['Wiki']],
      ['tracker.example.com', ['Ticket']],
    ])
    expect(list.sites[1]?.pages[0]).toMatchObject({ sources: ['favourite', 'history'], visits: 8 })
  })

  it('leaves the history out, and does not read it, when the owner turned it off', async () => {
    const { pages, reads } = setup({ showHistory: false })
    const list = await pages.list(null)
    expect(reads).toEqual([])
    expect(list.history).toEqual({ state: 'off' })
    expect(list.sites.map(({ site }) => site)).toEqual(['tracker.example.com', 'wiki.example.com'])
    expect(await pages.visited()).toEqual([])
  })

  it('still lists bookmarks and favourites when the history cannot be read, and says why', async () => {
    const { pages } = setup({ problem: "Microsoft Edge's history could not be read just now." })
    const list = await pages.list('s1')
    expect(list.history).toEqual({ state: 'problem', message: "Microsoft Edge's history could not be read just now." })
    expect(list.sites).toHaveLength(2)
  })
})

describe('Pages.pin', () => {
  it('keeps pinned sites and pages at the top, tells who listens, and remembers them', async () => {
    const { pages } = setup()
    const told: unknown[] = []
    pages.on('changed', (pins) => told.push(pins))
    pages.pin({ kind: 'site', key: 'tracker.example.com' }, true)
    pages.pin({ kind: 'page', key: 'https://docs.example.com/api' }, true)
    pages.pin({ kind: 'page', key: 'https://docs.example.com/api' }, true)
    const list = await pages.list('s1')
    expect(list.sites.map(({ site, pinned }) => [site, pinned])).toEqual([
      ['tracker.example.com', true],
      ['docs.example.com', false],
      ['wiki.example.com', false],
    ])
    expect(list.pinned.map(({ name }) => name)).toEqual(['Api'])
    expect(told).toHaveLength(2)
    const saved = JSON.parse(readFileSync(path.join(tempDir(), 'page-pins.json'), 'utf8')) as { pins: unknown }
    expect(saved.pins).toEqual(list.pins)

    pages.pin({ kind: 'site', key: 'tracker.example.com' }, false)
    expect((await pages.list('s1')).sites[0]?.site).toBe('docs.example.com')
  })
})

describe('Pages.open', () => {
  it('opens a page in the sesh, or in the browser outside sesh when no sesh is shown', async () => {
    const { pages, opened, outside } = setup()
    expect(await pages.open('s1', 'https://docs.example.com/app#/orders/7')).toBeNull()
    expect(await pages.open(null, 'https://docs.example.com/api')).toBeNull()
    expect(opened).toEqual([['s1', 'https://docs.example.com/app#/orders/7']])
    expect(outside).toEqual(['https://docs.example.com/api'])
  })

  it('opens nothing that is no web page, and says why a page did not open', async () => {
    const { pages, opened, outside } = setup()
    expect(await pages.open(null, 'file:///c:/x.html')).toBe('Only web pages can be opened.')
    expect(await pages.open('s1', 'https://docs.example.com/broken')).toBe('The page did not open.')
    expect(outside).toEqual([])
    expect(opened).toHaveLength(1)
  })
})

describe('Pages with a long history', () => {
  it('judges every row, however many, and judges the same rows only once', async () => {
    const rows = Array.from({ length: 1700 }, (_, at) => visit(`https://docs.example.com/p/${at % 1600}`, `P${at}`, 3))
    let reads = 0
    const pages = new Pages({
      userDataDir: tempDir(),
      report: () => undefined,
      bookmarks: () => ({ sections: [], favourites: { browser: 'edge', browserName: 'Microsoft Edge', items: [] } }),
      history: {
        read: (browser) => {
          reads++
          return Promise.resolve({ browser, rows })
        },
      },
      browser: () => 'edge',
      showHistory: () => true,
      web: { open: () => Promise.reject(new Error('not used')) },
      openOutside: () => undefined,
      now: () => NOW,
    })
    const [first, second] = await Promise.all([pages.visited(), pages.visited()])
    expect(first).toHaveLength(1600)
    expect(first.filter(({ visits }) => visits === 6)).toHaveLength(100)
    expect(second[0]).toBe(first[0])
    expect(reads).toBe(2)
  })
})

describe('Pages.visited', () => {
  it('gives the history pages worth listing, most used first', async () => {
    expect((await setup().pages.visited()).map(({ name }) => name)).toEqual(['Guide', 'Wiki home', 'Api'])
  })
})
