import { describe, expect, it } from 'vitest'
import { pagesView, prepareSearch, siteOf, type Page, type PagePin } from '../../../shared/pages'
import { MAX_SITES, PAGES_PER_SITE, nextPageRow, panelRows, type PanelRow } from './page-rows'

function page(name: string, address: string, score: number): Page {
  return {
    key: address,
    address,
    name,
    site: siteOf(address),
    sources: ['history'],
    hasBlanks: false,
    score,
    visits: 1,
  }
}

function view(pages: Page[], pins: PagePin[]) {
  return { ...pagesView(pages, pins), searchable: prepareSearch(pages) }
}

const docs = Array.from({ length: 6 }, (_, at) => page(`Doc ${at}`, `https://docs.example.com/d/${at}`, 10 - at))
const board = page('Board', 'https://tracker.example.com/board', 3)

function brief(rows: PanelRow[]): string[] {
  return rows.map((row) =>
    row.kind === 'heading'
      ? `# ${row.title}`
      : row.kind === 'site'
        ? `${row.site.site} +${row.hidden}`
        : `  ${row.page.name}${row.pinned ? ' (pinned)' : ''}`,
  )
}

describe('panelRows', () => {
  it('lists pinned pages, then each site with its most used pages and how many more it has', () => {
    const shown = view([...docs, board], [{ kind: 'page', key: board.key }])
    expect(brief(panelRows({ ...shown, query: '', expanded: new Set() }))).toEqual([
      '# Pinned',
      '  Board (pinned)',
      'docs.example.com +2',
      '  Doc 0',
      '  Doc 1',
      '  Doc 2',
      '  Doc 3',
      'tracker.example.com +0',
      '  Board (pinned)',
    ])
  })

  it('shows all the pages of a site the owner opened', () => {
    const rows = panelRows({ ...view(docs, []), query: '', expanded: new Set(['docs.example.com']) })
    expect(rows).toHaveLength(1 + docs.length)
    expect(rows[0]).toMatchObject({ kind: 'site', hidden: 0, expanded: true })
  })

  it('shows only so many sites, but always a pinned one', () => {
    const many = Array.from({ length: MAX_SITES + 5 }, (_, at) =>
      page(`P${at}`, `https://s${at}.example.com/`, 100 - at),
    )
    const last = many.at(-1)?.site ?? ''
    const sitesOf = (rows: PanelRow[]): string[] => rows.flatMap((row) => (row.kind === 'site' ? [row.site.site] : []))
    expect(sitesOf(panelRows({ ...view(many, []), query: '', expanded: new Set() }))).toHaveLength(MAX_SITES)
    const pinned = sitesOf(panelRows({ ...view(many, [{ kind: 'site', key: last }]), query: '', expanded: new Set() }))
    expect(pinned[0]).toBe(last)
    expect(pinned).toHaveLength(MAX_SITES)
  })

  it('with words typed lists the matching pages only, best first', () => {
    const shown = view([...docs, board], [{ kind: 'page', key: board.key }])
    expect(brief(panelRows({ ...shown, query: 'board', expanded: new Set() }))).toEqual(['  Board (pinned)'])
    expect(panelRows({ ...shown, query: 'doc', expanded: new Set() })).toHaveLength(docs.length)
  })
})

describe('nextPageRow', () => {
  it('steps over headings and sites, and stays at the ends', () => {
    const rows = panelRows({ ...view([...docs, board], []), query: '', expanded: new Set() })
    expect(nextPageRow(rows, -1, 1)).toBe(1)
    expect(nextPageRow(rows, PAGES_PER_SITE, 1)).toBe(PAGES_PER_SITE + 2)
    expect(nextPageRow(rows, PAGES_PER_SITE + 2, 1)).toBe(PAGES_PER_SITE + 2)
    expect(nextPageRow(rows, PAGES_PER_SITE + 2, -1)).toBe(PAGES_PER_SITE)
    expect(nextPageRow(rows, 1, -1)).toBe(1)
  })
})
