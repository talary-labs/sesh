/** A part of an address that looks like it changes, offered as a blank. */
export interface BlankSuggestion {
  /** The text in the address, as written there. */
  value: string
  /** A name for the blank. */
  name: string
  /** Where the part starts in the address. */
  start: number
}

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
/** Path words that name an action on an item rather than the item. */
const ACTION_WORDS = new Set(['edit', 'view', 'show', 'details', 'results', 'detail'])

/** Whether a path segment or query value looks like an identifier that changes from page to page. */
export function looksVariable(value: string, inPath: boolean): boolean {
  if (/^\d+$/.test(value)) return !inPath || value.length >= 2
  return GUID.test(value) || (inPath && /^[0-9a-f]{16,}$/i.test(value))
}

/** The parts of an address (path numbers and identifiers, query numbers) that could become blanks, with names. */
export function suggestBlanks(address: string): BlankSuggestion[] {
  if (!URL.canParse(address)) return []
  const suggestions: BlankSuggestion[] = []
  const unique = uniqueNames()
  const hostStart = address.indexOf('//') + 2
  const pathEnd = address.slice(hostStart).search(/[?#]/)
  const authority = address.slice(hostStart, pathEnd === -1 ? undefined : hostStart + pathEnd)
  const slash = authority.indexOf('/')
  const rawPath = slash === -1 ? '' : authority.slice(slash)
  const segments = rawPath.split('/')
  let offset = hostStart + (slash === -1 ? authority.length : slash)
  segments.forEach((segment, index) => {
    if (segment && !/[{}]/.test(segment) && looksVariable(segment, true)) {
      suggestions.push({ value: segment, name: unique(pathBlankName(segments.slice(0, index))), start: offset })
    }
    offset += segment.length + 1
  })
  const queryStart = address.indexOf('?')
  if (queryStart !== -1) {
    let at = queryStart + 1
    const query = address.slice(queryStart + 1).split('#')[0] ?? ''
    for (const pair of query.split('&')) {
      const eq = pair.indexOf('=')
      if (eq > 0) {
        const value = pair.slice(eq + 1)
        if (value && looksVariable(value, false)) {
          suggestions.push({ value, name: unique(blankName(pair.slice(0, eq))), start: at + eq + 1 })
        }
      }
      at += pair.length + 1
    }
  }
  return suggestions
}

/** Gives each name asked for back, with a number added when it was given before: id, id2, id3. */
export function uniqueNames(): (name: string) => string {
  const used = new Set<string>()
  return (name) => {
    let candidate = name
    for (let n = 2; used.has(candidate); n++) candidate = `${name}${n}`
    used.add(candidate)
    return candidate
  }
}

/** The address with one suggested part replaced by a blank of that name. */
export function applySuggestion(address: string, suggestion: BlankSuggestion, name = suggestion.name): string {
  const end = suggestion.start + suggestion.value.length
  return `${address.slice(0, suggestion.start)}{${name}}${address.slice(end)}`
}

/** A blank name from the path before a part: the nearest word that is not an action, singular. */
export function pathBlankName(before: readonly string[]): string {
  for (let i = before.length - 1; i >= 0; i--) {
    const word = (before[i] ?? '').replace(/^_+/, '').toLowerCase()
    if (!word || ACTION_WORDS.has(word) || looksVariable(word, true)) continue
    const name = blankName(word.replace(/s$/, ''))
    if (name) return name
  }
  return 'id'
}

/** Text made into a valid blank name, or 'id' when nothing usable is left. */
export function blankName(text: string): string {
  const cleaned = text.replace(/[^A-Za-z0-9_-]/g, '').replace(/^[^A-Za-z]+/, '')
  return cleaned || 'id'
}
