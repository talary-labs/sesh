import { searchBookmarks, searchWords, type SearchMatch } from '../../../shared/bookmarks/search'
import type { SeshBookmarks } from '../../../shared/bookmarks/types'
import { webAddress } from '../../../shared/web-address'

/** One line of the search box's results. */
export type SearchRow =
  /** The typed text is a web address: open it as it is. */
  | { kind: 'address'; address: string }
  /** A bookmark or favourite, under its section's heading; `folder` is a folder section's full path. */
  | { kind: 'bookmark'; section: string; folder?: string; match: SearchMatch }

/** The most browser favourites listed for one search. */
const MAX_FAVOURITES = 50

/**
 * The results for `query`: bookmarks named exactly that, then the address it is if it is one, then the other bookmarks
 * of the sesh's folders, then those for everywhere, then the browser's favourites once words are typed.
 */
export function searchRows(data: SeshBookmarks | null, query: string): SearchRow[] {
  const address = webAddress(query)
  const addressRow: SearchRow[] = address ? [{ kind: 'address', address }] : []
  const bookmarks = data ? bookmarkRows(data, query) : []
  const name = query.trim().toLowerCase()
  const named = (row: SearchRow): boolean => row.kind === 'bookmark' && row.match.item.name.toLowerCase() === name
  return [...bookmarks.filter(named), ...addressRow, ...bookmarks.filter((row) => !named(row))]
}

function bookmarkRows(data: SeshBookmarks, query: string): SearchRow[] {
  const rows: SearchRow[] = []
  for (const section of data.sections) {
    for (const match of searchBookmarks(query, section.items)) {
      rows.push({
        kind: 'bookmark',
        section: section.title,
        ...(section.folder ? { folder: section.folder } : {}),
        match,
      })
    }
  }
  if (searchWords(query).length > 0) {
    const section = `${data.favourites.browserName} favourites`
    for (const match of searchBookmarks(query, data.favourites.items).slice(0, MAX_FAVOURITES)) {
      rows.push({ kind: 'bookmark', section, match })
    }
  }
  return rows
}
