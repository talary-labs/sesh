import { secretIn } from './secrets'
import { parseTemplate, type Template } from './template'

/** Longest bookmark name, tag or blank value. */
export const MAX_NAME_LENGTH = 100
export const MAX_TAGS = 20

/** Control and other invisible characters, which could change what the agent is told. */
const CONTROL = /\p{C}/u

/** A bookmark's name and address checked, or what is wrong with which of the two. */
export type CheckedBookmark =
  | { ok: true; name: string; address: string; template: Template }
  | { ok: false; field: 'name' | 'address'; message: string }

/** Checks what any bookmark needs, wherever it comes from: a name, and a web address without secrets. */
export function checkBookmark(name: string, address: string): CheckedBookmark {
  const trimmedName = name.trim()
  if (!trimmedName) return { ok: false, field: 'name', message: 'Give the bookmark a name.' }
  if (CONTROL.test(trimmedName)) {
    return { ok: false, field: 'name', message: 'A name cannot hold line breaks, tabs or other control characters.' }
  }
  if (trimmedName.length > MAX_NAME_LENGTH) {
    return { ok: false, field: 'name', message: `A name can be at most ${MAX_NAME_LENGTH} characters.` }
  }
  const trimmedAddress = address.trim()
  if (!trimmedAddress) return { ok: false, field: 'address', message: 'Give the bookmark an address.' }
  if (CONTROL.test(trimmedAddress)) {
    return {
      ok: false,
      field: 'address',
      message: 'An address cannot hold line breaks, tabs or other control characters.',
    }
  }
  const parsed = parseTemplate(trimmedAddress)
  if ('problem' in parsed) return { ok: false, field: 'address', message: parsed.problem }
  const secret = secretIn(trimmedAddress)
  if (secret) return { ok: false, field: 'address', message: secret }
  return { ok: true, name: trimmedName, address: trimmedAddress, template: parsed.template }
}

/** Why tags cannot be kept (a control character in one), or undefined when they can. */
export function tagsProblem(tags: readonly string[]): string | undefined {
  return tags.some((tag) => CONTROL.test(tag.trim()))
    ? 'A tag cannot hold line breaks, tabs or other control characters.'
    : undefined
}

/** Tags trimmed, without empty or repeated ones (ignoring case), at most `MAX_TAGS`. */
export function cleanTags(tags: readonly string[]): string[] {
  const seen = new Set<string>()
  const kept: string[] = []
  for (const tag of tags) {
    const trimmed = tag.trim().slice(0, MAX_NAME_LENGTH)
    const key = trimmed.toLocaleLowerCase()
    if (!trimmed || seen.has(key)) continue
    seen.add(key)
    kept.push(trimmed)
  }
  return kept.slice(0, MAX_TAGS)
}

/** Two bookmark names that are the same, ignoring case. */
export function sameName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase()
}
