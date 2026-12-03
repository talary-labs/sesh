import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeSync,
} from 'node:fs'
import { mkdir, open, rename } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

/** How `parse` judged a file's content. */
export type Parsed<T> =
  | { kind: 'ok'; value: T }
  /** Written by a newer sesh. It must not be overwritten: that would lose what the newer version saved. */
  | { kind: 'newer'; version: number }
  | { kind: 'corrupt' }

export type ReadResult<T> =
  | { kind: 'missing' }
  | { kind: 'ok'; value: T }
  | { kind: 'newer'; version: number }
  /** Unreadable; moved aside to `asidePath` (when that worked) so the caller can start empty. */
  | { kind: 'set-aside'; asidePath?: string }

/** Reads a JSON file and lets `parse` judge it. A corrupt file is moved aside, never deleted. */
export function readJsonFile<T>(path: string, parse: (raw: unknown) => Parsed<T>): ReadResult<T> {
  if (!existsSync(path)) return { kind: 'missing' }
  let parsed: Parsed<T>
  try {
    parsed = parse(JSON.parse(readFileSync(path, 'utf8')))
  } catch {
    parsed = { kind: 'corrupt' }
  }
  if (parsed.kind !== 'corrupt') return parsed
  return { kind: 'set-aside', ...setAside(path, renameSync) }
}

/**
 * Judges the `version` field of a store file: the current version is parsed, a newer one is refused, anything else is
 * corrupt. (There are no older versions to migrate yet.)
 */
export function parseVersioned<T>(
  raw: unknown,
  currentVersion: number,
  parseCurrent: (file: Record<string, unknown>) => T | undefined,
): Parsed<T> {
  if (!isRecord(raw) || typeof raw.version !== 'number' || !Number.isInteger(raw.version)) return { kind: 'corrupt' }
  if (raw.version > currentVersion) return { kind: 'newer', version: raw.version }
  if (raw.version < currentVersion) return { kind: 'corrupt' }
  const value = parseCurrent(raw)
  return value === undefined ? { kind: 'corrupt' } : { kind: 'ok', value }
}

/** Keeps a copy of a file next to it, for example before records that could not be read are dropped from it. */
export function keepCopy(path: string): string | undefined {
  return setAside(path, copyFileSync).asidePath
}

/**
 * Writes JSON so that neither a crash nor a power cut leaves a half-written file: write and flush a temp file, then
 * rename it over the old one. Throws when the file cannot be written.
 */
export function writeJsonFileAtomic(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.tmp`
  const fd = openSync(temp, 'w')
  try {
    writeSync(fd, JSON.stringify(value, null, 2) + '\n')
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  renameWithRetry(temp, path)
}

/**
 * Like `writeJsonFileAtomic`, without blocking while the disk works, for large files written often. `value` is written
 * compactly. Only one write to the same path may run at a time.
 */
export async function writeJsonFileAtomicAsync(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.${process.pid}.async.tmp`
  const handle = await open(temp, 'w')
  try {
    await handle.writeFile(JSON.stringify(value) + '\n')
    await handle.sync()
  } finally {
    await handle.close()
  }
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(temp, path)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      if (attempt >= RENAME_ATTEMPTS || !BUSY_ERRORS.has(code)) throw error
      await delay(RENAME_FIRST_DELAY_MS * 2 ** (attempt - 1))
    }
  }
}

const RENAME_ATTEMPTS = 5
const RENAME_FIRST_DELAY_MS = 10
/** Errors from a file another program holds open for a moment, as virus scanners and indexers do on Windows. */
const BUSY_ERRORS = new Set(['EPERM', 'EBUSY', 'EACCES'])

function renameWithRetry(from: string, to: string): void {
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(from, to)
      return
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? ''
      if (attempt >= RENAME_ATTEMPTS || !BUSY_ERRORS.has(code)) throw error
      sleepSync(RENAME_FIRST_DELAY_MS * 2 ** (attempt - 1))
    }
  }
}

/** Blocks for a few milliseconds. Only used between rename attempts, which are rare and short. */
function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function setAside(path: string, move: (from: string, to: string) => void): { asidePath?: string } {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const asidePath = `${path}.unreadable-${stamp}`
  try {
    move(path, asidePath)
    return { asidePath }
  } catch (error) {
    console.warn(`Could not keep a copy of ${path}:`, error)
    return {}
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** The JSON object in `line`; undefined when it is not valid JSON or not an object. */
export function parseJsonRecord(line: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(line)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}
