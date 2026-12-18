import { secretIn } from './bookmarks/secrets'
import { decodeSegment, parseTemplate, templateHost, unescapeBraces } from './bookmarks/template'
import type { BookmarkItem, BookmarkRef } from './bookmarks/types'

/** One address of the browser's history, as the browser keeps it. */
export interface HistoryRow {
  address: string
  title: string
  /** How often it was visited. */
  visits: number
  /** How often it was visited by typing its address. */
  typed: number
  /** When it was last visited, in milliseconds since 1970. */
  visitedAt: number
  /** Set by the browser for addresses it does not offer itself, such as steps of a redirect. */
  hidden: boolean
}

/** Where sesh knows a page from. */
export type PageSource = 'bookmark' | 'favourite' | 'history'

/** A page the owner can open from the Pages panel. */
export interface Page {
  /** What tells it from every other page: its address without the parts that do not change the page. */
  key: string
  /** The address that opens; for a bookmark with blanks, the address with its blanks. */
  address: string
  name: string
  /** The site it is on, such as "docs.example.com". */
  site: string
  sources: PageSource[]
  /** Set for a bookmark or a favourite, which opens as one. */
  bookmark?: BookmarkRef
  /** Whether it is a bookmark whose address has blanks to fill. */
  hasBlanks: boolean
  /** How much it is used, lately counting more: higher is first. */
  score: number
  /** How often the browser's history has it, 0 when it is not in the history. */
  visits: number
}

/** A site with its pages, best first. */
export interface Site {
  site: string
  pages: Page[]
  score: number
  pinned: boolean
}

/** A site or a page the owner keeps at the top. */
export interface PagePin {
  kind: 'site' | 'page'
  /** The site's name, or the page's key. */
  key: string
}

/** What the Pages panel lists. */
export interface PagesList {
  /** The pinned pages, in the order they were pinned. */
  pinned: Page[]
  /** The sites, pinned ones first, then most used first. */
  sites: Site[]
  pins: PagePin[]
  /** The browser the favourites and the history are read from. */
  browserName: string
  /** How the history part is: shown, turned off in Settings, or why it could not be read. */
  history: { state: 'shown' } | { state: 'off' } | { state: 'problem'; message: string }
}

const DAY_MS = 24 * 60 * 60 * 1000

/** After this many days a visit counts half. */
export const SCORE_HALF_LIFE_DAYS = 14

/** A page visited once and never typed is dropped when that visit is older than this. */
export const ONE_VISIT_KEPT_DAYS = 14

/** Measured on the address without its tracking parts. */
const MAX_ADDRESS_LENGTH = 600
const MAX_QUERY_LENGTH = 200

/** Query parts that follow a visitor around and do not change the page. */
const TRACKING_PART = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi|vero_id)$/i

/** Whether the part after `#` chooses the page, as in an app that routes by it, and is not a plain anchor. */
function isRoute(fragment: string): boolean {
  return /^[/!@]/.test(fragment) || fragment.includes('/')
}

/**
 * An address without what does not change the page: a plain anchor after `#`, the query parts that only track, and
 * the case of the site's name. Undefined for anything that is not a web address.
 */
export function cleanAddress(address: string): string | undefined {
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return undefined
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined
  if (!isRoute(url.hash.slice(1))) url.hash = ''
  for (const name of [...url.searchParams.keys()]) if (TRACKING_PART.test(name)) url.searchParams.delete(name)
  return url.toString()
}

/** The site of a web address: its host, without a leading "www.". Empty for what is no web address. */
export function siteOf(address: string): string {
  try {
    return new URL(address).hostname.toLowerCase().replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Hosts that only sign people in or pass them on. */
const SIGN_IN_HOST = /^(login|logon|signin|sso|auth|oauth|accounts?|identity|idp|adfs|sts|secure-login)\d*\./i

/** Whole parts of a path that only sign people in or out, pass them on, or work once. */
const SIGN_IN_PATH =
  /(^|\/)(login|logon|log-in|signin|sign-in|sign_in|signup|sign-up|logout|log-out|signout|sign-out|oauth2?|openid|authorize|authorise|authenticate|callback|saml2?|sso|consent|mfa|2fa|challenge|redirect|interstitial|reset|reset-password|password|verify|confirm|magic|magic-link|invite|activate|unsubscribe)(\.[a-z]+)?(\/|$)/i

/** Query parts that carry where to go after signing in, or a step of signing in. */
const SIGN_IN_QUERY =
  /^(redirect_uri|redirect_url|redirecturl|redirect|returnurl|return_url|return_to|returnto|continue|next|samlrequest|samlresponse|relaystate|client_id|nonce|code_challenge)$/i

/** Sites whose pages are lists of search results when they have a search word. */
const SEARCH_SITE =
  /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.brave\.com|yahoo\.com|ecosia\.org|startpage\.com)$/i

const SEARCH_PATH = /(^|\/)(search|results|find)(\/|$)/i
const SEARCH_QUERY = /^(q|query|search|search_query|text|keywords?|p|k)$/i

/** Names of query parts that carry a key, a code or a signature; stricter than what a bookmark may keep. */
const VISITED_SECRET_NAME =
  /^(state|code|otp|pin|ticket|token_hash|hash|sig|signature|key|apikey|api_key|accesskey|awsaccesskeyid|session|sessionid|sid|auth|jwt|secret|password|passwd|pwd)$|(key|token|secret)$/i

/** A shared access signature names its version with what it allows or when it ends. */
function isSignedLink(names: readonly string[]): boolean {
  const has = (name: string): boolean => names.some((other) => other.toLowerCase() === name)
  return has('sv') && (has('se') || has('sp') || has('sr'))
}

/** Whether a part of a path looks generated, and not like words: long hex, or a long run of mixed letters and digits. */
function looksGenerated(segment: string): boolean {
  if (
    segment.length >= 32 &&
    /^[\w-]+$/.test(segment) &&
    /[a-z]/.test(segment) &&
    /[A-Z]/.test(segment) &&
    /\d/.test(segment)
  ) {
    return true
  }
  return segment.split(/[-_.~]/).some((run) => {
    if (!/^[A-Za-z0-9]+$/.test(run)) return false
    if (run.length >= 32 && /^[0-9a-f]+$/i.test(run)) return true
    return run.length >= 20 && /[A-Za-z]/.test(run) && /\d/.test(run)
  })
}

/**
 * Whether a visited address may hold a secret. Stricter than the rule for bookmarks, as nobody chose these addresses:
 * it is better to leave out a harmless page than to show a secret.
 */
export function visitedSecret(url: URL): boolean {
  if (secretIn(url.toString())) return true
  if (url.pathname.split('/').some((segment) => looksGenerated(decodeSegment(segment)))) return true
  const fragment = url.hash.slice(1)
  const fragmentQuery = fragment.includes('?') ? fragment.slice(fragment.indexOf('?') + 1) : fragment
  for (const params of [url.searchParams, new URLSearchParams(fragmentQuery)]) {
    const names = [...params.keys()]
    if (isSignedLink(names)) return true
    if (names.some((name) => VISITED_SECRET_NAME.test(name) && (params.get(name) ?? '') !== '')) return true
  }
  return fragment.split(/[/?&=]/).some((part) => looksGenerated(decodeSegment(part)))
}

/**
 * Why a history address is noise and not a page the owner means to open again, or undefined when it is one. `now` is
 * the time it is judged at, in milliseconds.
 */
export function noiseReason(row: HistoryRow, now: number): string | undefined {
  if (row.hidden) return 'hidden by the browser'
  const clean = cleanAddress(row.address)
  if (clean === undefined) return URL.canParse(row.address) ? 'not a web page' : 'not an address'
  const url = new URL(clean)
  if (clean.length > MAX_ADDRESS_LENGTH || url.search.length > MAX_QUERY_LENGTH) return 'a very long address'
  if (visitedSecret(new URL(row.address))) return 'it may hold a secret'
  if (SIGN_IN_HOST.test(url.hostname) || SIGN_IN_PATH.test(url.pathname)) return 'a sign-in or redirect page'
  const names = [...url.searchParams.keys()]
  if (names.some((name) => SIGN_IN_QUERY.test(name))) return 'a sign-in or redirect page'
  const searched = names.some((name) => SEARCH_QUERY.test(name) && (url.searchParams.get(name) ?? '') !== '')
  if (searched && (SEARCH_SITE.test(url.hostname) || SEARCH_PATH.test(url.pathname))) return 'a search result'
  const ageDays = (now - row.visitedAt) / DAY_MS
  if (row.visits <= 1 && row.typed === 0 && ageDays > ONE_VISIT_KEPT_DAYS) return 'one visit long ago'
  return undefined
}

/** How much visits count, lately more: each visit counts once, a typed one three times more, halved every 14 days. */
export function pageScore(visits: number, typed: number, visitedAt: number, now: number): number {
  if (visits <= 0 && typed <= 0) return 0
  const ageDays = Math.max(0, (now - visitedAt) / DAY_MS)
  return Math.log2(1 + Math.min(visits, 1000) + 3 * Math.min(typed, 1000)) * 0.5 ** (ageDays / SCORE_HALF_LIFE_DAYS)
}

/** What a bookmark and a favourite count for besides their visits, so one never visited is still listed. */
const SOURCE_SCORE: Record<PageSource, number> = { bookmark: 1.5, favourite: 0.75, history: 0 }

/** The name a history page shows: its title, or else its address without the scheme. */
function historyName(row: HistoryRow, key: string): string {
  return row.title.trim() || key.replace(/^https?:\/\//, '')
}

/** Gathers history rows a part at a time, so a long history can be judged without holding up everything else. */
export interface HistoryCollector {
  add(rows: readonly HistoryRow[]): void
  pages(): Page[]
}

export function historyCollector(now: number): HistoryCollector {
  const merged = new Map<string, { row: HistoryRow; visits: number; typed: number; visitedAt: number }>()
  return {
    add(rows) {
      for (const row of rows) {
        if (noiseReason(row, now)) continue
        const key = cleanAddress(row.address)
        if (!key) continue
        const same = merged.get(key)
        if (!same) merged.set(key, { row, visits: row.visits, typed: row.typed, visitedAt: row.visitedAt })
        else {
          same.visits += row.visits
          same.typed += row.typed
          if (row.visitedAt > same.visitedAt) Object.assign(same, { row, visitedAt: row.visitedAt })
        }
      }
    },
    pages: () =>
      [...merged].map(([key, { row, visits, typed, visitedAt }]) => ({
        key,
        address: row.address,
        name: historyName(row, key),
        site: siteOf(key),
        sources: ['history'],
        hasBlanks: false,
        score: pageScore(visits, typed, visitedAt, now),
        visits,
      })),
  }
}

/**
 * The pages of the browser's history worth listing: noise left out, and addresses that are the same page counted as
 * one, with the title and the address of the visit made last.
 */
export function historyPages(rows: readonly HistoryRow[], now: number): Page[] {
  const collector = historyCollector(now)
  collector.add(rows)
  return collector.pages()
}

/** A bookmark or a favourite as a page. Undefined when its address is no web address. */
export function bookmarkPage(item: BookmarkItem): Page | undefined {
  const source: PageSource = item.ref.source === 'favourite' ? 'favourite' : 'bookmark'
  const hasBlanks = item.blanks.length > 0
  let site: string
  let key = item.address
  let address = item.address
  if (hasBlanks) {
    const parsed = parseTemplate(item.address)
    if ('problem' in parsed) return undefined
    try {
      site = templateHost(parsed.template)
        .toLowerCase()
        .replace(/^www\./, '')
    } catch {
      return undefined
    }
  } else {
    address = unescapeBraces(item.address)
    const clean = cleanAddress(address)
    if (!clean) return undefined
    key = clean
    site = siteOf(clean)
  }
  if (!site) return undefined
  return {
    key,
    address,
    name: item.name,
    site,
    sources: [source],
    bookmark: item.ref,
    hasBlanks,
    score: SOURCE_SCORE[source],
    visits: 0,
  }
}

/**
 * Bookmarks, favourites and history pages as one list: a page known from several of them is listed once, under the
 * name the owner gave it, with what its visits count added to it.
 */
export function mergePages(bookmarks: readonly BookmarkItem[], history: readonly Page[]): Page[] {
  const pages = new Map<string, Page>()
  for (const item of bookmarks) {
    const page = bookmarkPage(item)
    if (!page) continue
    const same = pages.get(page.key)
    // A bookmark of the owner's comes before a favourite of the same address.
    if (!same) pages.set(page.key, page)
    else if (page.sources[0] === 'favourite') {
      if (!same.sources.includes('favourite')) same.sources.push('favourite')
    } else if (page.address !== same.address && !pages.has(page.address)) {
      // Two bookmarks that differ only in an anchor are two entries of the owner's, so both stay.
      pages.set(page.address, { ...page, key: page.address })
    }
  }
  for (const visited of history) {
    const same = pages.get(visited.key)
    if (!same) pages.set(visited.key, visited)
    else {
      same.sources.push('history')
      same.score += visited.score
      same.visits = visited.visits
    }
  }
  return [...pages.values()]
}

/** How many of a site's best pages make its score, so a site with a thousand pages visited once is not first. */
const SITE_SCORE_PAGES = 5

function byScoreThenName(a: Page, b: Page): number {
  return b.score - a.score || a.name.localeCompare(b.name)
}

/** The pages grouped by site: pinned sites first, in the order they were pinned, then the most used site first. */
export function groupBySite(pages: readonly Page[], pins: readonly PagePin[]): Site[] {
  const bySite = new Map<string, Page[]>()
  for (const page of pages) {
    const group = bySite.get(page.site)
    if (group) group.push(page)
    else bySite.set(page.site, [page])
  }
  const pinPlace = new Map<string, number>()
  for (const { kind, key } of pins) if (kind === 'site' && !pinPlace.has(key)) pinPlace.set(key, pinPlace.size)
  const sites: Site[] = []
  for (const [site, sitePages] of bySite) {
    sitePages.sort(byScoreThenName)
    let score = 0
    for (const page of sitePages.slice(0, SITE_SCORE_PAGES)) score += page.score
    sites.push({ site, pages: sitePages, score, pinned: pinPlace.has(site) })
  }
  const place = (site: Site): number => pinPlace.get(site.site) ?? pinPlace.size
  return sites.sort((a, b) => place(a) - place(b) || b.score - a.score || a.site.localeCompare(b.site))
}

/** The pinned pages that are still known, in the order they were pinned. */
export function pinnedPages(pages: readonly Page[], pins: readonly PagePin[]): Page[] {
  const byKey = new Map(pages.map((page) => [page.key, page]))
  return pins.flatMap(({ kind, key }) => {
    const page = kind === 'page' ? byKey.get(key) : undefined
    return page ? [page] : []
  })
}

/** The pins with one added at the end or taken away. A pin that is there already is not added twice. */
export function withPin(pins: readonly PagePin[], pin: PagePin, on: boolean): PagePin[] {
  const others = pins.filter(({ kind, key }) => kind !== pin.kind || key !== pin.key)
  return on ? [...others, pin] : others
}

/** The words of a search, in lower case. */
function wordsOf(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean)
}

/** A page with its texts made ready once, so each key typed only compares. */
export interface SearchEntry {
  page: Page
  name: string
  address: string
  /** The words of the name. */
  nameWords: string[]
}

export function prepareSearch(pages: readonly Page[]): SearchEntry[] {
  return pages.map((page) => {
    const name = page.name.toLowerCase()
    return { page, name, address: page.address.toLowerCase(), nameWords: name.split(/[^\p{L}\p{N}]+/u) }
  })
}

/**
 * How well a page matches the search words: 0 when a word is in neither its name nor its address, and more when the
 * site or a word of the name starts with the first word.
 */
export function matchQuality(entry: SearchEntry, words: readonly string[]): number {
  if (!words.every((word) => entry.name.includes(word) || entry.address.includes(word))) return 0
  const first = words[0] ?? ''
  if (entry.page.site.startsWith(first)) return 3
  return entry.nameWords.some((part) => part.startsWith(first)) ? 2 : 1
}

/** How much a better kind of match is worth: more than any score, so the kind of match decides first. */
const QUALITY_STEP = 100

/**
 * The pages a search matches, best first: every word must be in the name or the address, a match at the start of the
 * site or of a word of the name comes first, and among equal matches the most used page. Without words, no page.
 */
export function searchPrepared(entries: readonly SearchEntry[], query: string): Page[] {
  const words = wordsOf(query)
  if (words.length === 0) return []
  const found: { page: Page; rank: number }[] = []
  for (const entry of entries) {
    const quality = matchQuality(entry, words)
    if (quality > 0) found.push({ page: entry.page, rank: quality * QUALITY_STEP + entry.page.score })
  }
  return found.sort((a, b) => b.rank - a.rank || a.page.name.localeCompare(b.page.name)).map(({ page }) => page)
}

export function searchPages(pages: readonly Page[], query: string): Page[] {
  return searchPrepared(prepareSearch(pages), query)
}

/** Everything the panel lists, from the pages and the pins. */
export function pagesView(pages: readonly Page[], pins: readonly PagePin[]): Pick<PagesList, 'pinned' | 'sites'> {
  return { pinned: pinnedPages(pages, pins), sites: groupBySite(pages, pins) }
}
