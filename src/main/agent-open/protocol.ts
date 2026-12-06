import { parseJsonRecord } from '../persistence/json-file'

/**
 * What a program in a sesh can ask sesh to open, to tell (the page in view), or to count (a wait for work elsewhere).
 * Each kind has its own handler.
 */
export type OpenKind = 'page' | 'markdown' | 'bookmark' | 'bookmarks' | 'suggest-bookmark' | 'this-page' | 'wait'

const OPEN_KINDS: readonly OpenKind[] = [
  'page',
  'markdown',
  'bookmark',
  'bookmarks',
  'suggest-bookmark',
  'this-page',
  'wait',
]

export const PROTOCOL_VERSION = 1

/** Longest request line accepted; far above any real address. */
export const MAX_REQUEST_LENGTH = 16_384

/** Most extra arguments a request may carry, and the longest of them. */
export const MAX_ARGS = 40
export const MAX_ARG_LENGTH = 2_000

/** One request, sent as one line of JSON. */
export interface OpenRequest {
  version: typeof PROTOCOL_VERSION
  /** Names the sesh that asks. */
  token: string
  kind: OpenKind
  /**
   * What to open: a web address for a page, a full path for a Markdown file, a bookmark's name (also of a suggested
   * one); for a bookmark list, `own` or `favourites`; empty for the page in view; for a wait, its minutes, empty for
   * the longest allowed, or `done` to end it.
   */
  target: string
  /** A bookmark's blank values, the words a bookmark list is narrowed by, a suggested bookmark's address, or what a wait is for. */
  args?: string[]
  /** For a page, the browser the agent named, exactly as given. */
  browser?: string
}

type OpenOutcome =
  'opened' | 'already-open' | 'asked' | 'opened-outside' | 'not-open' | 'problem' | 'listed' | 'suggested' | 'waiting'

/** sesh's answer, sent back as one line of JSON. `message` is for the agent to read. */
export interface OpenAnswer {
  outcome: OpenOutcome
  message: string
}

const OUTCOMES: readonly OpenOutcome[] = [
  'opened',
  'already-open',
  'asked',
  'opened-outside',
  'not-open',
  'problem',
  'listed',
  'suggested',
  'waiting',
]

function isOpenKind(value: unknown): value is OpenKind {
  return OPEN_KINDS.includes(value as OpenKind)
}

/** The request in a line, or undefined when the line is not a request this version understands. */
export function parseRequest(line: string): OpenRequest | undefined {
  const value = parseJsonRecord(line)
  if (!value || value.version !== PROTOCOL_VERSION) return undefined
  const { token, kind, target, browser, args } = value
  if (typeof token !== 'string' || !token || !isOpenKind(kind) || typeof target !== 'string') return undefined
  if (browser !== undefined && typeof browser !== 'string') return undefined
  if (args !== undefined && !isArgs(args)) return undefined
  return {
    version: PROTOCOL_VERSION,
    token,
    kind,
    target,
    ...(browser !== undefined ? { browser } : {}),
    ...(args !== undefined ? { args } : {}),
  }
}

function isArgs(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length <= MAX_ARGS &&
    value.every((arg) => typeof arg === 'string' && arg.length <= MAX_ARG_LENGTH)
  )
}

/** The answer in a line, or undefined when it is not one. */
export function parseAnswer(line: string): OpenAnswer | undefined {
  const value = parseJsonRecord(line)
  if (!value) return undefined
  const { outcome, message } = value
  if (!OUTCOMES.includes(outcome as OpenOutcome) || typeof message !== 'string') return undefined
  return { outcome: outcome as OpenOutcome, message }
}
