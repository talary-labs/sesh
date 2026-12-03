import { decodeSegment, parseTemplate } from './template'

/** Parameter names whose values are keys, tokens, signatures, passwords or codes. */
const SECRET_NAME =
  /(^|[_.-])(token|access_?token|id_?token|refresh_?token|key|api_?key|secret|password|passwd|pwd|sig|signature|code|auth|session|session_?id|sid|jwt|credentials?|sas)$/i

const GUID = /^\{?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\}?$/i
const JWT = /^eyJ[\w-]*\.[\w-]*\.[\w-]*$/

/**
 * Why an address must not be saved because it carries what looks like a secret, or undefined when it looks safe. It is
 * checked as it opens with only its defaults, so an empty blank may stand where a secret would, but a default may not.
 */
export function secretIn(address: string): string | undefined {
  let url: URL
  try {
    url = new URL(withDefaultsOnly(address))
  } catch {
    return undefined
  }
  if (url.username || url.password) return refused('a user name or password before the site name')
  for (const [where, params] of [
    ['query', url.searchParams],
    ['fragment', new URLSearchParams(url.hash.slice(1))],
  ] as const) {
    for (const [name, value] of params) {
      if (value && SECRET_NAME.test(name)) return refused(`its ${where} value '${name}' looks like a key or token`)
      if (looksRandom(value)) return refused(`its ${where} value '${name}' looks like a key or token`)
    }
  }
  // Paths often end in long hex ids (Notion pages, commits), so only a JWT counts there.
  for (const segment of url.pathname.split('/')) {
    if (JWT.test(decodeSegment(segment))) return refused('a part of its path looks like a key or token')
  }
  return undefined
}

/** Whether a value looks like a generated secret: a JWT, or a long run of mixed letters and digits that is not hex. */
export function looksRandom(value: string): boolean {
  if (JWT.test(value)) return true
  if (value.length < 32 || GUID.test(value) || /^[0-9a-f-]+$/i.test(value)) return false
  return /^[A-Za-z0-9+/=_.-]+$/.test(value) && /[A-Za-z]/.test(value) && /[0-9]/.test(value)
}

/** Whether a blank value should not be remembered: its blank is named like a secret, or it looks like one. */
export function isSecretValue(blankName: string, value: string): boolean {
  return SECRET_NAME.test(blankName) || looksRandom(value)
}

/** The address with each blank filled with its default, encoded as on opening, and blanks without one left empty. */
function withDefaultsOnly(address: string): string {
  const parsed = parseTemplate(address)
  if ('problem' in parsed) return address.replace(/\{\{|\}\}/g, '').replace(/\{[^{}]*\}/g, '')
  return parsed.template.parts
    .map((part) => {
      if ('text' in part) return part.text
      const fallback = parsed.template.blanks.find(({ name }) => name === part.blank)?.default
      return fallback === undefined ? '' : encodeURIComponent(fallback)
    })
    .join('')
}

function refused(what: string): string {
  return `The address was not saved: ${what}, and bookmarks never keep secrets. Put a blank there instead, such as {token}.`
}
