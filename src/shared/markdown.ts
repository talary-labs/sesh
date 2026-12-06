/** What a Markdown tab shows of its file. */
export type MarkdownContent =
  /** `stamp` is the file's size and time of writing, so pictures it shows are loaded again when it is written. */
  | { state: 'shown'; path: string; text: string; stamp: string }
  | { state: 'missing'; path: string }
  | { state: 'too-large'; path: string; bytes: number }
  | { state: 'unreadable'; path: string; message: string }

/** Files larger than this are not shown: far more than a person reads. */
export const MARKDOWN_MAX_BYTES = 5 * 1024 * 1024

/** The extensions of the files the viewer opens, lower case with their dot. */
export const MARKDOWN_EXTENSIONS: readonly string[] = ['.md', '.markdown']

/** What the agent is told when it asks to show a file that is not Markdown. */
export const NOT_MARKDOWN_MESSAGE = "Only Markdown files (.md, .markdown) open in sesh's viewer."

/** Whether a path names a Markdown file by its extension. */
export function isMarkdownPath(filePath: string): boolean {
  const lower = filePath.toLowerCase()
  return MARKDOWN_EXTENSIONS.some((extension) => lower.endsWith(extension))
}

/** A size for people: "820 bytes", "14 KB", "6.2 MB". */
export function readableSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** The scheme a Markdown tab loads its local pictures through, so sesh decides which it may show. */
export const MARKDOWN_IMAGE_SCHEME = 'sesh-md'

/** The address a Markdown tab loads a local picture from: `source` as the file names it. */
export function markdownImageUrl(tabId: string, source: string, stamp = ''): string {
  const query = new URLSearchParams({ tab: tabId, src: source, v: stamp })
  return `${MARKDOWN_IMAGE_SCHEME}://image/?${query.toString()}`
}
