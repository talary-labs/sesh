import type { ReportProblem } from '../app/notices'
import { parseVersioned } from './json-file'
import { StoreFile } from './store-file'

export interface VersionedStoreOptions<T> {
  /** Full path of the JSON file. */
  path: string
  /** Names the content in messages, for example "Your pinned folders". */
  what: string
  version: number
  /** The field of the file that holds the value, next to `version`. */
  field: string
  /** Reads the saved value; undefined when it cannot be used. */
  parse: (saved: unknown) => T | undefined
  /** The value while nothing is saved, or what was saved cannot be read. */
  initial: () => T
}

/**
 * One value kept in a versioned JSON file (`{ version, <field>: value }`) in the user data folder. Written atomically,
 * and only when the value actually changed. Problems with the file are reported, never thrown (see `StoreFile`).
 */
export class VersionedStore<T> {
  private readonly file: StoreFile<T>
  private current: T
  private saveTimer?: NodeJS.Timeout

  constructor(
    private readonly options: VersionedStoreOptions<T>,
    report: ReportProblem,
  ) {
    this.file = new StoreFile(options.path, options.what, report)
    const loaded = this.file.load((raw) =>
      parseVersioned(raw, options.version, (file) => options.parse(file[options.field])),
    )
    this.current = loaded ?? options.initial()
  }

  get value(): T {
    return this.current
  }

  /**
   * Keeps `next` and saves it, or with `saveAfterMs` once changes have paused that long. Returns false, writing
   * nothing, when it equals the current value.
   */
  set(next: T, saveAfterMs?: number): boolean {
    if (JSON.stringify(next) === JSON.stringify(this.current)) return false
    this.current = next
    clearTimeout(this.saveTimer)
    if (saveAfterMs === undefined) this.save()
    else this.saveTimer = setTimeout(() => this.save(), saveAfterMs)
    return true
  }

  /** Saves a change that is still waiting, for example when sesh quits. */
  flush(): void {
    if (this.saveTimer) this.save()
  }

  private save(): void {
    clearTimeout(this.saveTimer)
    this.saveTimer = undefined
    this.file.save({ version: this.options.version, [this.options.field]: this.current })
  }
}
