import { blankName, looksVariable, pathBlankName, uniqueNames } from './suggest'
import { decodeSegment, escapeBraces, parseUrl } from './template'
import type { BookmarkDraft } from './types'

/**
 * What pages of the same kind share: the site, the path with its changing parts (numbers, identifiers) set aside as
 * `*`, and the names of the query's parameters. A trailing `/` makes no difference. Undefined for an address that
 * cannot be read.
 */
export function shapeOf(address: string): string | undefined {
  const url = parseUrl(address)
  if (!url) return undefined
  const path = url.pathname
    .replace(/\/+$/, '')
    .split('/')
    .map((segment) => (looksVariable(decodeSegment(segment), true) ? '*' : segment))
    .join('/')
  const keys = [...new Set(url.searchParams.keys())].sort()
  return `${url.host.toLowerCase()}${path}${keys.length > 0 ? `?${keys.join('&')}` : ''}`
}

/** A shape as the owner reads it: site and path, with the changing parts shown as `...`. */
export function shapeLabel(shape: string): string {
  return (shape.split('?')[0] ?? shape).replaceAll('*', '...')
}

/**
 * A bookmark made from pages of the same shape: the parts that differed between them become named blanks, the rest
 * stays as it was. With pages that are all the same, it is a plain bookmark of that page.
 */
export function draftFromPages(addresses: readonly string[]): BookmarkDraft | undefined {
  const urls = addresses.map(parseUrl).filter((url): url is URL => url !== undefined)
  const [first] = urls
  if (!first) return undefined
  const unique = uniqueNames()
  let firstBlank: string | undefined
  const blank = (name: string): string => {
    const named = unique(name)
    firstBlank ??= named
    return `{${named}}`
  }
  const differs = (pick: (url: URL) => string): boolean => new Set(urls.map(pick)).size > 1

  const segments = first.pathname.split('/')
  const path = segments
    .map((segment, at) =>
      differs((url) => url.pathname.split('/')[at] ?? '')
        ? blank(pathBlankName(segments.slice(0, at).map(decodeSegment)))
        : escapeBraces(segment),
    )
    .join('/')
  // Compared by place, so a parameter given twice keeps both of its values apart.
  const entries = urls.map((url) => [...url.searchParams.entries()])
  const query = (entries[0] ?? [])
    .map(([key, value], at) => {
      const name = escapeBraces(encodeURIComponent(key))
      return differs((url) => [...url.searchParams.entries()][at]?.[1] ?? '')
        ? `${name}=${blank(blankName(key))}`
        : `${name}=${escapeBraces(encodeURIComponent(value))}`
    })
    .join('&')
  const hash = differs((url) => url.hash) ? '' : escapeBraces(first.hash)
  const address = `${first.protocol}//${first.host}${path}${query ? `?${query}` : ''}${hash}`
  const site = siteName(first.host)
  const name = firstBlank ? `${site} ${firstBlank}` : `${site} ${lastWord(segments)}`.trim()
  return { name, address, tags: [], folders: [], pinned: false }
}

/** The site's own name from its host, capitalised: "Deskly" for example.deskly.com. */
function siteName(host: string): string {
  const labels = host.split(':')[0]?.split('.') ?? []
  const word = labels.length >= 2 ? labels[labels.length - 2] : labels[0]
  return word ? word.charAt(0).toUpperCase() + word.slice(1) : host
}

function lastWord(segments: readonly string[]): string {
  return decodeSegment([...segments].reverse().find((segment) => segment !== '') ?? '')
}
