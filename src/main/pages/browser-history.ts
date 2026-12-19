import { randomBytes } from 'node:crypto'
import { mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { BROWSERS, type BrowserId } from '../../shared/browsers'
import type { HistoryRow } from '../../shared/pages'
import { lastUsedProfile } from '../bookmarks/favourites'
import { browserUserDataDir, hasSingleProfile, type BrowserDataOptions } from '../web/find-browser'

/** The history of one browser profile, or why it could not be read. */
export interface HistoryRead {
  browser: BrowserId
  rows: HistoryRow[]
  problem?: string
}

/** The most addresses taken, the last visited first: more than anyone goes back to. */
const MAX_ROWS = 20_000
/** A history file larger than this is not copied. */
export const MAX_HISTORY_BYTES = 200 * 1024 * 1024
/** The history is not read again sooner than this, however often it is asked for. */
const READ_AGAIN_MS = 30_000
/** A read that takes longer than this is given up. */
const READ_TIMEOUT_MS = 60_000

/** The folders that hold a copy of the history for one read, in the computer's temporary folder. */
const COPY_DIR = /^sesh-history-[0-9a-f]+$/
/** A copy folder older than this was left by a run that ended mid-read. */
const LEFT_AFTER_MS = 10 * 60_000
/** The copies an earlier version kept in sesh's data folder. */
const OLD_COPY_NAME = /^history-\d+-\d+\.tmp$/

/** The browser counts time in microseconds from the year 1601; this many milliseconds lie between that and 1970. */
const EPOCH_OFFSET_MS = 11_644_473_600_000

/**
 * What the reading thread runs: it copies the file, reads the copy and deletes it, so the window never waits for the
 * disk. Plain JavaScript in a text, so it runs the same however sesh is packed.
 */
const READER = `
const { parentPort, workerData } = require('node:worker_threads')
const fs = require('node:fs')
const { DatabaseSync } = require('node:sqlite')
const { file, copy, maxRows } = workerData
let database
try {
  fs.copyFileSync(file, copy)
  database = new DatabaseSync(copy, { readOnly: true })
  // The time is divided here, as the browser's count does not fit a number of JavaScript.
  const rows = database
    .prepare(
      'SELECT url, title, visit_count, typed_count, CAST(last_visit_time / 1000 AS INTEGER) AS visited, hidden ' +
        'FROM urls ORDER BY last_visit_time DESC LIMIT ?',
    )
    .all(maxRows)
  parentPort.postMessage({ rows })
} catch (error) {
  parentPort.postMessage({ failed: String((error && error.message) || error) })
} finally {
  try {
    if (database) database.close()
  } catch {}
  fs.rmSync(copy, { force: true })
}
`

interface RawRow {
  url?: unknown
  title?: unknown
  visit_count?: unknown
  typed_count?: unknown
  visited?: unknown
  hidden?: unknown
}

export interface BrowserHistoryOptions {
  /** Where the folder for a copy is made: not synced and not roaming. The computer's temporary folder by default. */
  tempRoot?: string
  /** The folder an earlier version kept its copies in, cleared at start. */
  oldWorkDir?: string
  places?: BrowserDataOptions
  now?: () => number
}

/**
 * Reads the history of the browser sesh opens pages in, from the profile a new window opens in. The browser keeps its
 * file locked while it runs, so a copy is read, on a thread of its own, and deleted again at once. The file is never
 * written, and nothing of it leaves this computer. What was read is kept for a moment.
 */
export class BrowserHistory {
  private readonly places: BrowserDataOptions
  private readonly now: () => number
  private readonly tempRoot: string
  private last?: { file: string; size: number; mtimeMs: number; at: number; read: HistoryRead }
  /** The read that runs now, shared by everyone who asks meanwhile. */
  private running?: { file: string; read: Promise<HistoryRead> }

  constructor(private readonly options: BrowserHistoryOptions = {}) {
    this.places = options.places ?? { platform: process.platform, env: process.env, home: homedir() }
    this.now = options.now ?? Date.now
    this.tempRoot = options.tempRoot ?? tmpdir()
    this.removeLeftCopies()
  }

  /** Deletes copies a run that ended mid-read left behind, so none of the history lies about. */
  private removeLeftCopies(): void {
    const clear = (dir: string | undefined, name: RegExp, olderThanMs: number): void => {
      if (!dir) return
      try {
        for (const entry of readdirSync(dir)) {
          const full = path.join(dir, entry)
          // A file's time can read a little ahead of the clock, so no age is asked for when any age will do.
          if (name.test(entry) && (olderThanMs === 0 || Date.now() - statSync(full).mtimeMs >= olderThanMs)) {
            rmSync(full, { recursive: true, force: true })
          }
        }
      } catch {
        // No such folder: nothing was left.
      }
    }
    // Another sesh may be reading right now, so only folders that are clearly left are removed.
    clear(this.tempRoot, COPY_DIR, LEFT_AFTER_MS)
    clear(this.options.oldWorkDir, OLD_COPY_NAME, 0)
  }

  async read(browser: BrowserId): Promise<HistoryRead> {
    const name = BROWSERS[browser].name
    const failed = (problem: string): HistoryRead => ({ browser, rows: [], problem })
    const dataDir = browserUserDataDir(browser, this.places)
    if (!dataDir) return failed(`${name}'s history cannot be read here.`)
    const profile = hasSingleProfile(browser) ? '' : lastUsedProfile(dataDir)
    const file = path.join(dataDir, profile, 'History')
    if (this.running?.file === file) return this.running.read
    let stats
    try {
      stats = await stat(file)
    } catch {
      return failed(`${name} has no history in this profile yet.`)
    }
    // Asked again while the size was looked up: share the read that started meanwhile.
    if (this.running?.file === file) return this.running.read
    const { last } = this
    const same = last?.file === file && last.size === stats.size && last.mtimeMs === stats.mtimeMs
    if (last?.file === file && (same || this.now() - last.at < READ_AGAIN_MS)) return last.read
    if (stats.size > MAX_HISTORY_BYTES) return failed(`${name}'s history is too large to read.`)

    const read = this.readCopy(file)
      .then((rows): HistoryRead => {
        const done = { browser, rows }
        this.last = { file, size: stats.size, mtimeMs: stats.mtimeMs, at: this.now(), read: done }
        return done
      })
      .catch((error: unknown) => {
        // The reason names no address: it is the file system's or the database's own word. A failure is not kept.
        console.warn(`Could not read the history of ${name}:`, error instanceof Error ? error.message : error)
        return failed(`${name}'s history could not be read just now.`)
      })
      .finally(() => {
        if (this.running?.read === read) this.running = undefined
      })
    this.running = { file, read }
    return read
  }

  /** Copies the history file into a private folder and reads the copy on another thread; the folder goes whatever happens. */
  private async readCopy(file: string): Promise<HistoryRow[]> {
    const dir = path.join(this.tempRoot, `sesh-history-${randomBytes(12).toString('hex')}`)
    mkdirSync(dir, { mode: 0o700 })
    try {
      const raw = await runReader({ file, copy: path.join(dir, 'History'), maxRows: MAX_ROWS })
      return raw.flatMap((row): HistoryRow[] => {
        if (typeof row.url !== 'string') return []
        return [
          {
            address: row.url,
            title: typeof row.title === 'string' ? row.title : '',
            visits: Number(row.visit_count) || 0,
            typed: Number(row.typed_count) || 0,
            visitedAt: (Number(row.visited) || 0) - EPOCH_OFFSET_MS,
            hidden: Number(row.hidden) > 0,
          },
        ]
      })
    } finally {
      try {
        rmSync(dir, { recursive: true, force: true })
      } catch {
        // Still held by a reader that was given up; it is removed when sesh next starts.
      }
    }
  }
}

function runReader(data: { file: string; copy: string; maxRows: number }): Promise<RawRow[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(READER, { eval: true, workerData: data })
    let settled = false
    const settle = (act: () => void): void => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      act()
    }
    const timer = setTimeout(() => {
      settle(() => reject(new Error('reading took too long')))
      void worker.terminate()
    }, READ_TIMEOUT_MS)
    // The answer is used once the thread has ended, so the copy is closed and gone before its folder is removed.
    let answer: { rows?: RawRow[]; failed?: string } | undefined
    worker.once('message', (message: { rows?: RawRow[]; failed?: string }) => (answer = message))
    worker.once('error', (error: unknown) =>
      settle(() => reject(error instanceof Error ? error : new Error(String(error)))),
    )
    worker.once('exit', () => {
      settle(() =>
        answer?.rows ? resolve(answer.rows) : reject(new Error(answer?.failed ?? 'the reader ended early')),
      )
    })
  })
}
