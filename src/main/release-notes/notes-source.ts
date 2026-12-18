import { readFile, realpath, stat } from 'node:fs/promises'
import path from 'node:path'
import { isNotesPath, notesUrl } from '../../shared/release-notes'
import { isInside } from '../markdown/markdown-images'

/** Where the release notes are read from. Resolves to undefined for a file that is not there or may not be read. */
export interface NotesSource {
  /** The bytes of a notes file, by its path below the notes folder, when it is at most `maxBytes`. */
  read(relative: string, maxBytes: number): Promise<Buffer | undefined>
}

/** How long sesh waits for the notes' server before it uses its own copy. */
export const NOTES_TIMEOUT_MS = 8000

/** The largest index, page and picture sesh takes. */
export const NOTES_LIMITS = { index: 512 * 1024, page: 256 * 1024, picture: 8 * 1024 * 1024 }

/** The part of `fetch` the notes need, so tests can stand in for the network. */
export type NotesFetch = (
  url: string,
  init: { signal: AbortSignal; redirect: 'error'; credentials: 'omit' },
) => Promise<{
  ok: boolean
  headers: { get(name: string): string | null }
  body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }>; cancel(): Promise<unknown> } } | null
}>

/**
 * The notes as the public repo holds them. Only paths of the notes are asked for, redirects are refused, and an
 * answer that is late or larger than allowed is dropped.
 */
export function webNotes(fetchNotes: NotesFetch, timeoutMs = NOTES_TIMEOUT_MS): NotesSource {
  return {
    async read(relative, maxBytes) {
      const url = notesUrl(relative)
      if (!url) return undefined
      try {
        const signal = AbortSignal.timeout(timeoutMs)
        const response = await fetchNotes(url, { signal, redirect: 'error', credentials: 'omit' })
        if (!response.ok || !response.body) return undefined
        if (Number(response.headers.get('content-length') ?? 0) > maxBytes) return undefined
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        let size = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          size += value?.byteLength ?? 0
          // More than was said, or than is allowed: not the file sesh asked for.
          if (size > maxBytes) {
            await reader.cancel()
            return undefined
          }
          if (value) chunks.push(value)
        }
        return Buffer.concat(chunks)
      } catch {
        return undefined
      }
    },
  }
}

/** The notes in a folder on this computer, for tests and for builds that must not use the network. */
export function folderNotes(folder: string): NotesSource {
  return {
    async read(relative, maxBytes) {
      if (!isNotesPath(relative)) return undefined
      try {
        const root = await realpath(folder)
        const file = await realpath(path.join(root, relative))
        if (!isInside(root, file)) return undefined
        const info = await stat(file)
        return info.isFile() && info.size <= maxBytes ? await readFile(file) : undefined
      } catch {
        return undefined
      }
    },
  }
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
/** How every PNG ends: an empty chunk named IEND, with its check sum. */
const PNG_END = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])

/**
 * Whether bytes are a whole PNG picture, by how they start and end, whatever the file is called. A picture cut short,
 * as by a write that never finished, is not one.
 */
export function isPng(bytes: Buffer): boolean {
  if (bytes.length < PNG_SIGNATURE.length + PNG_END.length) return false
  const starts = bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  return starts && bytes.subarray(bytes.length - PNG_END.length).equals(PNG_END)
}

const UTF8 = new TextDecoder('utf-8', { fatal: true })

/** The text of a page, or undefined when the bytes are not text: they hold a zero byte, or are not UTF-8. */
export function pageText(bytes: Buffer): string | undefined {
  if (bytes.includes(0)) return undefined
  try {
    return UTF8.decode(bytes)
  } catch {
    return undefined
  }
}
