import { join } from 'node:path'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'

/** When the owner last opened a bookmark, and the blank values they gave. */
export interface RecentUse {
  values: Record<string, string>
  openedAt: number
}

/** Most bookmarks remembered; the longest unused are forgotten first. */
const MAX_KEPT = 500

/**
 * The blank values the owner last used per bookmark, kept apart from `bookmarks.json` so the file the owner syncs does
 * not change with every page opened.
 */
export class RecentStore {
  private readonly store: VersionedStore<Record<string, RecentUse>>

  constructor(
    userDataDir: string,
    report: ReportProblem,
    private readonly now: () => number = Date.now,
  ) {
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'bookmark-recent.json'),
        what: 'The values you last used in bookmarks',
        version: 1,
        field: 'recent',
        parse: parseRecent,
        initial: () => ({}),
      },
      report,
    )
  }

  get(key: string): RecentUse | undefined {
    return this.store.value[key]
  }

  record(key: string, values: Record<string, string>): void {
    const entries = Object.entries({ ...this.store.value, [key]: { values, openedAt: this.now() } })
    const newest = entries.sort(([, a], [, b]) => b.openedAt - a.openedAt).slice(0, MAX_KEPT)
    this.store.set(Object.fromEntries(newest))
  }

  /** Forgets a bookmark that was deleted. */
  forget(key: string): void {
    if (!(key in this.store.value)) return
    this.store.set(Object.fromEntries(Object.entries(this.store.value).filter(([kept]) => kept !== key)))
  }

  flush(): void {
    this.store.flush()
  }
}

function parseRecent(saved: unknown): Record<string, RecentUse> | undefined {
  if (!isRecord(saved)) return undefined
  const kept: Record<string, RecentUse> = {}
  for (const [key, use] of Object.entries(saved)) {
    if (!isRecord(use) || typeof use.openedAt !== 'number' || !isRecord(use.values)) continue
    const values: Record<string, string> = {}
    for (const [name, value] of Object.entries(use.values)) if (typeof value === 'string') values[name] = value
    kept[key] = { values, openedAt: use.openedAt }
  }
  return kept
}
