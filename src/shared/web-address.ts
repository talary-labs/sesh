/** A host name with at least one dot, or localhost, optionally with a port, then an optional path. */
const HOST_LIKE = /^(localhost|[^\s/?#:.]+(\.[^\s/?#:.]+)+)(:\d{1,5})?([/?#]\S*)?$/i

/**
 * The web address the user meant by `text`, or undefined when it is not one. Only http and https addresses are taken;
 * text without a scheme that looks like a host becomes a secure address.
 */
export function webAddress(text: string): string | undefined {
  const trimmed = text.trim()
  if (!trimmed || /\s/.test(trimmed)) return undefined
  if (/^https?:\/\//i.test(trimmed)) return parsed(trimmed)
  // Any other scheme (file:, javascript:, edge:) is refused; "localhost:3000" is a host and port, not a scheme.
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !HOST_LIKE.test(trimmed)) return undefined
  return HOST_LIKE.test(trimmed) ? parsed(`https://${trimmed}`) : undefined
}

/** What to tell the user when `text` is not a web address. */
export function notWebAddressMessage(text: string): string {
  return `"${text.trim()}" is not a web address.`
}

function parsed(address: string): string | undefined {
  try {
    const url = new URL(address)
    return url.hostname ? url.toString() : undefined
  } catch {
    return undefined
  }
}
