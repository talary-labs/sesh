import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { folderKey } from '../../shared/folders'
import { MAX_PINNED, type Bookmark, type BookmarkDraft, type SaveBookmarkResult } from '../../shared/bookmarks/types'
import { checkBookmark, cleanTags, sameName, tagsProblem } from '../../shared/bookmarks/validate'
import type { ReportProblem } from '../app/notices'
import { isRecord, keepCopy } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'

/** Most own bookmarks kept; far above what anyone searches through. */
const MAX_BOOKMARKS = 2000
const MAX_FOLDERS = 20

/** The owner's own bookmarks, kept in `bookmarks.json` in sesh's data folder. Emits 'changed' with all of them. */
export class BookmarkStore extends EventEmitter<{ changed: [bookmarks: Bookmark[]]; deleted: [id: string] }> {
  private readonly store: VersionedStore<Bookmark[]>

  constructor(userDataDir: string, report: ReportProblem) {
    super()
    let dropped = 0
    const path = join(userDataDir, 'bookmarks.json')
    this.store = new VersionedStore(
      {
        path,
        what: 'Your bookmarks',
        version: 1,
        field: 'bookmarks',
        parse: (saved) => {
          if (!Array.isArray(saved)) return undefined
          const bookmarks = parseBookmarks(saved)
          dropped = saved.length - bookmarks.length
          return bookmarks
        },
        initial: () => [],
      },
      report,
    )
    if (dropped > 0) {
      // Saving writes only the bookmarks kept, so the file as it was is copied first.
      const copy = keepCopy(path)
      const kept = copy ? ` A copy of the file as it was is in ${copy}.` : ''
      report(`${dropped} of your bookmarks could not be read and were left out. The others are kept.${kept}`)
    }
  }

  list(): Bookmark[] {
    return this.store.value.map((bookmark) => ({ ...bookmark }))
  }

  get(id: string): Bookmark | undefined {
    return this.store.value.find((bookmark) => bookmark.id === id)
  }

  /** Adds a bookmark, or changes the one with the draft's id. */
  save(draft: BookmarkDraft): SaveBookmarkResult {
    const existing = draft.id === undefined ? undefined : this.get(draft.id)
    if (draft.id !== undefined && !existing) {
      return { outcome: 'problem', field: 'name', message: 'This bookmark was deleted meanwhile.' }
    }
    const checked = checkBookmark(draft.name, draft.address)
    if (!checked.ok) return { outcome: 'problem', field: checked.field, message: checked.message }
    const badTags = tagsProblem(draft.tags)
    if (badTags) return { outcome: 'problem', field: 'tags', message: badTags }
    const others = this.store.value.filter((bookmark) => bookmark !== existing)
    if (others.some((bookmark) => sameName(bookmark.name, checked.name))) {
      return { outcome: 'problem', field: 'name', message: `You already have a bookmark named "${checked.name}".` }
    }
    if (!existing && this.store.value.length >= MAX_BOOKMARKS) {
      return { outcome: 'problem', field: 'name', message: `You can keep at most ${MAX_BOOKMARKS} bookmarks.` }
    }
    const folders = cleanFolders(draft.folders)
    if (folders.length > MAX_FOLDERS) {
      return {
        outcome: 'problem',
        field: 'folders',
        message: `A bookmark can belong to at most ${MAX_FOLDERS} folders.`,
      }
    }
    const pinnedCount = others.filter((bookmark) => bookmark.pin !== undefined).length
    if (draft.pinned && existing?.pin === undefined && pinnedCount >= MAX_PINNED) {
      return { outcome: 'problem', field: 'pinned', message: `Up to ${MAX_PINNED} bookmarks can be pinned.` }
    }
    const bookmark: Bookmark = {
      id: existing?.id ?? randomUUID(),
      name: checked.name,
      address: checked.address,
      tags: cleanTags(draft.tags),
      folders,
      ...(draft.pinned ? { pin: existing?.pin ?? pinnedCount + 1 } : {}),
    }
    const next = existing
      ? this.store.value.map((b) => (b === existing ? bookmark : b))
      : [...this.store.value, bookmark]
    this.set(next)
    return { outcome: 'saved', bookmark }
  }

  /** Saves a copy of a favourite or folder bookmark under its name, made unique when the name is taken. */
  copy(name: string, address: string, tags: readonly string[] = []): SaveBookmarkResult {
    const base = name.trim() || 'Bookmark'
    let candidate = base
    for (let n = 2; this.store.value.some((bookmark) => sameName(bookmark.name, candidate)); n++) {
      candidate = `${base} (${n})`
    }
    return this.save({ name: candidate, address, tags: [...tags], folders: [], pinned: false })
  }

  delete(id: string): void {
    if (!this.get(id)) return
    this.set(this.store.value.filter((bookmark) => bookmark.id !== id))
    this.emit('deleted', id)
  }

  /** Saves a change that is still waiting, for example when sesh quits. */
  flush(): void {
    this.store.flush()
  }

  private set(next: Bookmark[]): void {
    if (this.store.set(renumberPins(next))) this.emit('changed', this.list())
  }
}

/** Pins numbered 1, 2, 3... in their present order, so unpinning one closes the gap. */
function renumberPins(bookmarks: Bookmark[]): Bookmark[] {
  const order = bookmarks
    .filter((bookmark) => bookmark.pin !== undefined)
    .sort((a, b) => (a.pin ?? 0) - (b.pin ?? 0))
    .map(({ id }) => id)
  return bookmarks.map((bookmark) => {
    const at = order.indexOf(bookmark.id)
    if (at === -1) return bookmark
    return { ...bookmark, pin: at + 1 }
  })
}

/** Folders trimmed, each once (as `folderKey` compares them). */
function cleanFolders(folders: readonly string[]): string[] {
  const seen = new Set<string>()
  const kept: string[] = []
  for (const folder of folders) {
    const trimmed = folder.trim()
    if (!trimmed || seen.has(folderKey(trimmed))) continue
    seen.add(folderKey(trimmed))
    kept.push(trimmed)
  }
  return kept
}

/** The saved bookmarks that are still valid, each name once; the rest are left out. */
function parseBookmarks(saved: unknown[]): Bookmark[] {
  const kept: Bookmark[] = []
  for (const entry of saved) {
    if (!isRecord(entry)) continue
    const { id, name, address, tags, folders, pin } = entry
    if (typeof id !== 'string' || !id || typeof name !== 'string' || typeof address !== 'string') continue
    const checked = checkBookmark(name, address)
    if (!checked.ok || tagsProblem(strings(tags)) || kept.some((b) => b.id === id || sameName(b.name, checked.name))) {
      continue
    }
    kept.push({
      id,
      name: checked.name,
      address: checked.address,
      tags: cleanTags(strings(tags)),
      folders: cleanFolders(strings(folders)).slice(0, MAX_FOLDERS),
      ...(typeof pin === 'number' && Number.isInteger(pin) && pin > 0 ? { pin } : {}),
    })
  }
  let pinned = 0
  const limited = kept.map((bookmark) => {
    if (bookmark.pin === undefined) return bookmark
    if (++pinned <= MAX_PINNED) return bookmark
    const { pin: _pin, ...unpinned } = bookmark
    return unpinned
  })
  return renumberPins(limited.slice(0, MAX_BOOKMARKS))
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}
