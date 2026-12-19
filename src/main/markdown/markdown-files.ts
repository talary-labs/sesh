import { EventEmitter } from 'node:events'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { MARKDOWN_MAX_BYTES, type MarkdownContent } from '../../shared/markdown'
import type { OpenSesh } from '../../shared/sesh'
import { WatchWithFallback, type WatchTiming } from '../persistence/watch'

const DEFAULT_TIMING: WatchTiming = { debounceMs: 150, pollMs: 2000 }
/**
 * A file written twice within one step of the system's clock, to the same size, has the same times after both. So a
 * file changed this short a time ago is read again at the next look, whatever its times say.
 */
const JUST_CHANGED_MS = 2000
const BYTE_ORDER_MARK = new RegExp(`^${String.fromCharCode(0xfeff)}`)

interface Followed {
  path: string
  watch: WatchWithFallback
  content?: MarkdownContent
  /** What the file was on disk when last read, so a check that finds it the same reads nothing. */
  seen?: string
  /** Counts the reads started, so each has its place in their order. */
  reads: number
  /**
   * The newest read whose result was taken. An older one that ends later is dropped; a read is never dropped for a
   * newer one that has only started, or reads that take longer than the time between them would all be dropped.
   */
  taken: number
}

/**
 * Follows the files of every open Markdown tab and emits 'changed' with a tab's content whenever what it shows
 * changes: new text, or the file going missing, growing too large or becoming unreadable.
 */
export class MarkdownFiles extends EventEmitter<{ changed: [tabId: string, content: MarkdownContent] }> {
  private readonly followed = new Map<string, Followed>()

  constructor(
    private readonly timing: WatchTiming = DEFAULT_TIMING,
    private readonly maxBytes = MARKDOWN_MAX_BYTES,
    /** Reads a file; a test gives a slow one. */
    private readonly readNow: typeof readMarkdown = readMarkdown,
  ) {
    super()
  }

  /** Follows the Markdown tabs of the open seshes and stops following tabs that closed. */
  update(open: OpenSesh[]): void {
    const tabs = new Map(open.flatMap(({ markdown }) => markdown.map((tab) => [tab.id, tab.path] as const)))
    for (const [tabId, entry] of this.followed) {
      if (tabs.get(tabId) === entry.path) continue
      entry.watch.stop()
      this.followed.delete(tabId)
    }
    for (const [tabId, filePath] of tabs) if (!this.followed.has(tabId)) this.follow(tabId, filePath)
  }

  /** What the tab shows now; undefined when it is not an open Markdown tab. */
  async read(tabId: string): Promise<MarkdownContent | undefined> {
    const entry = this.followed.get(tabId)
    if (!entry) return undefined
    return entry.content ?? (await this.refresh(tabId, entry))
  }

  stop(): void {
    for (const { watch } of this.followed.values()) watch.stop()
    this.followed.clear()
  }

  private follow(tabId: string, filePath: string): void {
    // The folder, not the file: saving often writes a new file and renames it over the old one.
    const entry: Followed = {
      path: filePath,
      watch: new WatchWithFallback(path.dirname(filePath), this.timing),
      reads: 0,
      taken: 0,
    }
    this.followed.set(tabId, entry)
    entry.watch.start(() => void this.refresh(tabId, entry, { onlyWhenChanged: true }))
    void this.refresh(tabId, entry)
  }

  /** Reads the file again and emits its content when it differs from what the tab shows. */
  private async refresh(
    tabId: string,
    entry: Followed,
    { onlyWhenChanged = false } = {},
  ): Promise<MarkdownContent | undefined> {
    const read = ++entry.reads
    const found = await this.readNow(entry.path, this.maxBytes, onlyWhenChanged ? entry.seen : undefined)
    if (this.followed.get(tabId) !== entry || read < entry.taken) return entry.content
    entry.taken = read
    if (found === 'unchanged') return entry.content
    entry.seen = found.seen
    if (entry.content && JSON.stringify(entry.content) === JSON.stringify(found.content)) return entry.content
    entry.content = found.content
    this.emit('changed', tabId, found.content)
    return found.content
  }
}

/**
 * Reads a Markdown file into what its tab shows, with `seen`: which file it is, its size and its times of change.
 * 'unchanged' when `seen` equals `lastSeen`, as when nothing wrote the file or replaced it. A file changed just
 * before `now` gets no `seen`, so it is never taken as unchanged.
 */
export async function readMarkdown(
  filePath: string,
  maxBytes: number,
  lastSeen?: string,
  now = Date.now(),
): Promise<{ content: MarkdownContent; seen?: string } | 'unchanged'> {
  try {
    const info = await stat(filePath)
    if (!info.isFile()) return { content: { state: 'missing', path: filePath } }
    const stamp = `${info.size}:${info.mtimeMs}`
    const settled = now - Math.max(info.mtimeMs, info.ctimeMs) > JUST_CHANGED_MS
    const seen = settled ? `${info.ino}:${stamp}:${info.ctimeMs}` : undefined
    if (seen !== undefined && seen === lastSeen) return 'unchanged'
    if (info.size > maxBytes) {
      return { content: { state: 'too-large', path: filePath, bytes: info.size }, ...(seen ? { seen } : {}) }
    }
    const text = (await readFile(filePath, 'utf8')).replace(BYTE_ORDER_MARK, '')
    return { content: { state: 'shown', path: filePath, text, stamp }, ...(seen ? { seen } : {}) }
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    if (code === 'ENOENT' || code === 'ENOTDIR') return { content: { state: 'missing', path: filePath } }
    return { content: { state: 'unreadable', path: filePath, message: (error as Error).message } }
  }
}
