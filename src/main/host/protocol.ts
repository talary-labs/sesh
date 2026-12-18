import type { MarkedActivity } from '../../shared/activity-marks'
import { isRecord, parseJsonRecord } from '../persistence/json-file'

/**
 * Raised whenever a frame changes shape. `challenge`, `hello`, `welcome` and `stop` never change, so any app can stop
 * any host.
 */
export const HOST_PROTOCOL = 2

/** Longest frame either side accepts; far above a full screen of output. Writes are split well below it. */
export const MAX_FRAME_LENGTH = 16 * 1024 * 1024

/** Longest line a connection may send before it has proved it knows the token. */
export const MAX_HELLO_LENGTH = 1024

/** The most text one `write` frame carries; longer input is sent as several, so no frame comes near the limit. */
export const MAX_WRITE_LENGTH = 256 * 1024

/** Resets a terminal view, so the screen sent after it replaces whatever the view showed. */
export const RESET_VIEW = '\x1bc'

const NONCE_LENGTH = 64
const PROOF_LENGTH = 64

const MAX_ID_LENGTH = 200
const MAX_PATH_LENGTH = 4096
const MAX_ARGS = 200
const MAX_ARG_LENGTH = 32_768
const MAX_ENV_ENTRIES = 2000
const MAX_META_ENTRIES = 20
const MAX_TABS = 2000
const MAX_TITLE_LENGTH = 1000
const MAX_TERMINAL_SIZE = 1000

/** How to start a process: a file and its arguments, or a raw Windows command line. */
export interface HostCommand {
  file: string
  args: string[] | string
}

/** Kept by the host with a terminal and given back in `list`, such as the shell's id and name. */
export type TerminalMeta = Record<string, string>

export interface StartFrame {
  t: 'start'
  id: number
  tabId: string
  command: HostCommand
  cwd: string
  env: Record<string, string>
  cols?: number
  rows?: number
  busyUnknown?: boolean
  meta?: TerminalMeta
}

/** What the app sends the host. */
export type AppFrame =
  /** `proof` shows the app knows the token, for the host's `nonce`; the host proves itself for the app's `nonce`. */
  | { t: 'hello'; protocol: number; nonce: string; proof: string }
  | { t: 'stop' }
  | { t: 'list'; id: number }
  | StartFrame
  | { t: 'attach'; id: number; tabId: string; viewId: string }
  | { t: 'detach'; viewId: string }
  | { t: 'write'; tabId: string; data: string }
  | { t: 'resize'; tabId: string; cols: number; rows: number }
  | { t: 'snapshot'; id: number; tabId: string }
  | { t: 'busy'; id: number; tabId: string }
  /** How many shells run under the tab's process, for the agent's background commands. */
  | { t: 'shells'; id: number; tabId: string }
  | { t: 'close'; tabId: string }
  | SeshesFrame
  | { t: 'missed'; id: number }
  /** Runs a tray menu item, as a click would; taken only by a host with a test tray. */
  | { t: 'tray'; item: TrayItem; seshId?: string }

/** What a sesh's agent is doing, as the app shows it. */
export type SeshActivity = 'idle' | MarkedActivity

export const SESH_ACTIVITIES: readonly SeshActivity[] = ['idle', 'working', 'question', 'done', 'background']

/** An open sesh, as far as the host needs it for the tray and for notifications while the app is away. */
export interface HostSesh {
  id: string
  title: string
  folder: string
  colour?: number
  conversationId: string
  eventsFile: string
  /** Where the app's reading of the events file got to; the host carries on from there. */
  eventsOffset?: number
  /** Whether the sesh's own Do not disturb was on when the app said so. */
  muted: boolean
  /** When that Do not disturb ends, in milliseconds since 1970; it lasts until the app says otherwise when not given. */
  mutedUntil?: number
  activity: SeshActivity
  /** Whether the PC stays awake while the sesh works, by its own choice or the setting. Off when not given. */
  keepAwake?: boolean
  /** When the wait the agent declared ends, in milliseconds since 1970; no wait when not given. */
  waitUntil?: number
}

/** How the host starts the app again, for a click while the app is closed. */
export interface AppLaunch {
  file: string
  args: string[]
  cwd: string
  env: Record<string, string>
}

/** What the app tells the host about its seshes and itself, whenever any of it changes. */
export interface SeshesFrame {
  t: 'seshes'
  seshes: HostSesh[]
  /** Whether Do not disturb for all seshes was on when the app said so. */
  quiet: boolean
  /** When that Do not disturb ends, in milliseconds since 1970; it lasts until the app says otherwise when not given. */
  quietUntil?: number
  claudeHome: string
  launch: AppLaunch
  /** Whether a newer host build waits for this busy one to be replaced. */
  updateWaiting: boolean
}

/** A tray menu item that does something. */
export type TrayItem = 'open' | 'open-sesh' | 'stop-sesh' | 'stop-all' | 'quit' | 'restart-host'

export const TRAY_ITEMS: readonly TrayItem[] = ['open', 'open-sesh', 'stop-sesh', 'stop-all', 'quit', 'restart-host']

/** What the host asks of the app, from the tray or a notification. */
export type AppCommand = 'show' | 'restart-host' | 'quit'

export const APP_COMMANDS: readonly AppCommand[] = ['show', 'restart-host', 'quit']

/** The app's command line, when the host starts it: show this sesh (`--show-sesh=<id>`), or restart the host. */
export const SHOW_SESH_FLAG = '--show-sesh='
export const RESTART_HOST_FLAG = '--restart-host'

/** A sesh id as it may be given on the command line: never something that reads as a switch. */
export function isSeshIdArg(value: string): boolean {
  return isId(value) && /^[\w-]+$/.test(value) && !value.startsWith('-')
}

export interface HostExit {
  exitCode: number
  signal?: number
}

/** A terminal the host runs or ran, as `list` gives it. */
export interface HostTerminalInfo {
  tabId: string
  meta: TerminalMeta
  /** Set once its process has ended. */
  exit?: HostExit
}

/** What the host sends the app. */
export type HostFrame =
  /** The first frame on every connection. */
  | { t: 'challenge'; nonce: string }
  /** `running` counts the terminals still running a process; `proof` is for the app's nonce. */
  | { t: 'welcome'; protocol: number; build: string; pid: number; running: number; proof: string }
  | { t: 'reply'; id: number; ok: true; value?: unknown }
  | { t: 'reply'; id: number; ok: false; error: string }
  | { t: 'output'; viewId: string; data: string }
  /** `stopped` is set for a terminal stopped from the tray. */
  | { t: 'exit'; tabId: string; exitCode: number; signal?: number; stopped?: boolean }
  /** Memory in bytes of each terminal's process tree, by tab id. */
  | { t: 'usage'; bytes: Record<string, number> }
  | { t: 'command'; name: AppCommand; seshId?: string }

/** One frame per line. */
export function encodeFrame(frame: AppFrame | HostFrame): string {
  return JSON.stringify(frame) + '\n'
}

/** The frame an app sent, or undefined when it is not one this protocol knows. */
export function parseAppFrame(line: string): AppFrame | undefined {
  const value = parseJsonRecord(line)
  if (!value) return undefined
  switch (value.t) {
    case 'hello':
      return isInt(value.protocol) && isHex(value.nonce, NONCE_LENGTH) && isHex(value.proof, PROOF_LENGTH)
        ? { t: 'hello', protocol: value.protocol, nonce: value.nonce, proof: value.proof }
        : undefined
    case 'stop':
      return { t: 'stop' }
    case 'list':
      return isInt(value.id) ? { t: 'list', id: value.id } : undefined
    case 'start':
      return parseStart(value)
    case 'attach':
      return isInt(value.id) && isId(value.tabId) && isId(value.viewId)
        ? { t: 'attach', id: value.id, tabId: value.tabId, viewId: value.viewId }
        : undefined
    case 'detach':
      return isId(value.viewId) ? { t: 'detach', viewId: value.viewId } : undefined
    case 'write':
      return isId(value.tabId) && isText(value.data, MAX_WRITE_LENGTH)
        ? { t: 'write', tabId: value.tabId, data: value.data }
        : undefined
    case 'resize':
      return isId(value.tabId) && isSize(value.cols) && isSize(value.rows)
        ? { t: 'resize', tabId: value.tabId, cols: value.cols, rows: value.rows }
        : undefined
    case 'snapshot':
    case 'busy':
    case 'shells':
      return isInt(value.id) && isId(value.tabId) ? { t: value.t, id: value.id, tabId: value.tabId } : undefined
    case 'close':
      return isId(value.tabId) ? { t: 'close', tabId: value.tabId } : undefined
    case 'seshes':
      return parseSeshes(value)
    case 'missed':
      return isInt(value.id) ? { t: 'missed', id: value.id } : undefined
    case 'tray':
      if (!TRAY_ITEMS.includes(value.item as TrayItem)) return undefined
      if (value.seshId !== undefined && !isId(value.seshId)) return undefined
      return {
        t: 'tray',
        item: value.item as TrayItem,
        ...(value.seshId !== undefined ? { seshId: value.seshId } : {}),
      }
    default:
      return undefined
  }
}

/** The frame a host sent, or undefined when it is not one this protocol knows. */
export function parseHostFrame(line: string): HostFrame | undefined {
  const value = parseJsonRecord(line)
  if (!value) return undefined
  switch (value.t) {
    case 'challenge':
      return isHex(value.nonce, NONCE_LENGTH) ? { t: 'challenge', nonce: value.nonce } : undefined
    case 'welcome': {
      const { protocol, build, pid, running, proof } = value
      return isInt(protocol) &&
        isText(build, MAX_ID_LENGTH) &&
        isInt(pid) &&
        isInt(running) &&
        isHex(proof, PROOF_LENGTH)
        ? { t: 'welcome', protocol, build, pid, running, proof }
        : undefined
    }
    case 'reply':
      if (!isInt(value.id)) return undefined
      if (value.ok === true) return { t: 'reply', id: value.id, ok: true, value: value.value }
      return value.ok === false && typeof value.error === 'string'
        ? { t: 'reply', id: value.id, ok: false, error: value.error }
        : undefined
    case 'output':
      return isId(value.viewId) && typeof value.data === 'string'
        ? { t: 'output', viewId: value.viewId, data: value.data }
        : undefined
    case 'exit':
      if (!isId(value.tabId) || !isInt(value.exitCode)) return undefined
      if (value.signal !== undefined && !isInt(value.signal)) return undefined
      return {
        t: 'exit',
        tabId: value.tabId,
        exitCode: value.exitCode,
        ...(value.signal !== undefined ? { signal: value.signal } : {}),
        ...(value.stopped === true ? { stopped: true } : {}),
      }
    case 'usage': {
      const { bytes } = value
      if (!isRecord(bytes) || Object.keys(bytes).length > MAX_TABS) return undefined
      const entries = Object.entries(bytes)
      if (!entries.every(([tabId, size]) => isId(tabId) && isInt(size) && size >= 0)) return undefined
      return { t: 'usage', bytes: Object.fromEntries(entries) as Record<string, number> }
    }
    case 'command':
      if (!APP_COMMANDS.includes(value.name as AppCommand)) return undefined
      if (value.seshId !== undefined && !isId(value.seshId)) return undefined
      return {
        t: 'command',
        name: value.name as AppCommand,
        ...(value.seshId !== undefined ? { seshId: value.seshId } : {}),
      }
    default:
      return undefined
  }
}

/** The terminals in a `list` reply, or undefined when the reply is not a list of them. */
export function parseTerminalList(value: unknown): HostTerminalInfo[] | undefined {
  if (!Array.isArray(value)) return undefined
  const terminals: HostTerminalInfo[] = []
  for (const item of value) {
    if (!isRecord(item) || !isId(item.tabId) || !isMeta(item.meta)) return undefined
    const exit = item.exit
    if (exit !== undefined && !(isRecord(exit) && isInt(exit.exitCode))) return undefined
    terminals.push({
      tabId: item.tabId,
      meta: item.meta,
      ...(exit !== undefined ? { exit: { exitCode: exit.exitCode as number } } : {}),
    })
  }
  return terminals
}

function parseStart(value: Record<string, unknown>): StartFrame | undefined {
  const { id, tabId, command, cwd, env, cols, rows, busyUnknown, meta } = value
  if (!isInt(id) || !isId(tabId) || !isText(cwd, MAX_PATH_LENGTH) || !isCommand(command) || !isEnv(env))
    return undefined
  if ((cols !== undefined && !isSize(cols)) || (rows !== undefined && !isSize(rows))) return undefined
  if (busyUnknown !== undefined && typeof busyUnknown !== 'boolean') return undefined
  if (meta !== undefined && !isMeta(meta)) return undefined
  return {
    t: 'start',
    id,
    tabId,
    command: { file: command.file, args: command.args },
    cwd,
    env,
    ...(cols !== undefined ? { cols } : {}),
    ...(rows !== undefined ? { rows } : {}),
    ...(busyUnknown ? { busyUnknown } : {}),
    ...(meta !== undefined ? { meta } : {}),
  }
}

function isCommand(value: unknown): value is HostCommand {
  if (!isRecord(value) || !isText(value.file, MAX_PATH_LENGTH) || value.file === '') return false
  const { args } = value
  if (typeof args === 'string') return args.length <= MAX_ARG_LENGTH
  return isArgList(args)
}

function parseSeshes(value: Record<string, unknown>): SeshesFrame | undefined {
  const { seshes, quiet, quietUntil, claudeHome, launch, updateWaiting } = value
  if (!Array.isArray(seshes) || seshes.length > MAX_TABS || typeof quiet !== 'boolean') return undefined
  if (quietUntil !== undefined && !isTime(quietUntil)) return undefined
  if (!isText(claudeHome, MAX_PATH_LENGTH) || typeof updateWaiting !== 'boolean' || !isLaunch(launch)) return undefined
  const parsed: HostSesh[] = []
  for (const sesh of seshes) {
    const known = parseHostSesh(sesh)
    if (!known) return undefined
    parsed.push(known)
  }
  return {
    t: 'seshes',
    seshes: parsed,
    quiet,
    ...(quietUntil !== undefined ? { quietUntil } : {}),
    claudeHome,
    launch,
    updateWaiting,
  }
}

function parseHostSesh(value: unknown): HostSesh | undefined {
  if (!isRecord(value)) return undefined
  const { id, title, folder, colour, conversationId, eventsFile, eventsOffset, muted, mutedUntil, activity } = value
  const { keepAwake, waitUntil } = value
  if (!isId(id) || !isText(title, MAX_TITLE_LENGTH) || !isText(folder, MAX_PATH_LENGTH)) return undefined
  if (!isId(conversationId) || !isText(eventsFile, MAX_PATH_LENGTH) || typeof muted !== 'boolean') return undefined
  if (colour !== undefined && !isInt(colour)) return undefined
  if (eventsOffset !== undefined && !(isInt(eventsOffset) && eventsOffset >= 0)) return undefined
  if (!SESH_ACTIVITIES.includes(activity as SeshActivity)) return undefined
  if (keepAwake !== undefined && typeof keepAwake !== 'boolean') return undefined
  if (waitUntil !== undefined && !isTime(waitUntil)) return undefined
  if (mutedUntil !== undefined && !isTime(mutedUntil)) return undefined
  return {
    id,
    title,
    folder,
    ...(colour !== undefined ? { colour } : {}),
    conversationId,
    eventsFile,
    ...(eventsOffset !== undefined ? { eventsOffset } : {}),
    muted,
    ...(mutedUntil !== undefined ? { mutedUntil } : {}),
    activity: activity as SeshActivity,
    ...(keepAwake ? { keepAwake } : {}),
    ...(waitUntil !== undefined ? { waitUntil } : {}),
  }
}

function isTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Whether Do not disturb is on for a sesh at `now`, from what the app last said. */
export function hostDoNotDisturb(frame: SeshesFrame | undefined, sesh: HostSesh, now: number): boolean {
  const on = (flag: boolean, until: number | undefined): boolean => flag && (until === undefined || until > now)
  return on(frame?.quiet ?? false, frame?.quietUntil) || on(sesh.muted, sesh.mutedUntil)
}

function isLaunch(value: unknown): value is AppLaunch {
  if (!isRecord(value) || !isText(value.file, MAX_PATH_LENGTH) || value.file === '') return false
  if (!isText(value.cwd, MAX_PATH_LENGTH) || !isEnv(value.env)) return false
  const { args } = value
  return isArgList(args)
}

function isArgList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= MAX_ARGS && value.every((arg: unknown) => isText(arg, MAX_ARG_LENGTH))
}

function isEnv(value: unknown): value is Record<string, string> {
  return isStringMap(value, MAX_ENV_ENTRIES, MAX_ARG_LENGTH)
}

function isMeta(value: unknown): value is TerminalMeta {
  return isStringMap(value, MAX_META_ENTRIES, MAX_ID_LENGTH)
}

function isStringMap(value: unknown, maxEntries: number, maxLength: number): value is Record<string, string> {
  if (!isRecord(value)) return false
  const entries = Object.entries(value)
  return (
    entries.length <= maxEntries && entries.every(([key, text]) => key.length <= maxLength && isText(text, maxLength))
  )
}

function isInt(value: unknown): value is number {
  return Number.isSafeInteger(value)
}

function isHex(value: unknown, length: number): value is string {
  return typeof value === 'string' && value.length === length && /^[0-9a-f]+$/.test(value)
}

function isText(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value !== '' && value.length <= MAX_ID_LENGTH
}

function isSize(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_TERMINAL_SIZE
}
