import { MAX_FRAME_LENGTH, MAX_WRITE_LENGTH } from './protocol'

/**
 * Splits a stream into lines, handing each to `onLine`. Calls `onTooLong` once, and stops, when a line grows past
 * `maxLength` before its end.
 */
export class LineReader {
  private buffered = ''
  private stopped = false

  constructor(
    private readonly onLine: (line: string) => void,
    private readonly onTooLong: () => void,
    public maxLength = MAX_FRAME_LENGTH,
  ) {}

  push(chunk: string): void {
    if (!this.reading()) return
    // What was buffered holds no line end, so only the new text is searched.
    let end = chunk.indexOf('\n')
    if (end !== -1) end += this.buffered.length
    this.buffered += chunk
    let start = 0
    // `onLine` may stop the reader.
    while (end !== -1 && this.reading()) {
      this.onLine(this.buffered.slice(start, end))
      start = end + 1
      end = this.buffered.indexOf('\n', start)
    }
    if (!this.reading()) return
    this.buffered = this.buffered.slice(start)
    if (this.buffered.length > this.maxLength) {
      this.stop()
      this.onTooLong()
    }
  }

  private reading(): boolean {
    return !this.stopped
  }

  stop(): void {
    this.stopped = true
    this.buffered = ''
  }
}

/** Text in pieces of at most `size`, never splitting a character made of two UTF-16 units. */
export function pieces(text: string, size = MAX_WRITE_LENGTH): string[] {
  const parts: string[] = []
  let start = 0
  while (start < text.length) {
    let end = Math.min(start + size, text.length)
    const last = text.charCodeAt(end - 1)
    if (end < text.length && last >= 0xd800 && last <= 0xdbff) end--
    parts.push(text.slice(start, end))
    start = end
  }
  return parts
}
