import { searchPrepared, type Page, type SearchEntry, type Site } from '../../../shared/pages'

/** How many of a site's pages show under it until the owner asks for all. */
export const PAGES_PER_SITE = 4
/** How many sites show with nothing typed; the search finds the rest. */
export const MAX_SITES = 25
/** How many pages a search shows, best first. */
export const MAX_RESULTS = 50

/** One line of the Pages panel. */
export type PanelRow =
  | { kind: 'heading'; title: string }
  | { kind: 'site'; site: Site; hidden: number; expanded: boolean }
  | { kind: 'page'; page: Page; pinned: boolean; under: 'pinned' | 'site' | 'search' }

export interface PanelRowsInput {
  pinned: readonly Page[]
  sites: readonly Site[]
  /** Every page of the sites, made ready for searching. */
  searchable: readonly SearchEntry[]
  query: string
  /** The sites the owner opened to see all their pages. */
  expanded: ReadonlySet<string>
}

/**
 * The lines of the panel, top to bottom. With words typed: the pages that match, best first. Without: the pinned pages,
 * then each site with its most used pages under it.
 */
export function panelRows({ pinned, sites, searchable, query, expanded }: PanelRowsInput): PanelRow[] {
  const pinnedKeys = new Set(pinned.map(({ key }) => key))
  if (query.trim()) {
    return searchPrepared(searchable, query)
      .slice(0, MAX_RESULTS)
      .map((page) => ({ kind: 'page', page, pinned: pinnedKeys.has(page.key), under: 'search' }))
  }
  const rows: PanelRow[] = []
  if (pinned.length > 0) {
    rows.push({ kind: 'heading', title: 'Pinned' })
    for (const page of pinned) rows.push({ kind: 'page', page, pinned: true, under: 'pinned' })
  }
  const shownSites = sites.filter((site, at) => site.pinned || at < MAX_SITES)
  for (const site of shownSites) {
    const all = expanded.has(site.site)
    const pages = all ? site.pages : site.pages.slice(0, PAGES_PER_SITE)
    rows.push({ kind: 'site', site, hidden: site.pages.length - pages.length, expanded: all })
    for (const page of pages) rows.push({ kind: 'page', page, pinned: pinnedKeys.has(page.key), under: 'site' })
  }
  return rows
}

/** The index of the page row the arrow keys reach from `from`, going `step` up or down; `from` when there is none. */
export function nextPageRow(rows: readonly PanelRow[], from: number, step: 1 | -1): number {
  for (let at = from + step; at >= 0 && at < rows.length; at += step) {
    if (rows[at]?.kind === 'page') return at
  }
  return from
}
