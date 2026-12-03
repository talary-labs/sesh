import { closeSync, openSync, readSync, statSync } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import { StringDecoder } from 'node:string_decoder'

/** By default at most this much is read per call, so a large file never blocks the main process for long. */
const DEFAULT_CHUNK_BYTES = 1024 * 1024
const NEWLINE = 0x0a

export interface FollowerOptions {
  /** A cheap test that skips lines before they are parsed, for files where few lines matter. */
  mightMatch?: (line: string) => boolean
  /** The most bytes read per call. */
  chunkBytes?: number
  /** Where reading starts: the end of a line already read by an earlier follower of the same file. */
  startOffset?: number
}

/**
 * Reads a JSON-lines file that another process appends to, handing each new complete record to `onRecord`. Call
 * `readNew` (or `readNextAsync`) whenever the file may have grown. Lines that are not valid JSON are skipped. A file
 * that shrank is read again from the start.
 */
export class JsonLinesFollower {
  private offset: number
  private partialLine = ''
  /** The byte just after the last complete line read. */
  private lineEnd: number
  private decoder = new StringDecoder('utf8')
  private readonly chunkBytes: number

  constructor(
    readonly file: string,
    private readonly onRecord: (record: unknown) => void,
    private readonly options: FollowerOptions = {},
  ) {
    this.offset = options.startOffset ?? 0
    this.lineEnd = this.offset
    this.chunkBytes = options.chunkBytes ?? DEFAULT_CHUNK_BYTES
  }

  /**
   * Where the line after the last complete one starts. A line still being written is not counted, so a later follower
   * that starts here with `startOffset` reads it whole.
   */
  get lineEndOffset(): number {
    return this.lineEnd
  }

  /** Reads the next chunk of new lines. Returns true when more is waiting to be read. */
  readNew(): boolean {
    let size: number
    try {
      size = statSync(this.file).size
    } catch {
      return false
    }
    const end = this.nextChunkEnd(size)
    if (end === undefined) return false
    const buffer = Buffer.alloc(end - this.offset)
    const fd = openSync(this.file, 'r')
    try {
      readSync(fd, buffer, 0, buffer.length, this.offset)
    } finally {
      closeSync(fd)
    }
    this.consume(buffer, end)
    return end < size
  }

  /** Like `readNew`, but reads without blocking, so other work runs while the disk is busy. */
  async readNextAsync(): Promise<boolean> {
    let size: number
    try {
      size = (await stat(this.file)).size
    } catch {
      return false
    }
    const end = this.nextChunkEnd(size)
    if (end === undefined) return false
    const buffer = Buffer.alloc(end - this.offset)
    let handle
    try {
      handle = await open(this.file, 'r')
    } catch {
      return false
    }
    try {
      await handle.read(buffer, 0, buffer.length, this.offset)
    } finally {
      await handle.close()
    }
    this.consume(buffer, end)
    return end < size
  }

  /** Where the next chunk ends, or undefined when there is nothing new. Starts again when the file shrank. */
  private nextChunkEnd(size: number): number | undefined {
    if (size < this.offset) this.restart()
    if (size === this.offset) return undefined
    return Math.min(size, this.offset + this.chunkBytes)
  }

  private consume(buffer: Buffer, end: number): void {
    const text = this.partialLine + this.decoder.write(buffer)
    const lastNewline = buffer.lastIndexOf(NEWLINE)
    if (lastNewline !== -1) this.lineEnd = this.offset + lastNewline + 1
    this.offset = end
    const lines = text.split('\n')
    this.partialLine = lines.pop() ?? ''
    for (const line of lines) this.parseLine(line)
  }

  private parseLine(line: string): void {
    if (line.trim() === '' || this.options.mightMatch?.(line) === false) return
    let record: unknown
    try {
      record = JSON.parse(line)
    } catch {
      return
    }
    this.onRecord(record)
  }

  private restart(): void {
    this.offset = 0
    this.partialLine = ''
    this.lineEnd = 0
    this.decoder = new StringDecoder('utf8')
  }
}
