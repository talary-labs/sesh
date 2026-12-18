import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

/** One made-up visit for a test's history file. */
export interface MadeUpVisit {
  address: string
  title?: string
  visits?: number
  typed?: number
  /** When it was last visited, in milliseconds since 1970. */
  visitedAt: number
  hidden?: boolean
}

/** The browser's count of time: microseconds since the year 1601. */
export function browserTime(ms: number): bigint {
  return (BigInt(ms) + 11_644_473_600_000n) * 1000n
}

/** Writes a history file as a browser keeps it, with made-up visits, and answers its path. */
export function writeHistoryFile(profileDir: string, visits: readonly MadeUpVisit[]): string {
  mkdirSync(profileDir, { recursive: true })
  const file = path.join(profileDir, 'History')
  const database = new DatabaseSync(file)
  try {
    database.exec(
      `DROP TABLE IF EXISTS urls;
       CREATE TABLE urls (id INTEGER PRIMARY KEY AUTOINCREMENT, url LONGVARCHAR, title LONGVARCHAR,
         visit_count INTEGER DEFAULT 0 NOT NULL, typed_count INTEGER DEFAULT 0 NOT NULL,
         last_visit_time INTEGER NOT NULL, hidden INTEGER DEFAULT 0 NOT NULL)`,
    )
    const insert = database.prepare(
      'INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?, ?, ?, ?, ?, ?)',
    )
    for (const visit of visits) {
      insert.run(
        visit.address,
        visit.title ?? '',
        visit.visits ?? 1,
        visit.typed ?? 0,
        browserTime(visit.visitedAt),
        visit.hidden ? 1 : 0,
      )
    }
  } finally {
    database.close()
  }
  return file
}
