import { EventEmitter } from 'node:events'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'
import { JsonLinesFollower } from '../persistence/json-lines-follower'
import { readTailLines } from './transcript-tail'
import { isTitleLine } from './transcript'
import { addToSummary, isMessageLine, isSummaryLine, type TranscriptSummary } from './transcript-summary'

/** One transcript file as far as it has been read. Plain data, so it can be cached as JSON. */
export interface IndexedTranscript {
  conversationId: string
  file: string
  /** The file's size and modification time when it was last read, to tell whether it changed since. */
  size: number
  mtimeMs: number
  /** Where reading stopped, at the end of a line. Reading on from here picks up only what was added. */
  offset: number
  summary: TranscriptSummary
}

/** Small reads keep each slice of work on the main process short, so terminal output is never held up. */
const CHUNK_BYTES = 256 * 1024
/** During a long scan, the list is told about what has been read so far at most this often. */
const PROGRESS_EVERY_MS = 500
const TRANSCRIPT_EXTENSION = '.jsonl'

/**
 * Every conversation the agent keeps under its projects folder (`<projects>/<folder key>/<id>.jsonl`), summarised for
 * the list. Transcripts are large, so only what the list shows is parsed. Emits 'changed' after each batch of changes.
 */
export class ConversationIndex extends EventEmitter<{ changed: [] }> {
  private readonly entries = new Map<string, IndexedTranscript>()
  /** The newest transcript of each conversation, for conversations the agent keeps in more than one folder. */
  private readonly byConversation = new Map<string, IndexedTranscript>()
  private readonly queue = new Set<string>()
  private draining?: Promise<void>
  private changed = false
  private lastEmit = 0

  constructor(
    readonly projectsDir: string,
    cached: IndexedTranscript[] = [],
  ) {
    super()
    for (const entry of cached) this.put(entry)
  }

  /** Every transcript file. */
  all(): IndexedTranscript[] {
    return [...this.entries.values()]
  }

  /** One transcript per conversation: the newest, where the agent keeps a conversation in more than one folder. */
  conversations(): IndexedTranscript[] {
    return [...this.byConversation.values()]
  }

  get(conversationId: string): IndexedTranscript | undefined {
    return this.byConversation.get(conversationId)
  }

  /**
   * Checks every project folder: new and changed files are read, removed ones forgotten. Resolves to whether every
   * folder could be read, so that what the scan did not find is known to be gone.
   */
  async scanAll(): Promise<boolean> {
    const folders = await readDir(this.projectsDir)
    const listings = await Promise.all(
      (folders ?? []).map((name) => this.readTranscripts(path.join(this.projectsDir, name))),
    )
    const files = listings.flatMap((listing) => listing ?? [])
    await this.forgetMissing(() => true, files)
    await this.readChanged(files)
    return folders !== undefined && listings.every((listing) => listing !== undefined)
  }

  /** Checks one project folder, for example after a change in it was seen. */
  async scanFolder(folder: string): Promise<void> {
    const files = await this.listTranscripts(folder)
    await this.forgetMissing((entry) => path.dirname(entry.file) === folder, files)
    await this.readChanged(files)
  }

  /** Checks one transcript file, for example after the agent wrote to it. */
  async scanFile(file: string): Promise<void> {
    const current = await statFile(file)
    if (current) {
      await this.readChanged([current])
    } else if (this.entries.has(file)) {
      this.forget(file)
      this.emitIfChanged()
    }
  }

  private async listTranscripts(folder: string): Promise<FileStat[]> {
    return (await this.readTranscripts(folder)) ?? []
  }

  /** The transcripts in a folder, or undefined when the folder cannot be read. */
  private async readTranscripts(folder: string): Promise<FileStat[] | undefined> {
    const names = await readDir(folder)
    if (!names) return undefined
    const transcripts = names.filter((name) => name.endsWith(TRANSCRIPT_EXTENSION))
    const stats = await Promise.all(transcripts.map((name) => statFile(path.join(folder, name))))
    return stats.filter((file): file is FileStat => file !== undefined)
  }

  /**
   * Forgets transcripts in scope that were not listed. Each is checked again first: another scan may have found it
   * after this listing was taken.
   */
  private async forgetMissing(inScope: (entry: IndexedTranscript) => boolean, listed: FileStat[]): Promise<void> {
    const listedFiles = new Set(listed.map(({ file }) => file))
    const unlisted = this.all().filter((entry) => inScope(entry) && !listedFiles.has(entry.file))
    for (const { file } of unlisted) if (!(await statFile(file))) this.forget(file)
  }

  /** Queues files that changed, newest first so recent conversations show up first, and reads them. */
  private async readChanged(files: FileStat[]): Promise<void> {
    const changed = files.filter(({ file, size, mtimeMs }) => {
      const entry = this.entries.get(file)
      return !entry || entry.size !== size || entry.mtimeMs !== mtimeMs
    })
    changed.sort((a, b) => b.mtimeMs - a.mtimeMs)
    for (const { file } of changed) this.queue.add(file)
    await this.drain()
    this.emitIfChanged()
  }

  private drain(): Promise<void> {
    if (this.queue.size === 0) return this.draining ?? Promise.resolve()
    this.draining ??= this.drainQueue()
    return this.draining
  }

  /** Reads queued files until none is left. One file that cannot be read does not stop the others. */
  private async drainQueue(): Promise<void> {
    for (let file = first(this.queue); file !== undefined; file = first(this.queue)) {
      this.queue.delete(file)
      try {
        await this.read(file)
      } catch (error) {
        console.warn(`Could not read the transcript ${file}:`, error)
      }
      if (Date.now() - this.lastEmit >= PROGRESS_EVERY_MS) this.emitIfChanged()
    }
    // Cleared in the same step as the last check of the queue, so a file queued from now on starts a new drain.
    this.draining = undefined
  }

  private async read(file: string): Promise<void> {
    const current = await statFile(file)
    if (!current) {
      this.forget(file)
      return
    }
    const previous = this.entries.get(file)
    const readOn = previous !== undefined && previous.offset > 0 && previous.offset <= current.size
    const summary: TranscriptSummary = readOn ? { ...previous.summary } : {}
    const follower = new JsonLinesFollower(file, (record) => addToSummary(summary, record), {
      // Messages matter only until the first prompt; after it, only titles do.
      mightMatch: (line) => (summary.firstPrompt === undefined ? isSummaryLine(line) : isTitleLine(line)),
      chunkBytes: CHUNK_BYTES,
      startOffset: readOn ? previous.offset : 0,
    })
    while (await follower.readNextAsync());
    for (const line of await readTailLines(file, current.size, isMessageLine)) {
      if (isMessageLine(line)) addToSummary(summary, parseLine(line))
    }
    this.put({
      conversationId: path.basename(file, TRANSCRIPT_EXTENSION),
      file,
      size: current.size,
      mtimeMs: current.mtimeMs,
      offset: follower.lineEndOffset,
      summary,
    })
    this.changed = true
  }

  private put(entry: IndexedTranscript): void {
    this.entries.set(entry.file, entry)
    const newest = this.byConversation.get(entry.conversationId)
    if (!newest || newest.file === entry.file || entry.mtimeMs >= newest.mtimeMs) {
      this.byConversation.set(entry.conversationId, entry)
    }
  }

  private forget(file: string): void {
    const entry = this.entries.get(file)
    if (!entry) return
    this.entries.delete(file)
    this.changed = true
    if (this.byConversation.get(entry.conversationId)?.file !== file) return
    this.byConversation.delete(entry.conversationId)
    for (const other of this.entries.values()) if (other.conversationId === entry.conversationId) this.put(other)
  }

  private emitIfChanged(): void {
    if (!this.changed) return
    this.changed = false
    this.lastEmit = Date.now()
    this.emit('changed')
  }
}

interface FileStat {
  file: string
  size: number
  mtimeMs: number
}

function first<T>(set: Set<T>): T | undefined {
  for (const item of set) return item
  return undefined
}

function parseLine(line: string): unknown {
  try {
    return JSON.parse(line)
  } catch {
    return undefined
  }
}

/** A folder's contents, none for a file, or undefined when the folder cannot be read. */
async function readDir(dir: string): Promise<string[] | undefined> {
  try {
    return await readdir(dir)
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOTDIR' ? [] : undefined
  }
}

async function statFile(file: string): Promise<FileStat | undefined> {
  try {
    const stats = await stat(file)
    return stats.isFile() ? { file, size: stats.size, mtimeMs: stats.mtimeMs } : undefined
  } catch {
    return undefined
  }
}
