import type { Blank, BookmarkItem } from './types'

/** A bookmark that matches the search words, with the blank values the words after its name give. */
export interface SearchMatch {
  item: BookmarkItem
  /** Blank values taken from the search words, by blank name. */
  values: Record<string, string>
}

/** The words of a search, split on spaces; double quotes keep spaces inside one word. */
export function searchWords(query: string): string[] {
  const words: string[] = []
  for (const match of query.matchAll(/"([^"]*)"?|(\S+)/g)) {
    const word = match[1] ?? match[2] ?? ''
    if (word.trim()) words.push(word)
  }
  return words
}

/**
 * The bookmarks the search matches, best first. Leading words must match a bookmark's name, tags or places; words left
 * over fill its blanks. Without words, every bookmark is listed, most recently opened first.
 */
export function searchBookmarks(query: string, items: readonly BookmarkItem[]): SearchMatch[] {
  const words = searchWords(query)
  if (words.length === 0) {
    return [...items].sort(byRecentThenName).map((item) => ({ item, values: {} }))
  }
  const scored: { match: SearchMatch; full: boolean; namePrefix: boolean; matched: number }[] = []
  for (const item of items) {
    const matched = leadingMatches(words, item)
    if (matched === 0) continue
    const rest = words.slice(matched)
    const full = rest.length === 0
    if (!full && item.blanks.length === 0) continue
    const values = full ? {} : positionalValues(item.blanks, knownBlanks(item), rest, true)
    if (!values) continue
    const namePrefix = item.name.toLowerCase().startsWith(words[0]?.toLowerCase() ?? '')
    scored.push({ match: { item, values }, full, namePrefix, matched })
  }
  scored.sort(
    (a, b) =>
      Number(b.full) - Number(a.full) ||
      Number(b.namePrefix) - Number(a.namePrefix) ||
      b.matched - a.matched ||
      byRecentThenName(a.match.item, b.match.item),
  )
  return scored.map(({ match }) => match)
}

/**
 * Puts positional values into blanks: first the blanks not in `known` (those without a default or earlier value), in
 * order, then the rest. With `lastTakesRest`, the last blank takes every word left over; otherwise extra values make
 * this undefined.
 */
export function positionalValues(
  blanks: readonly Blank[],
  known: ReadonlySet<string>,
  values: readonly string[],
  lastTakesRest = false,
): Record<string, string> | undefined {
  const unknown = blanks.filter((blank) => !known.has(blank.name))
  const order = [...unknown, ...blanks.filter((blank) => known.has(blank.name))]
  const targets = order.slice(0, Math.min(order.length, values.length))
  if (values.length > targets.length && !lastTakesRest) return undefined
  if (targets.length === 0) return undefined
  const filled: Record<string, string> = {}
  targets.forEach((blank, index) => {
    const isLast = index === targets.length - 1
    filled[blank.name] = isLast ? values.slice(index).join(' ') : (values[index] ?? '')
  })
  return filled
}

/** The blanks of a search result that already have a value: a default or the owner's last one. */
function knownBlanks(item: BookmarkItem): Set<string> {
  return new Set(
    item.blanks
      .filter((blank) => blank.default !== undefined || (item.lastValues[blank.name] ?? '') !== '')
      .map((blank) => blank.name),
  )
}

/** How many leading search words match the bookmark, stopping at the first that does not. */
function leadingMatches(words: readonly string[], item: BookmarkItem): number {
  const name = item.name.toLowerCase()
  const haystack = [item.name, ...item.tags, ...item.places]
    .flatMap((text) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u))
    .filter(Boolean)
  let count = 0
  for (const word of words) {
    const wanted = word.toLowerCase()
    if (!name.includes(wanted) && !haystack.some((part) => part.startsWith(wanted))) break
    count++
  }
  return count
}

function byRecentThenName(a: BookmarkItem, b: BookmarkItem): number {
  return b.openedAt - a.openedAt || a.name.localeCompare(b.name)
}
