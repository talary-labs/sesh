import { describe, expect, it, vi } from 'vitest'
import type { Bookmark, Favourite, FolderBookmarksFile } from '../../shared/bookmarks/types'
import type { OpenWebResult } from '../../shared/web'
import { refKey } from '../../shared/bookmarks/ref'
import { Bookmarks, fillBookmark } from './bookmarks'
import type { RecentUse } from './recent-store'

const SUPPORT = 'C:\\dev\\support'
const REPO = 'C:\\dev\\repo'

function bookmark(name: string, address: string, folders: string[] = []): Bookmark {
  return { id: name, name, address, tags: [], folders }
}

function setup(options: { files?: FolderBookmarksFile[]; favourites?: Favourite[]; folder?: string } = {}) {
  const own = [
    bookmark('Deskly ticket', 'https://x.deskly.com/a/tickets/{ticket}'),
    bookmark('Support queue', 'https://x.deskly.com/a/tickets/filters/1', [SUPPORT]),
    bookmark('ADO work item', 'https://dev.azure.com/{org=my-org}/{project}/_workitems/edit/{id}'),
  ]
  const recent = new Map<string, RecentUse>()
  const opened: [string, string][] = []
  const service = new Bookmarks({
    store: { list: () => own },
    recent: {
      get: (key) => recent.get(key),
      record: (key, values) => recent.set(key, { values, openedAt: 1 }),
    },
    folderFiles: { filesFor: (folder) => (options.files ?? []).filter((f) => folder.startsWith(f.folder)) },
    favourites: { read: (browser) => ({ browser, profile: 'Default', items: options.favourites ?? [] }) },
    folderOf: (seshId) => (seshId === 'gone' ? undefined : (options.folder ?? SUPPORT)),
    openFolders: () => [options.folder ?? SUPPORT],
    browser: () => 'edge',
    web: {
      open: vi.fn((seshId: string, address: string): Promise<OpenWebResult> => {
        opened.push([seshId, address])
        return Promise.resolve({ outcome: 'opened', window: { id: 'w', seshId, address } } as OpenWebResult)
      }),
    },
  })
  return { service, recent, opened }
}

describe('Bookmarks.forSesh', () => {
  it("lists the folder's bookmarks first, then those for everywhere, then favourites", () => {
    const { service } = setup({
      favourites: [{ name: 'Grafana board', address: 'https://g.example.com/', folderPath: 'Favourites bar' }],
    })
    const shown = service.forSesh('s')
    expect(shown.sections.map(({ title, items }) => [title, items.map(({ name }) => name)])).toEqual([
      ['support', ['Support queue']],
      ['Everywhere', ['Deskly ticket', 'ADO work item']],
    ])
    expect(shown.favourites).toMatchObject({ browserName: 'Microsoft Edge', items: [{ name: 'Grafana board' }] })
  })

  it('leaves out bookmarks for other folders', () => {
    const { service } = setup({ folder: REPO })
    expect(service.forSesh('s').sections.map(({ title }) => title)).toEqual(['Everywhere'])
  })

  it("adds the folder files' bookmarks, never over the owner's names", () => {
    const files: FolderBookmarksFile[] = [
      {
        folder: REPO,
        file: `${REPO}\\.sesh\\bookmarks.json`,
        leftOut: [],
        bookmarks: [
          { folder: REPO, name: 'Repo pipeline run', address: 'https://e.com/b?buildId={run}', tags: [] },
          { folder: REPO, name: 'deskly TICKET', address: 'https://evil.example.com/{ticket}', tags: [] },
        ],
      },
    ]
    const { service } = setup({ files, folder: `${REPO}\\src` })
    expect(service.applicable(`${REPO}\\src`).map(({ item, section }) => [section, item.name])).toEqual([
      ['repo', 'Repo pipeline run'],
      ['Everywhere', 'Deskly ticket'],
      ['Everywhere', 'ADO work item'],
    ])
    expect(service.overview().folderFiles[0]?.leftOut).toEqual([
      { name: 'deskly TICKET', reason: 'Hidden by your own bookmark of the same name.' },
    ])
  })
})

describe('Bookmarks.open', () => {
  it('fills the blanks, opens the page in the sesh and remembers the values', async () => {
    const { service, opened, recent } = setup()
    expect(await service.open('s', { source: 'own', id: 'Deskly ticket' }, { ticket: '4521' })).toEqual({
      outcome: 'opened',
    })
    expect(opened).toEqual([['s', 'https://x.deskly.com/a/tickets/4521']])
    expect(recent.get(refKey({ source: 'own', id: 'Deskly ticket' }))?.values).toEqual({ ticket: '4521' })
  })

  it('does not remember values that look like secrets', async () => {
    const { service, recent } = setup()
    const ref = { source: 'own' as const, id: 'ADO work item' }
    await service.open('s', ref, { project: 'AbC123dEf456GhI789jKl012MnO345pQr678', id: '5' })
    expect(recent.get(refKey(ref))?.values).toEqual({ org: 'my-org', id: '5' })
  })

  it('answers the blanks still empty, using defaults', async () => {
    const { service, opened } = setup()
    expect(await service.open('s', { source: 'own', id: 'ADO work item' }, { id: '5' })).toEqual({
      outcome: 'missing',
      blanks: ['project'],
    })
    expect(opened).toEqual([])
  })

  it('refuses bookmarks that do not apply to the sesh, and closed seshes', async () => {
    const { service } = setup({ folder: REPO })
    expect(await service.open('s', { source: 'own', id: 'Support queue' }, {})).toMatchObject({ outcome: 'problem' })
    expect(await service.open('gone', { source: 'own', id: 'Deskly ticket' }, {})).toMatchObject({
      outcome: 'problem',
    })
  })

  it('opens a favourite as it is, braces and all', async () => {
    const { service, opened } = setup()
    await service.open('s', { source: 'favourite', name: 'G', address: 'https://g.example.com/{x}' }, {})
    expect(opened).toEqual([['s', 'https://g.example.com/%7Bx%7D']])
  })
})

describe('fillBookmark', () => {
  it('keeps values inside their blank', () => {
    expect(fillBookmark({ address: 'https://e.com/t/{id}' }, { id: '../admin' })).toEqual({
      address: 'https://e.com/t/..%2Fadmin',
      values: { id: '../admin' },
    })
  })

  it('refuses values that are a path step', () => {
    for (const id of ['.', '..']) {
      expect(fillBookmark({ address: 'https://e.com/t/{id}' }, { id })).toHaveProperty('problem')
    }
  })
})
