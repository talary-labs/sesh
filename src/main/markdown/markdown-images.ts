import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { MARKDOWN_IMAGE_SCHEME } from '../../shared/markdown'
import { isDevicePath } from '../../shared/remote-paths'

/** Pictures larger than this are not shown. */
const MAX_IMAGE_BYTES = 20 * 1024 * 1024

const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
}

/** A picture is only ever shown as a picture: nothing in it runs, and it is never taken for another type. */
export const PICTURE_HEADERS = {
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
  'x-content-type-options': 'nosniff',
}

/** Where a Markdown tab's file is, and its sesh's folder. */
export interface MarkdownPlace {
  file: string
  seshFolder: string
}

/** The file access `allowedImage` needs, so tests can see that a refused path is never touched. */
export interface ImageFiles {
  realpath(filePath: string): Promise<string>
  stat(filePath: string): Promise<{ isFile(): boolean; size: number }>
}

const DISK: ImageFiles = { realpath, stat }

/**
 * The real path of a picture a Markdown file names, when sesh may show it: a picture file of at most `maxBytes`, inside
 * the Markdown file's folder or the sesh's folder, both as written and once links are followed. Undefined otherwise. A
 * path outside both folders, such as one on another computer's share, is refused before anything reads it.
 */
export async function allowedImage(
  place: MarkdownPlace,
  source: string,
  maxBytes = MAX_IMAGE_BYTES,
  files: ImageFiles = DISK,
): Promise<string | undefined> {
  const resolved = path.resolve(path.dirname(place.file), source)
  if (!IMAGE_TYPES[path.extname(resolved).toLowerCase()] || isDevicePath(resolved)) return undefined
  const roots = [path.dirname(place.file), place.seshFolder]
    .map((root) => path.resolve(root))
    .filter((root) => !isDevicePath(root))
  if (!roots.some((root) => isInside(root, resolved))) return undefined
  try {
    const real = await files.realpath(resolved)
    if (!IMAGE_TYPES[path.extname(real).toLowerCase()] || isDevicePath(real)) return undefined
    const realRoots = await Promise.all(roots.map((root) => files.realpath(root).catch(() => undefined)))
    if (!realRoots.some((root) => root !== undefined && isInside(root, real))) return undefined
    const info = await files.stat(real)
    return info.isFile() && info.size <= maxBytes ? real : undefined
  } catch {
    return undefined
  }
}

/** Answers a request for a Markdown tab's picture, found through `placeOf`; 404 for anything sesh may not show. */
export async function answerImageRequest(
  url: string,
  placeOf: (tabId: string) => MarkdownPlace | undefined,
): Promise<Response> {
  const notShown = new Response(null, { status: 404, headers: PICTURE_HEADERS })
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return notShown
  }
  if (parsed.protocol !== `${MARKDOWN_IMAGE_SCHEME}:`) return notShown
  const place = placeOf(parsed.searchParams.get('tab') ?? '')
  const source = parsed.searchParams.get('src')
  if (!place || !source) return notShown
  const file = await allowedImage(place, source)
  if (!file) return notShown
  const type = IMAGE_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'
  return new Response(new Uint8Array(await readFile(file)), { headers: { ...PICTURE_HEADERS, 'content-type': type } })
}

/** Whether `file` lies below `root`. A name that merely starts with two dots, such as `..logo.png`, is below it. */
export function isInside(root: string, file: string): boolean {
  const relative = path.relative(root, file)
  if (relative === '' || path.isAbsolute(relative)) return false
  return relative !== '..' && !relative.startsWith(`..${path.sep}`)
}
