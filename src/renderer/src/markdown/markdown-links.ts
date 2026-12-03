import { isMarkdownPath } from '../../../shared/markdown'
import { isRemoteOrDevicePath } from '../../../shared/remote-paths'

/** What a link or picture address in a Markdown file points at, as far as sesh will follow it. */
export type LinkTarget =
  | { kind: 'web'; url: string }
  | { kind: 'heading'; slug: string }
  | { kind: 'markdown'; path: string }
  | { kind: 'local'; path: string }
  | { kind: 'none' }

const WEB = /^https?:\/\//i
const DRIVE = /^[a-zA-Z]:[\\/]/
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/

/**
 * Keeps web addresses, headings and local paths; any other scheme, and any path to another computer, becomes an empty
 * address, so it can neither run nor reach out.
 */
export function safeUrl(url: string): string {
  if (isRemoteOrDevicePath(url) || isRemoteOrDevicePath(decodeOrKeep(url))) return ''
  if (WEB.test(url) || url.startsWith('#') || DRIVE.test(url) || !SCHEME.test(url)) return url
  return ''
}

/** What a link in the file in `folder` points at. */
export function linkTarget(href: string | undefined, folder: string): LinkTarget {
  if (!href) return { kind: 'none' }
  if (WEB.test(href)) return { kind: 'web', url: href }
  if (href.startsWith('#')) return { kind: 'heading', slug: decodeOrKeep(href.slice(1)).toLowerCase() }
  if (SCHEME.test(href) && !DRIVE.test(href)) return { kind: 'none' }
  // A path to another computer would sign in to it with the user's credentials.
  if (isRemoteOrDevicePath(href) || isRemoteOrDevicePath(decodeOrKeep(href))) return { kind: 'none' }
  const local = localPath(href.replace(/[?#].*$/, ''), folder)
  return isMarkdownPath(local) ? { kind: 'markdown', path: local } : { kind: 'local', path: local }
}

/** The path a local link names: as it is when full, else in `folder`. Left for the main process to tidy and check. */
export function localPath(href: string, folder: string): string {
  const decoded = decodeOrKeep(href)
  if (DRIVE.test(decoded) || decoded.startsWith('/') || decoded.startsWith('\\')) return decoded
  const separator = folder.includes('\\') ? '\\' : '/'
  return `${folder.replace(/[\\/]+$/, '')}${separator}${decoded}`
}

/** The folder of a file's full path. */
export function folderOf(filePath: string): string {
  const end = Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\'))
  return end <= 0 ? filePath : filePath.slice(0, end)
}

/** A heading's anchor as GitHub makes it: lower case, punctuation dropped, spaces as hyphens. */
export function headingSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-')
}

/** What following a link does, for its tooltip. */
export function linkTooltip(target: LinkTarget): string {
  switch (target.kind) {
    case 'web':
      return `Open ${target.url} in a web window of this sesh`
    case 'markdown':
      return `Show ${target.path} as a Markdown tab of this sesh`
    case 'heading':
      return 'Go to this heading'
    default:
      return 'sesh opens only web pages and Markdown files from here'
  }
}

/** `text` with its percent escapes decoded, or as it is when they are broken. */
export function decodeOrKeep(text: string): string {
  try {
    return decodeURIComponent(text)
  } catch {
    return text
  }
}
