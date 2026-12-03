import { open } from 'node:fs/promises'

/** The tail read starts this big and grows until it holds a whole message line, up to the most. */
const FIRST_TAIL_BYTES = 64 * 1024
const MOST_TAIL_BYTES = 4 * 1024 * 1024

/**
 * The complete lines at the end of a file, read backwards from `size`: at least one line that passes `wanted`, when
 * the file has one within the most bytes read. A line still being written at the end is left out.
 */
export async function readTailLines(file: string, size: number, wanted: (line: string) => boolean): Promise<string[]> {
  const handle = await open(file, 'r')
  try {
    for (let bytes = FIRST_TAIL_BYTES; ; bytes *= 4) {
      const start = Math.max(0, size - bytes)
      const buffer = Buffer.alloc(size - start)
      await handle.read(buffer, 0, buffer.length, start)
      const lines = buffer.toString('utf8').split('\n')
      lines.pop() // After the last newline: empty, or a line still being written.
      if (start > 0) lines.shift() // Before the first newline: the end of a line that started earlier.
      if (start === 0 || bytes >= MOST_TAIL_BYTES || lines.some(wanted)) return lines
    }
  } finally {
    await handle.close()
  }
}
