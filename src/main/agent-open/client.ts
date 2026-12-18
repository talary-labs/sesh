import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isMarkdownPath, NOT_MARKDOWN_MESSAGE } from '../../shared/markdown'
import { MIN_WAIT_MS, waitReason } from '../../shared/sesh'
import { notWebAddressMessage, webAddress } from '../../shared/web-address'
import { PROTOCOL_VERSION, type OpenAnswer, type OpenKind, type OpenRequest } from './protocol'

/** The variables a sesh gives its programs so `sesh-open` can reach it. */
export const PIPE_VARIABLE = 'SESH_OPEN_PIPE'
export const TOKEN_VARIABLE = 'SESH_OPEN_TOKEN'

const USAGE = `Usage: sesh-open [--browser <name>] <address>
       sesh-open [--markdown | --kind markdown] <file.md>
       sesh-open --bookmark <name> [value | blank=value]...
       sesh-open --bookmarks [--favourites | --history] [words]...
       sesh-open --suggest-bookmark <name> <address>
       sesh-page (or sesh-open --this-page)
       sesh-wait <time> ["what for"] (or sesh-open --wait ...)
       sesh-wait --done

Opens a web page as a web window of the sesh this runs in, or a Markdown file
(.md, .markdown) as a Markdown tab of the sesh, shown formatted and kept up to
date as the file changes. A path ending in .md or .markdown opens as Markdown.
Outside a sesh, or when the sesh is closed, it opens the normal way.

--browser opens the page in a browser other than the one chosen in sesh's Settings:
edge, chrome, brave, vivaldi or opera. When it is not installed, the page opens in
the usual browser and the output says so.

--bookmark opens one of the user's bookmarks by name, filling its blanks with
the values given in order, or by name as blank=value. --bookmarks lists the
bookmarks for this sesh, narrowed by the words given; with --favourites it
lists the favourites of the user's browser instead, and with --history the
pages of its history, when the user has allowed that in sesh's Settings.
Bookmarks only open and list inside a sesh.

--suggest-bookmark asks the user to save a bookmark. sesh shows it to them, and
they save it or turn it down; you cannot save it yourself. Write a blank in the
address as {name}, such as https://example.com/tickets/{ticket}.

sesh-page prints the title and address of the page the user is looking at in
this sesh, if their settings allow it; sesh may ask them first and wait for
their answer. It works only inside a sesh.

sesh-wait tells sesh that this sesh waits for something outside this computer,
such as a CI run, a deploy or a review, so a PC set to stay awake while the
sesh works stays awake until then. Give the time as minutes or hours, such as
90m or 2h (a number alone is minutes), and what it waits for. sesh cuts a time
longer than the user allows, and with no time at all waits that longest time.
sesh-wait --done says the wait is over. It works only inside a sesh.`

/** Said when a bookmark is opened or listed outside a sesh. */
export const BOOKMARKS_OUTSIDE = 'Bookmarks can only be opened, listed or suggested inside a sesh.'

/** Said when a sesh's program asks while sesh itself is closed; its sesh keeps running meanwhile. */
const NOT_RUNNING = 'sesh is not running'

export const BOOKMARKS_NOT_RUNNING = `${NOT_RUNNING}, so bookmarks cannot be opened, listed or suggested until it is started again.`

/** Said when the page in view is asked for outside a sesh. */
export const THIS_PAGE_OUTSIDE = 'sesh-page can only tell the page in view inside a sesh.'

export const THIS_PAGE_NOT_RUNNING = `${NOT_RUNNING}, so it cannot tell which page the user is looking at.`

/** Said when a wait is declared or ended outside a sesh. */
export const WAIT_OUTSIDE = 'sesh-wait only works inside a sesh.'

export const WAIT_NOT_RUNNING = `${NOT_RUNNING}, so it cannot count a wait now.`

/** What `sesh-open` needs from the system, so tests can stand in for it. */
export interface ClientSystem {
  env: NodeJS.ProcessEnv
  /** The folder relative paths are taken from. */
  cwd: string
  /** Whether a full path names an existing file. */
  isFile(filePath: string): boolean
  /** Sends a request to sesh. Rejects when sesh cannot be reached or does not answer. */
  ask(pipe: string, request: OpenRequest): Promise<OpenAnswer>
  /** Opens a web address or a file the normal way, outside sesh. */
  openNormally(target: string): Promise<void>
  print(text: string): void
  printError(text: string): void
}

/** Runs `sesh-open` with its arguments and returns its exit code. */
export async function runSeshOpen(args: string[], system: ClientSystem): Promise<number> {
  const parsed = parseArgs(args)
  if (parsed === 'help') {
    system.print(USAGE)
    return 0
  }
  if (!parsed) {
    system.printError(USAGE)
    return 2
  }
  if ('bookmark' in parsed) {
    const { kind, target, args: values } = parsed.bookmark
    return askInSesh(system, { kind, target, args: values }, BOOKMARKS_OUTSIDE, BOOKMARKS_NOT_RUNNING)
  }
  if ('thisPage' in parsed)
    return askInSesh(system, { kind: 'this-page', target: '' }, THIS_PAGE_OUTSIDE, THIS_PAGE_NOT_RUNNING)
  if ('wait' in parsed) {
    const { target, reason } = parsed.wait
    const request = { kind: 'wait' as const, target, ...(reason ? { args: [reason] } : {}) }
    return askInSesh(system, request, WAIT_OUTSIDE, WAIT_NOT_RUNNING)
  }
  // A named browser means a page, whatever the target looks like.
  const kind = parsed.kind ?? (parsed.browser !== undefined ? 'page' : kindOf(parsed.target))
  const target = kind === 'markdown' ? markdownTarget(parsed.target, system) : pageTarget(parsed.target)
  if ('problem' in target) {
    system.printError(target.problem)
    return 1
  }
  const outside = { kind, target: target.value, named: parsed.browser !== undefined }
  const pipe = system.env[PIPE_VARIABLE]
  const token = system.env[TOKEN_VARIABLE]
  if (!pipe || !token) return openOutside(system, outside, 'this is not a sesh terminal')

  let answer: OpenAnswer
  try {
    answer = await system.ask(pipe, {
      version: PROTOCOL_VERSION,
      token,
      kind,
      target: target.value,
      ...(parsed.browser !== undefined ? { browser: parsed.browser } : {}),
    })
  } catch {
    return openOutside(system, outside, NOT_RUNNING)
  }
  if (answer.outcome === 'not-open') return openOutside(system, outside, answer.message)
  if (answer.outcome === 'problem') {
    system.printError(answer.message)
    return 1
  }
  system.print(answer.message)
  return 0
}

/**
 * Asks what only sesh can answer (bookmarks, the page in view, a wait), so there is nothing to fall back on: outside a
 * sesh it prints `outside`, and while sesh is closed `notRunning`, and fails.
 */
async function askInSesh(
  system: ClientSystem,
  request: Pick<OpenRequest, 'kind' | 'target' | 'args'>,
  outside: string,
  notRunning: string,
): Promise<number> {
  const pipe = system.env[PIPE_VARIABLE]
  const token = system.env[TOKEN_VARIABLE]
  if (!pipe || !token) {
    system.printError(outside)
    return 1
  }
  let answer: OpenAnswer
  try {
    answer = await system.ask(pipe, { version: PROTOCOL_VERSION, token, ...request })
  } catch {
    system.printError(notRunning)
    return 1
  }
  if (answer.outcome === 'not-open') {
    system.printError(outside)
    return 1
  }
  if (answer.outcome === 'problem') {
    system.printError(answer.message)
    return 1
  }
  system.print(answer.message)
  return 0
}

/**
 * What a target names when no kind is given: a Markdown file when it ends in .md or .markdown and is not an http or
 * https address, else a page. A site under the .md domain therefore needs its scheme.
 */
export function kindOf(target: string): OpenKind {
  const trimmed = target.trim()
  if (/^https?:\/\//i.test(trimmed)) return 'page'
  return isMarkdownPath(trimmed.replace(/[?#].*$/, '')) ? 'markdown' : 'page'
}

type Target = { value: string } | { problem: string }

function pageTarget(text: string): Target {
  const address = webAddress(text)
  return address ? { value: address } : { problem: notWebAddressMessage(text) }
}

/** The full path of a Markdown file named by a path or a file: URL, checked to be an existing Markdown file. */
function markdownTarget(text: string, system: Pick<ClientSystem, 'cwd' | 'isFile'>): Target {
  const trimmed = text.trim()
  let named = trimmed
  if (/^file:/i.test(trimmed)) {
    try {
      named = fileURLToPath(trimmed)
    } catch {
      return { problem: `"${trimmed}" is not a file address sesh can open.` }
    }
  }
  const full = path.resolve(system.cwd, process.platform === 'win32' ? fromBashPath(named) : named)
  if (!isMarkdownPath(full)) return { problem: NOT_MARKDOWN_MESSAGE }
  if (!system.isFile(full)) return { problem: `${full} was not found.` }
  return { value: full }
}

/** A Git Bash path such as `/c/dev/plan.md` as Windows names it (`c:/dev/plan.md`); any other path as it is. */
export function fromBashPath(named: string): string {
  const drive = /^\/([a-zA-Z])(\/|$)/.exec(named)
  return drive ? `${drive[1]}:/${named.slice(3)}` : named
}

async function openOutside(
  system: ClientSystem,
  { kind, target, named }: { kind: OpenKind; target: string; named: boolean },
  reason: string,
): Promise<number> {
  try {
    await system.openNormally(target)
  } catch (error) {
    system.printError(`Could not open ${target}: ${String(error)}`)
    return 1
  }
  const where = kind === 'markdown' ? 'with the program for Markdown files' : 'in the browser'
  const unused = named ? ' The browser named with --browser was not used.' : ''
  system.print(`Opened ${target} ${where}, outside sesh (${reason.replace(/\.$/, '')}).${unused}`)
  return 0
}

/** A wait as asked: its minutes, empty for the longest allowed, or `done`; and what it is for. */
type WaitRequest = { target: string; reason?: string }

type BookmarkRequest = { kind: 'bookmark' | 'bookmarks' | 'suggest-bookmark'; target: string; args: string[] }

type Parsed =
  | { kind?: OpenKind; target: string; browser?: string }
  | { bookmark: BookmarkRequest }
  | { thisPage: true }
  | { wait: WaitRequest }
  | 'help'
  | undefined

function parseArgs(args: string[]): Parsed {
  if (args.includes('--help') || args.includes('-h')) return 'help'
  const [first, name, ...values] = args
  if (first === '--this-page') return args.length === 1 ? { thisPage: true } : undefined
  if (first === '--wait') {
    const wait = parseWait(args.slice(1))
    return wait ? { wait } : undefined
  }
  if (first === '--bookmark') {
    return name?.trim() ? { bookmark: { kind: 'bookmark', target: name, args: values } } : undefined
  }
  if (first === '--suggest-bookmark') {
    const [address] = values
    if (!name?.trim() || values.length !== 1 || address === undefined) return undefined
    return { bookmark: { kind: 'suggest-bookmark', target: name, args: [address] } }
  }
  if (args.includes('--bookmarks')) {
    const flags = new Set(['--bookmarks', '--favourites', '--history'])
    const words = args.filter((arg) => !flags.has(arg))
    if (words.some((word) => word.startsWith('--'))) return undefined
    const [favourites, history] = [args.includes('--favourites'), args.includes('--history')]
    if (favourites && history) return undefined
    return {
      bookmark: { kind: 'bookmarks', target: history ? 'history' : favourites ? 'favourites' : 'own', args: words },
    }
  }
  const placed = ['--bookmark', '--suggest-bookmark', '--favourites', '--history', '--this-page', '--wait']
  if (args.some((arg) => placed.includes(arg))) return undefined
  let kind: OpenKind | undefined
  let browser: string | undefined
  const rest: string[] = []
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? ''
    if (arg === '--kind') {
      const value = args[++i]
      if (value !== 'page' && value !== 'markdown') return undefined
      kind = value
    } else if (arg === '--markdown') {
      kind = 'markdown'
    } else if (arg === '--browser') {
      const value = args[++i]
      if (!value || value.startsWith('-')) return undefined
      browser = value
    } else {
      rest.push(arg)
    }
  }
  const [target] = rest
  if (rest.length !== 1 || target === undefined) return undefined
  // A browser is only for pages.
  if (browser !== undefined && kind !== undefined && kind !== 'page') return undefined
  return { ...(kind ? { kind } : {}), target, ...(browser !== undefined ? { browser } : {}) }
}

/**
 * `sesh-wait`'s arguments: `--done`, nothing (the longest wait allowed), or a time first, then what it waits for. A
 * first word that is not a time is refused, so a mistyped time is never taken as the reason.
 */
function parseWait(args: string[]): WaitRequest | undefined {
  if (args.length === 0) return { target: '' }
  const [time, ...words] = args
  if (time === '--done') return words.length === 0 ? { target: 'done' } : undefined
  const minutes = time === undefined ? undefined : waitMinutes(time)
  if (minutes === undefined) return undefined
  const reason = waitReason(words.join(' '))
  return { target: String(minutes), ...(reason ? { reason } : {}) }
}

/** A time such as `90m`, `1.5h` or `45` (minutes), in minutes; undefined when it is not one or under a minute. */
export function waitMinutes(text: string): number | undefined {
  const match = /^(\d+(?:\.\d+)?)([mh]?)$/i.exec(text.trim())
  if (!match) return undefined
  const amount = Number(match[1]) * (match[2]?.toLowerCase() === 'h' ? 60 : 1)
  return amount * 60_000 >= MIN_WAIT_MS && Number.isFinite(amount) ? amount : undefined
}
