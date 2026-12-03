import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import type { FolderBookmark, FolderBookmarksFile } from '../../shared/bookmarks/types'
import { checkBookmark, cleanTags, sameName, tagsProblem } from '../../shared/bookmarks/validate'
import { isRecord } from '../persistence/json-file'

/** Where a folder keeps its own bookmarks, relative to the folder. */
const FOLDER_FILE = path.join('.sesh', 'bookmarks.json')

const MAX_FILE_BYTES = 1024 * 1024
const MAX_ENTRIES = 500

interface Cached {
  size: number
  mtimeMs: number
  file: FolderBookmarksFile
}

/**
 * Bookmarks folders carry in their own `.sesh/bookmarks.json`. Read when asked and kept until the file changes; never
 * written.
 */
export class FolderBookmarks {
  private readonly cache = new Map<string, Cached>()

  /** The bookmarks files in `seshFolder` and each folder above it, the nearest first. */
  filesFor(seshFolder: string): FolderBookmarksFile[] {
    const files: FolderBookmarksFile[] = []
    let folder = path.resolve(seshFolder)
    for (;;) {
      const file = this.read(folder)
      if (file) files.push(file)
      const parent = path.dirname(folder)
      if (parent === folder) return files
      folder = parent
    }
  }

  /** The folder's bookmarks file, or undefined when it has none. */
  read(folder: string): FolderBookmarksFile | undefined {
    const file = path.join(folder, FOLDER_FILE)
    let stats
    try {
      stats = statSync(file)
    } catch {
      this.cache.delete(file)
      return undefined
    }
    if (!stats.isFile()) return undefined
    const cached = this.cache.get(file)
    if (cached && cached.size === stats.size && cached.mtimeMs === stats.mtimeMs) return cached.file
    const parsed =
      stats.size > MAX_FILE_BYTES
        ? problem(folder, file, `It is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`)
        : parseFile(folder, file, readText(file))
    this.cache.set(file, { size: stats.size, mtimeMs: stats.mtimeMs, file: parsed })
    return parsed
  }
}

function readText(file: string): string | Error {
  try {
    return readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error))
  }
}

/** A folder's file read into bookmarks and the entries left out, with why. */
function parseFile(folder: string, file: string, text: string | Error): FolderBookmarksFile {
  if (text instanceof Error) return problem(folder, file, `It could not be read: ${text.message}`)
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return problem(folder, file, 'It is not valid JSON.')
  }
  if (!isRecord(value) || value.version !== 1 || !Array.isArray(value.bookmarks)) {
    return problem(folder, file, 'It needs { "version": 1, "bookmarks": [ { "name": ..., "address": ... } ] }.')
  }
  const bookmarks: FolderBookmark[] = []
  const leftOut: FolderBookmarksFile['leftOut'] = []
  for (const entry of value.bookmarks.slice(0, MAX_ENTRIES)) {
    const name = isRecord(entry) && typeof entry.name === 'string' ? entry.name : undefined
    const address = isRecord(entry) && typeof entry.address === 'string' ? entry.address : undefined
    if (name === undefined || address === undefined) {
      leftOut.push({ ...(name ? { name } : {}), reason: 'It needs a "name" and an "address".' })
      continue
    }
    const checked = checkBookmark(name, address)
    if (!checked.ok) {
      leftOut.push({ name, reason: checked.message })
      continue
    }
    if (bookmarks.some((b) => sameName(b.name, checked.name))) {
      leftOut.push({ name, reason: 'Another bookmark in this file has the same name.' })
      continue
    }
    const tags = isRecord(entry) && Array.isArray(entry.tags) ? entry.tags.filter((t) => typeof t === 'string') : []
    const badTags = tagsProblem(tags)
    if (badTags) {
      leftOut.push({ name: checked.name, reason: badTags })
      continue
    }
    bookmarks.push({ folder, name: checked.name, address: checked.address, tags: cleanTags(tags) })
  }
  if (value.bookmarks.length > MAX_ENTRIES) {
    leftOut.push({ reason: `Only the first ${MAX_ENTRIES} bookmarks are read.` })
  }
  return { folder, file, bookmarks, leftOut }
}

function problem(folder: string, file: string, reason: string): FolderBookmarksFile {
  return { folder, file, bookmarks: [], leftOut: [], problem: reason }
}
