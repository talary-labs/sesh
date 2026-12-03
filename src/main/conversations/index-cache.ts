import { readFileSync } from 'node:fs'
import { isRecord, writeJsonFileAtomic, writeJsonFileAtomicAsync } from '../persistence/json-file'
import type { IndexedTranscript } from './conversation-index'
import type { TranscriptSummary } from './transcript-summary'

const VERSION = 1
/** The index changes often while the agent writes; it is saved once changes pause for this long... */
const SAVE_DELAY_MS = 5000
/** ...or after this long at most, while an agent keeps writing. */
const MOST_SAVE_DELAY_MS = 60_000

/**
 * The conversation index saved between runs, so the list is full straight away and only changed transcripts are read
 * again. It is only a cache: a file that cannot be read is ignored and written again later.
 */
export class IndexCache {
  private saveTimer?: NodeJS.Timeout
  /** When the oldest change not yet saved was made. */
  private firstUnsaved?: number
  private pending?: () => IndexedTranscript[]
  private writing?: Promise<void>

  constructor(readonly file: string) {}

  load(): IndexedTranscript[] {
    try {
      const raw: unknown = JSON.parse(readFileSync(this.file, 'utf8'))
      if (!isRecord(raw) || raw.version !== VERSION || !Array.isArray(raw.transcripts)) return []
      const transcripts: unknown[] = raw.transcripts
      return transcripts.filter(isIndexedTranscript)
    } catch {
      return []
    }
  }

  /** Saves what `entries` returns once changes pause, without blocking. */
  scheduleSave(entries: () => IndexedTranscript[]): void {
    this.pending = entries
    this.firstUnsaved ??= Date.now()
    const wait = Math.min(SAVE_DELAY_MS, this.firstUnsaved + MOST_SAVE_DELAY_MS - Date.now())
    clearTimeout(this.saveTimer)
    this.saveTimer = setTimeout(() => void this.saveNow(), Math.max(0, wait))
  }

  /** Saves a waiting change now, blocking, for when sesh quits. */
  flush(): void {
    const entries = this.takePending()
    if (!entries) return
    try {
      writeJsonFileAtomic(this.file, file(entries()))
    } catch (error) {
      console.warn('Could not save the conversation index:', error)
    }
  }

  /** Saves a waiting change without blocking. Resolves once it is written. */
  async saveNow(): Promise<void> {
    // One write at a time; a change made during a write is saved after it.
    while (this.writing) await this.writing
    const entries = this.takePending()
    if (!entries) return
    this.writing = writeJsonFileAtomicAsync(this.file, file(entries()))
      .catch((error: unknown) => console.warn('Could not save the conversation index:', error))
      .finally(() => (this.writing = undefined))
    await this.writing
  }

  private takePending(): (() => IndexedTranscript[]) | undefined {
    clearTimeout(this.saveTimer)
    this.saveTimer = undefined
    this.firstUnsaved = undefined
    const entries = this.pending
    this.pending = undefined
    return entries
  }
}

function file(transcripts: IndexedTranscript[]): object {
  return { version: VERSION, transcripts }
}

function isIndexedTranscript(value: unknown): value is IndexedTranscript {
  return (
    isRecord(value) &&
    typeof value.conversationId === 'string' &&
    typeof value.file === 'string' &&
    typeof value.size === 'number' &&
    typeof value.mtimeMs === 'number' &&
    typeof value.offset === 'number' &&
    isSummary(value.summary)
  )
}

const SUMMARY_FIELDS = ['cwd', 'firstPrompt', 'aiTitle', 'customTitle', 'lastMessageAt'] as const

function isSummary(value: unknown): value is TranscriptSummary {
  return isRecord(value) && SUMMARY_FIELDS.every((key) => value[key] === undefined || typeof value[key] === 'string')
}
