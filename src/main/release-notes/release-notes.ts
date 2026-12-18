import { EventEmitter } from 'node:events'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  NOTES_INDEX_FILE,
  isNotesPath,
  noteKey,
  notePath,
  parseNotesIndex,
  picturePath,
  releasesFor,
  shipsIn,
  type NoteRelease,
  type WhatsNew,
} from '../../shared/release-notes'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'
import { NOTES_LIMITS, isPng, pageText, type NotesSource } from './notes-source'

/** What sesh remembers of the notes the user has looked at. */
interface Seen {
  /** The version of sesh in which the user last opened What's new. */
  openedIn?: string
  /** The features looked at, by `noteKey`. */
  seen: string[]
}

/** More than anyone looks at; older ones are forgotten first. */
const MAX_SEEN = 5000

export interface ReleaseNotesOptions {
  source: NotesSource
  /** The folder sesh keeps its copy of the notes in. */
  copyDir: string
  /** The installed version of sesh. */
  version: string
  userDataDir: string
  report: ReportProblem
}

/**
 * The release notes for the What's new dialog: loaded from their source, kept as a copy so they open with no
 * connection, and never more than the installed version has. Also remembers what the user has looked at. Emits
 * 'changed' with whether there is something new since the user last opened What's new.
 */
export class ReleaseNotes extends EventEmitter<{ changed: [hasNew: boolean] }> {
  private readonly store: VersionedStore<Seen>
  /** The pictures loaded since sesh started, which are not loaded again. */
  private readonly refreshed = new Set<string>()

  constructor(private readonly options: ReleaseNotesOptions) {
    super()
    this.store = new VersionedStore(
      {
        path: path.join(options.userDataDir, 'whats-new.json'),
        what: 'What you have seen of What’s new',
        version: 1,
        field: 'whatsNew',
        parse: parseSeen,
        initial: () => ({ seen: [] }),
      },
      options.report,
    )
  }

  /** Whether sesh was updated, or installed, since the user last opened What's new. */
  hasNew(): boolean {
    return this.store.value.openedIn !== this.options.version
  }

  /**
   * The releases the installed sesh has, newest first, for the dialog as it opens. Having shown them, there is
   * nothing new any more.
   */
  async open(): Promise<WhatsNew> {
    const loaded = await this.index()
    if (!loaded) return { state: 'unavailable' }
    const releases = releasesFor(loaded.releases, this.options.version)
    const { seen } = this.store.value
    if (this.store.set({ seen, openedIn: this.options.version })) this.emit('changed', false)
    return { state: 'shown', releases, seen, fromCopy: loaded.fromCopy }
  }

  /** The text of a feature's page, or null when it cannot be had or is not of the installed version. */
  async page(version: string, file: string): Promise<string | null> {
    const relative = notePath(version, file)
    if (!file.endsWith('.md') || !this.mayShow(version, relative)) return null
    const fresh = await this.options.source.read(relative, NOTES_LIMITS.page)
    const text = fresh && pageText(fresh)
    if (fresh && text !== undefined) {
      await this.keep(relative, fresh)
      return text
    }
    const kept = await this.kept(relative, NOTES_LIMITS.page)
    return (kept && pageText(kept)) ?? null
  }

  /**
   * A picture of a page as PNG bytes: loaded once each time sesh runs, so a picture retaken or repaired since
   * replaces sesh's copy, and from the copy after that or when it cannot be loaded.
   */
  async picture(version: string, source: string): Promise<Buffer | undefined> {
    const relative = picturePath(version, source)
    if (!relative || !this.mayShow(version, relative)) return undefined
    if (!this.refreshed.has(relative)) {
      const fresh = await this.options.source.read(relative, NOTES_LIMITS.picture)
      if (fresh && isPng(fresh)) {
        this.refreshed.add(relative)
        await this.keep(relative, fresh)
        return fresh
      }
    }
    const kept = await this.kept(relative, NOTES_LIMITS.picture)
    return kept && isPng(kept) ? kept : undefined
  }

  /** The user has looked at a feature. */
  markSeen(version: string, file: string): void {
    const key = noteKey({ version, file })
    const { seen, openedIn } = this.store.value
    if (!isNotesPath(key) || seen.includes(key)) return
    this.store.set({ ...(openedIn !== undefined ? { openedIn } : {}), seen: [...seen, key].slice(-MAX_SEEN) })
  }

  private mayShow(version: string, relative: string): boolean {
    return isNotesPath(relative) && shipsIn(version, this.options.version)
  }

  /** The index as loaded now, or else as sesh kept it; undefined with neither. */
  private async index(): Promise<{ releases: NoteRelease[]; fromCopy: boolean } | undefined> {
    const fresh = await this.options.source.read(NOTES_INDEX_FILE, NOTES_LIMITS.index)
    const releases = fresh && parseIndexBytes(fresh)
    if (fresh && releases) {
      await this.keep(NOTES_INDEX_FILE, fresh)
      return { releases, fromCopy: false }
    }
    const kept = await this.kept(NOTES_INDEX_FILE, NOTES_LIMITS.index)
    const keptReleases = kept && parseIndexBytes(kept)
    return keptReleases ? { releases: keptReleases, fromCopy: true } : undefined
  }

  private copyPath(relative: string): string {
    return path.join(this.options.copyDir, ...relative.split('/'))
  }

  /** Keeps a copy of a notes file. A copy that cannot be written is only a slower next time. */
  private async keep(relative: string, bytes: Buffer): Promise<void> {
    try {
      const file = this.copyPath(relative)
      await mkdir(path.dirname(file), { recursive: true })
      // Written beside it and moved into place, so a write that is cut short never leaves half a file as the copy.
      const partial = `${file}.tmp`
      await writeFile(partial, bytes)
      await rename(partial, file)
    } catch (error) {
      console.warn(`Could not keep a copy of the release notes file ${relative}:`, error)
    }
  }

  private async kept(relative: string, maxBytes: number): Promise<Buffer | undefined> {
    try {
      const bytes = await readFile(this.copyPath(relative))
      return bytes.length <= maxBytes ? bytes : undefined
    } catch {
      return undefined
    }
  }
}

function parseIndexBytes(bytes: Buffer): NoteRelease[] | undefined {
  try {
    return parseNotesIndex(JSON.parse(bytes.toString('utf8')))
  } catch {
    return undefined
  }
}

function parseSeen(saved: unknown): Seen | undefined {
  if (!isRecord(saved) || !Array.isArray(saved.seen)) return undefined
  const seen = saved.seen.filter((key): key is string => typeof key === 'string' && isNotesPath(key)).slice(-MAX_SEEN)
  return { seen, ...(typeof saved.openedIn === 'string' ? { openedIn: saved.openedIn } : {}) }
}
