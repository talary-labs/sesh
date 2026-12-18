import { positionalValues, searchBookmarks } from '../../shared/bookmarks/search'
import { searchPages, type Page } from '../../shared/pages'
import { secretIn } from '../../shared/bookmarks/secrets'
import { escapeBraces, parseTemplate, templateMatches, templateText } from '../../shared/bookmarks/template'
import type { Blank, BookmarkItem } from '../../shared/bookmarks/types'
import { checkBookmark, sameName } from '../../shared/bookmarks/validate'
import { favouriteItem, fillBookmark, type ApplicableBookmark, type Bookmarks } from '../bookmarks/bookmarks'
import type { AgentPages } from './agent-pages'
import type { OpenAnswer } from './protocol'

/** Most favourites listed at once; the agent narrows the list with words. */
const MAX_LISTED_FAVOURITES = 200
/** Most history pages listed at once. */
const MAX_LISTED_HISTORY = 50

export interface AgentBookmarksOptions {
  bookmarks: Pick<Bookmarks, 'applicable' | 'favourites'>
  /** The pages of the browser's history, which the agent sees only when the owner allows it in Settings. */
  history?: { allowed(): boolean; pages(): Promise<Page[]> }
  /** The folder of an open sesh. */
  folderOf(seshId: string): string | undefined
  pages: Pick<AgentPages, 'handle'>
  /** Shows the owner a bookmark the agent suggests, to save or turn down. */
  offer(seshId: string, name: string, address: string): void
}

/** Bookmarks the agent and tools in a sesh list, open by name and suggest. They can never change one. */
export class AgentBookmarks {
  constructor(private readonly options: AgentBookmarksOptions) {}

  /** Opens a bookmark that applies to the sesh, with values by position or as `blank=value`. */
  async open(seshId: string, name: string, args: readonly string[]): Promise<OpenAnswer> {
    const folder = this.options.folderOf(seshId)
    if (folder === undefined) return notOpen()
    const applicable = this.options.bookmarks.applicable(folder)
    const found = applicable.find(({ item }) => sameName(item.name, name))?.item
    if (!found) return { outcome: 'problem', message: unknownName(name, applicable) }
    const values = valuesFrom(found, args)
    if ('problem' in values) return { outcome: 'problem', message: values.problem }
    const filled = fillBookmark(found, values.values)
    if ('problem' in filled) return { outcome: 'problem', message: filled.problem }
    if ('missing' in filled) return { outcome: 'problem', message: missingMessage(found, filled.missing) }
    const given = found.blanks.map(({ name }) => values.values[name]).filter((value) => value !== undefined)
    return this.options.pages.handle(seshId, filled.address, { label: [found.name, ...given].join(' ') })
  }

  /** Offers the owner a bookmark to save, once checked as any bookmark is, with a new name and an address not covered. */
  suggest(seshId: string, name: string, args: readonly string[]): Promise<OpenAnswer> {
    const folder = this.options.folderOf(seshId)
    if (folder === undefined) return Promise.resolve(notOpen())
    const checked = checkBookmark(name, args[0] ?? '')
    if (!checked.ok) return Promise.resolve({ outcome: 'problem', message: `Not suggested: ${checked.message}` })
    const applicable = this.options.bookmarks.applicable(folder)
    // A bookmark of the owner's own hides one from a folder file with its name, so the name must be new.
    const named = applicable.find(({ item }) => sameName(item.name, checked.name))
    if (named) {
      return Promise.resolve({
        outcome: 'problem',
        message: `Not suggested: a bookmark named "${named.item.name}" exists already. Choose another name.`,
      })
    }
    const plain = checked.template.blanks.length === 0
    const existing = applicable.find(
      ({ item }) =>
        withoutBlankNames(item.address) === withoutBlankNames(checked.address) ||
        (plain && templateMatches(item.address, checked.address)),
    )
    if (existing) {
      return Promise.resolve({
        outcome: 'problem',
        message: `Not suggested: the bookmark "${existing.item.name}" already opens this address.`,
      })
    }
    this.options.offer(seshId, checked.name, checked.address)
    return Promise.resolve({
      outcome: 'suggested',
      message: `sesh shows "${checked.name}" to the user to save or turn down. It is not saved until they save it.`,
    })
  }

  /** Lists the bookmarks for the sesh (`own`) or the browser's favourites, narrowed by the words. */
  list(seshId: string, target: string, words: readonly string[]): Promise<OpenAnswer> {
    const folder = this.options.folderOf(seshId)
    if (folder === undefined) return Promise.resolve(notOpen())
    if (target === 'history') return this.historyText(words).then((message) => ({ outcome: 'listed', message }))
    const message =
      target === 'favourites' ? this.favouritesText(words) : ownText(this.options.bookmarks.applicable(folder), words)
    return Promise.resolve({ outcome: 'listed', message })
  }

  /** The history pages worth listing, most used first, or that the owner has not allowed the agent to see them. */
  private async historyText(words: readonly string[]): Promise<string> {
    const { history } = this.options
    if (!history?.allowed()) {
      return "The user has not allowed the agent to see the browser's history. They can allow it in sesh's Settings."
    }
    const all = await history.pages()
    const query = words.join(' ')
    const shown = query ? searchPages(all, query) : all
    if (shown.length === 0) return query ? `No page of the browser's history matches "${query}".` : 'No history pages.'
    const lines = shown.slice(0, MAX_LISTED_HISTORY).map((page) => `  ${page.name}  ${page.address}`)
    const more = shown.length - lines.length
    return [
      "Pages of the user's browser history, most used first. Open one with: sesh-open <address>",
      ...lines,
      ...(more > 0 ? [`  ...and ${more} more; add words to narrow the list.`] : []),
    ].join('\n')
  }

  private favouritesText(words: readonly string[]): string {
    const { browserName, profile, items, problem } = this.options.bookmarks.favourites()
    if (problem) return problem
    const query = words.join(' ')
    const byItem = new Map(items.map((favourite) => [favouriteItem(favourite, undefined), favourite]))
    const shown = query
      ? searchBookmarks(query, [...byItem.keys()]).flatMap(({ item }) => byItem.get(item) ?? [])
      : items
    if (shown.length === 0) {
      return query ? `No ${browserName} favourites match "${query}".` : `${browserName} has no favourites.`
    }
    const lines = shown.slice(0, MAX_LISTED_FAVOURITES).map((favourite) => {
      const address = secretIn(escapeBraces(favourite.address))
        ? '(address hidden: it carries what looks like a token)'
        : favourite.address
      return `  ${favourite.name}  [${favourite.folderPath}]  ${address}`
    })
    const more = shown.length - lines.length
    return [
      `${browserName} favourites (profile ${profile}). Open one with: sesh-open <address>`,
      ...lines,
      ...(more > 0 ? [`  ...and ${more} more; add words to narrow the list.`] : []),
    ].join('\n')
  }
}

/** An address with each blank's name and default left out, so addresses that differ only there compare equal. */
function withoutBlankNames(address: string): string {
  return address.replace(/(\{\{|\}\})|\{[^{}]*\}/g, (_match, escaped: string | undefined) => escaped ?? '{}')
}

function notOpen(): OpenAnswer {
  return { outcome: 'not-open', message: 'This sesh is no longer open in sesh.' }
}

/** The bookmarks for a sesh as text the agent reads, by section, narrowed by the words. */
function ownText(applicable: ApplicableBookmark[], words: readonly string[]): string {
  const query = words.join(' ')
  const matched = query
    ? new Set(
        searchBookmarks(
          query,
          applicable.map(({ item }) => item),
        ).map(({ item }) => item),
      )
    : undefined
  const shown = matched ? applicable.filter(({ item }) => matched.has(item)) : applicable
  if (shown.length === 0) {
    return query
      ? `No bookmarks for this sesh match "${query}". Run sesh-open --bookmarks to list them all.`
      : 'No bookmarks apply to this sesh. The user adds them in sesh (Bookmarks button, Ctrl+Shift+K).'
  }
  const lines = ['Bookmarks for this sesh. Open one with: sesh-open --bookmark "<name>" [values]', '']
  let section: string | undefined
  for (const { item, section: title, folder } of shown) {
    if (title !== section) {
      lines.push(folder ? `${title} (${folder}):` : `${title}:`)
      section = title
    }
    lines.push(`  ${itemLine(item)}`)
  }
  return lines.join('\n')
}

function itemLine(item: BookmarkItem): string {
  const parsed = parseTemplate(item.address)
  const address = 'template' in parsed ? templateText(parsed.template) : item.address
  const parts = [item.name, address]
  if (item.blanks.length > 0) parts.push(`blanks: ${item.blanks.map(blankText).join(', ')}`)
  if (item.tags.length > 0) parts.push(`tags: ${item.tags.join(', ')}`)
  return parts.join('   ')
}

function blankText(blank: Blank): string {
  return blank.default === undefined ? blank.name : `${blank.name}=${blank.default}`
}

/** Values from the agent's arguments: `blank=value` for a blank of this bookmark, else by position. */
function valuesFrom(
  item: BookmarkItem,
  args: readonly string[],
): { values: Record<string, string> } | { problem: string } {
  const named: Record<string, string> = {}
  const positional: string[] = []
  for (const arg of args) {
    const at = arg.indexOf('=')
    const blank =
      at > 0 ? item.blanks.find(({ name }) => name.toLowerCase() === arg.slice(0, at).toLowerCase()) : undefined
    if (blank) named[blank.name] = arg.slice(at + 1)
    else positional.push(arg)
  }
  if (positional.length === 0) return { values: named }
  const open = item.blanks.filter(({ name }) => !(name in named))
  const withDefault = new Set(open.filter((blank) => blank.default !== undefined).map(({ name }) => name))
  const filled = positionalValues(open, withDefault, positional)
  if (!filled) {
    const blanks =
      item.blanks.length > 0 ? `its blanks are ${item.blanks.map(blankText).join(', ')}` : 'it has no blanks'
    return { problem: `"${item.name}" was given ${args.length} values, but ${blanks}.` }
  }
  return { values: { ...filled, ...named } }
}

function missingMessage(item: BookmarkItem, missing: readonly string[]): string {
  const example = item.blanks.map((blank) => (missing.includes(blank.name) ? `${blank.name}=<value>` : undefined))
  return (
    `"${item.name}" needs a value for ${missing.join(', ')}. Run: sesh-open --bookmark "${item.name}" ` +
    example.filter(Boolean).join(' ')
  )
}

function unknownName(name: string, applicable: readonly ApplicableBookmark[]): string {
  const names = applicable.map(({ item }) => item.name)
  if (names.length === 0) {
    return `No bookmark named "${name}" for this sesh. No bookmarks apply to this sesh; the user adds them in sesh.`
  }
  const searched = searchBookmarks(
    name,
    applicable.map(({ item }) => item),
  ).map(({ item }) => item.name)
  const byDistance = [...names].sort((a, b) => distance(a, name) - distance(b, name))
  const closest = [...new Set([...searched, ...byDistance])].slice(0, 3)
  return `No bookmark named "${name}" for this sesh. Closest: ${closest.join(', ')}. Run sesh-open --bookmarks to list them.`
}

/** How many single-letter edits turn one name into the other, ignoring case. */
function distance(a: string, b: string): number {
  const x = a.toLowerCase()
  const y = b.toLowerCase()
  let previous = Array.from({ length: y.length + 1 }, (_, i) => i)
  for (let i = 1; i <= x.length; i++) {
    const current = [i]
    for (let j = 1; j <= y.length; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1
      current.push(Math.min((previous[j] ?? 0) + 1, (current[j - 1] ?? 0) + 1, (previous[j - 1] ?? 0) + cost))
    }
    previous = current
  }
  return previous[y.length] ?? 0
}
