import { webAddress } from '../web-address'
import type { Blank } from './types'

/** A smart address split into literal text and blanks. */
export interface Template {
  parts: ({ text: string } | { blank: string })[]
  /** Each blank once, in the order it first appears. */
  blanks: Blank[]
}

export type ParsedTemplate = { template: Template } | { problem: string }

const BLANK_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/

/** Most blanks one address may hold. */
export const MAX_BLANKS = 20

/**
 * Reads an address with blanks: `{name}` or `{name=default}`, with `{{` and `}}` for literal braces. Blanks may only
 * stand in the path, query or fragment, and the address must be an http or https address.
 */
export function parseTemplate(address: string): ParsedTemplate {
  const trimmed = address.trim()
  const parts: Template['parts'] = []
  const blanks: Blank[] = []
  let text = ''
  for (let i = 0; i < trimmed.length; i++) {
    const c = trimmed.charAt(i)
    if ((c === '{' || c === '}') && trimmed[i + 1] === c) {
      text += c
      i++
      continue
    }
    if (c === '}') return { problem: 'A "}" has no "{" before it. Write "}}" for a brace in the address.' }
    if (c !== '{') {
      text += c
      continue
    }
    const end = trimmed.indexOf('}', i)
    if (end === -1) return { problem: 'A "{" is not closed with "}". Write "{{" for a brace in the address.' }
    const inside = trimmed.slice(i + 1, end)
    const at = inside.indexOf('=')
    const name = (at === -1 ? inside : inside.slice(0, at)).trim()
    if (!BLANK_NAME.test(name)) {
      return {
        problem: `"{${inside}}" is not a blank. A blank is a name of letters, digits, - or _, such as {ticket}.`,
      }
    }
    const fallback = at === -1 ? undefined : inside.slice(at + 1)
    const known = blanks.find((blank) => blank.name === name)
    if (known && fallback !== undefined && known.default !== undefined && known.default !== fallback) {
      return { problem: `The blank {${name}} has two different defaults.` }
    }
    if (!known) blanks.push(fallback === undefined ? { name } : { name, default: fallback })
    else if (fallback !== undefined) known.default = fallback
    if (text) parts.push({ text })
    text = ''
    parts.push({ blank: name })
    i = end
  }
  if (text) parts.push({ text })
  if (blanks.length > MAX_BLANKS) return { problem: `An address can hold at most ${MAX_BLANKS} blanks.` }

  const template = { parts, blanks }
  const sample = fill(template, () => 'x')
  if (!/^https?:\/\//i.test(sample) || webAddress(sample) === undefined) {
    return { problem: 'Only web addresses (starting with http:// or https://) can be bookmarked.' }
  }
  if (blanks.length > 0 && firstBlankOffset(template) < authorityEnd(sample)) {
    return { problem: 'Blanks can go in the path, query or fragment, not in the site name.' }
  }
  return { template }
}

/** The blanks whose value would be read as a path step (`.` or `..`), which encoding cannot stop. */
export function dotValues(template: Template, values: Record<string, string>): string[] {
  return template.blanks.filter(({ name }) => values[name] === '.' || values[name] === '..').map(({ name }) => name)
}

/** Whether a bookmark's address, with any value in its blanks, is this address. */
export function templateMatches(template: string, address: string): boolean {
  const parsed = parseTemplate(template)
  const url = parseUrl(address)
  if ('problem' in parsed || !url) return false
  const marks = parsed.template.blanks.map((_, at) => `seshblank${at}x`)
  const values = Object.fromEntries(parsed.template.blanks.map(({ name }, at) => [name, marks[at] ?? '']))
  const filled = parseUrl(fillTemplate(parsed.template, values))
  if (!filled) return false
  let pattern = filled.href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  for (const mark of marks) pattern = pattern.replaceAll(mark, '[^/?#&]+')
  return new RegExp(`^${pattern}$`).test(url.href)
}

/** A web (http or https) address read as a URL, or undefined. */
export function parseUrl(address: string): URL | undefined {
  try {
    const url = new URL(address)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : undefined
  } catch {
    return undefined
  }
}

/** A path segment decoded, or as it is when it is not valid percent-encoding. */
export function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

/** An address with its braces doubled, so none is read as a blank (for favourites, which have no blanks). */
export function escapeBraces(address: string): string {
  return address.replaceAll('{', '{{').replaceAll('}', '}}')
}

/** An address written with doubled braces as it really is. */
export function unescapeBraces(address: string): string {
  return address.replaceAll('{{', '{').replaceAll('}}', '}')
}

/** The address with each blank replaced by its value, encoded so it cannot leave its blank. */
export function fillTemplate(template: Template, values: Record<string, string>): string {
  return fill(template, (name) => encodeURIComponent(values[name] ?? ''))
}

/** The blanks that have neither a value in `values` nor a default. */
export function missingBlanks(template: Template, values: Record<string, string>): string[] {
  return template.blanks
    .filter((blank) => (values[blank.name] ?? blank.default ?? '') === '')
    .map((blank) => blank.name)
}

/** The values to fill with: those given, then each blank's default. */
export function withDefaults(template: Template, values: Record<string, string>): Record<string, string> {
  const filled: Record<string, string> = {}
  for (const blank of template.blanks) {
    const value = values[blank.name] !== undefined && values[blank.name] !== '' ? values[blank.name] : blank.default
    if (value !== undefined) filled[blank.name] = value
  }
  return filled
}

/** The address as written, with the blanks shown as `{name}` and without defaults. */
export function templateText(template: Template): string {
  return fill(template, (name) => `{${name}}`)
}

/** The host a filled address must have: the template's, which no value can change. */
export function templateHost(template: Template): string {
  return new URL(fill(template, () => 'x')).host
}

function fill(template: Template, value: (name: string) => string): string {
  return template.parts.map((part) => ('text' in part ? part.text : value(part.blank))).join('')
}

function firstBlankOffset(template: Template): number {
  let offset = 0
  for (const part of template.parts) {
    if ('blank' in part) return offset
    offset += part.text.length
  }
  return offset
}

/** Where the scheme, user, host and port of an address end. */
function authorityEnd(address: string): number {
  const start = address.indexOf('://') + 3
  const rest = address.slice(start).search(/[/?#]/)
  return rest === -1 ? address.length : start + rest
}
