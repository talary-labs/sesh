import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import type { WebContents } from 'electron'
import type { TerminalSnapshot, TerminalView } from '../../shared/ipc'
import type { HostConnection } from '../host/host-connection'
import {
  parseTerminalList,
  RESET_VIEW,
  type AppCommand,
  type HostTerminalInfo,
  type SeshesFrame,
  type TerminalMeta,
} from '../host/protocol'
import { pieces } from '../host/line-reader'
import type { SeshNotification } from '../../shared/notifications'
import { isRecord } from '../persistence/json-file'
import { sendTo } from '../ipc/renderer-events'
import type { TerminalExit, TerminalOptions } from './terminal'

/** The part of a window's web contents a terminal view needs. */
export type ViewerContents = Pick<WebContents, 'id' | 'send' | 'isDestroyed' | 'once'>

/** The part of a host connection the terminals use, so tests can stand in for it. */
export type HostLink = Pick<HostConnection, 'request' | 'send' | 'leave' | 'on' | 'welcome' | 'stopHost'>

export interface TerminalHostOptions {
  /** Reaches the host, starting one when none runs. */
  connect: () => Promise<HostLink>
  /** Reaches the host that runs now, without starting one; undefined when none answers. */
  reopen?: () => Promise<HostLink | undefined>
  /** Whether a process runs; tests replace it. */
  isRunning?: (pid: number) => boolean
  reconnectDelayMs?: number
}

/** How often a dropped connection to a host still running is tried again before the host counts as lost. */
const RECONNECT_ATTEMPTS = 5
const RECONNECT_DELAY_MS = 200

interface View {
  tabId: string
  contents: ViewerContents
}

/**
 * The terminal of every tab of every open sesh, by tab id (see `src/shared/tabs.ts`), run by the sesh host. Windows
 * show a terminal through views of their own, and only a window showing a terminal can type into it or resize it.
 * Emits 'exit' once per tab. A dropped connection to a host still running is made again and every view shown afresh;
 * when the host itself stopped, every tab exits with `hostLost` and a new host is started.
 */
export class TerminalHost extends EventEmitter<{
  exit: [tabId: string, exit: TerminalExit]
  /** What the user typed or pasted into a tab's terminal. */
  input: [tabId: string, data: string]
  /** The memory of each running terminal's process tree, by tab id, as the host measured it. */
  usage: [bytes: Record<string, number>]
  /** The host asks for something from its tray or a notification. */
  command: [name: AppCommand, seshId?: string]
  /** A connection to a host was made, which says what it is. */
  connected: [welcome: HostLink['welcome']]
}> {
  private link?: Promise<HostLink>
  /** Counts connections made, so events of one that was replaced are ignored. */
  private generation = 0
  private readonly wired = new WeakSet<HostLink>()
  /** The tabs the host runs or ran, until closed, and whether each has exited. An ended tab keeps its last screen. */
  private readonly tabs = new Map<string, { exited: boolean }>()
  private readonly views = new Map<string, View>()
  private readonly watchedContents = new WeakSet<ViewerContents>()
  /** What was last said about the seshes, said again to every new connection. */
  private described?: SeshesFrame
  /** The connection that is ready now, if any. */
  private ready?: HostLink
  /** Set once sesh let go of the host or stopped it as it quits. */
  private finished = false

  constructor(private readonly options: TerminalHostOptions) {
    super()
  }

  /** The host's terminals, running or ended, now known to this app. */
  async running(): Promise<HostTerminalInfo[]> {
    const terminals = parseTerminalList(await (await this.host()).request({ t: 'list' }))
    if (!terminals) throw new Error('The sesh host sent a terminal list sesh does not understand')
    for (const { tabId, exit } of terminals) this.tabs.set(tabId, { exited: exit !== undefined })
    return terminals
  }

  /** Starts the tab's terminal. When the host cannot start it, the tab exits with code -1. */
  start(tabId: string, options: TerminalOptions & { meta?: TerminalMeta }): void {
    this.tabs.set(tabId, { exited: false })
    const { command, cwd, env, cols, rows, busyUnknown, meta } = options
    const frame = {
      t: 'start' as const,
      tabId,
      command,
      cwd,
      env: definedOnly(env),
      ...(cols !== undefined ? { cols } : {}),
      ...(rows !== undefined ? { rows } : {}),
      ...(busyUnknown ? { busyUnknown } : {}),
      ...(meta ? { meta } : {}),
    }
    this.host()
      .then((host) => host.request(frame))
      .catch((error: unknown) => {
        console.warn(`Terminal ${tabId} could not be started:`, error)
        if (this.tabs.delete(tabId)) this.emit('exit', tabId, { exitCode: -1 })
      })
  }

  /** Starts showing the tab's terminal in a window: its screen so far, then live output to the new view. */
  async attach(tabId: string, contents: ViewerContents): Promise<TerminalView> {
    if (!this.tabs.has(tabId)) throw new Error(`No terminal for tab ${tabId}`)
    const viewId = randomUUID()
    this.views.set(viewId, { tabId, contents })
    this.detachWhenDestroyed(contents)
    const snapshot = parseSnapshot(await (await this.host()).request({ t: 'attach', tabId, viewId }))
    return { viewId, snapshot }
  }

  /** The tab's screen, read without showing it anywhere. */
  async snapshot(tabId: string): Promise<TerminalSnapshot> {
    if (!this.tabs.has(tabId)) throw new Error(`No terminal for tab ${tabId}`)
    return parseSnapshot(await (await this.host()).request({ t: 'snapshot', tabId }))
  }

  /** Whether the tab's shell may be running a command. True when that cannot be told. */
  async isBusy(tabId: string): Promise<boolean> {
    if (this.tabs.get(tabId)?.exited !== false) return false
    try {
      return (await (await this.host()).request({ t: 'busy', tabId })) === true
    } catch {
      return false
    }
  }

  /** How many shells run under the tab's process; undefined when that cannot be told, as by a host from before. */
  async shellsRunning(tabId: string): Promise<number | undefined> {
    if (this.tabs.get(tabId)?.exited !== false) return undefined
    try {
      const count = await (await this.host()).request({ t: 'shells', tabId })
      return typeof count === 'number' ? count : undefined
    } catch {
      return undefined
    }
  }

  /** Stops a view. Views of other windows, and views already gone, are left alone. */
  detach(viewId: string, contentsId: number): void {
    if (!this.ownView(viewId, contentsId)) return
    this.views.delete(viewId)
    this.sendToHost({ t: 'detach', viewId })
  }

  write(viewId: string, contentsId: number, data: string): void {
    const view = this.ownView(viewId, contentsId)
    if (!view || !this.tabs.has(view.tabId)) return
    // A large paste goes in several frames, so none comes near the size the host accepts.
    for (const piece of pieces(data)) this.sendToHost({ t: 'write', tabId: view.tabId, data: piece })
    this.emit('input', view.tabId, data)
  }

  /**
   * Sets the terminal's size, from its newest view only. While a terminal moves to another window both windows show it
   * for a moment, and a late size change from the window it left must not undo the new window's size.
   */
  resize(viewId: string, contentsId: number, cols: number, rows: number): void {
    const view = this.ownView(viewId, contentsId)
    if (view && this.newestView(view.tabId) === viewId) this.sendToHost({ t: 'resize', tabId: view.tabId, cols, rows })
  }

  /** Ends the tab's process, if still running, and forgets its terminal and views. */
  close(tabId: string): void {
    const known = this.tabs.delete(tabId)
    this.forgetViews(tabId)
    if (known) this.sendToHost({ t: 'close', tabId })
  }

  /** Tells the host about the open seshes, now and again after every reconnection. */
  describe(frame: SeshesFrame): void {
    // Once sesh lets go of the host or stops it, nothing should start one again.
    if (this.finished) return
    this.described = frame
    // A connection being made is told once it is ready.
    if (this.ready) this.ready.send(frame)
    else void this.host().catch(() => undefined)
  }

  /** The notifications the host gave while this app was away; the host forgets them once given. */
  async takeMissed(): Promise<SeshNotification[]> {
    return parseMissed(await (await this.host()).request({ t: 'missed' }))
  }

  /** Stops the host and every terminal in it, as when sesh closes and the user chose to stop the seshes. */
  async stopHost(): Promise<void> {
    this.finished = true
    const link = this.link
    if (!link) return
    this.link = undefined
    this.tabs.clear()
    this.views.clear()
    await link.then((host) => host.stopHost()).catch(() => undefined)
  }

  /**
   * Stops the host and every terminal in it, each ending as stopped by the user, so a newer host can start. The next
   * request starts it.
   */
  async restartHost(): Promise<void> {
    const link = this.link
    this.link = undefined
    this.generation++
    await link?.then((host) => host.stopHost()).catch(() => undefined)
    this.lost({ stopped: true })
  }

  /** Lets go of the host, which keeps every terminal running. For when sesh quits. */
  leave(): void {
    this.finished = true
    const link = this.link
    this.link = undefined
    this.tabs.clear()
    this.views.clear()
    void link?.then((host) => host.leave()).catch(() => undefined)
  }

  /** The connection to the host, made on first use and again after the host was lost. */
  private host(): Promise<HostLink> {
    this.link ??= this.track(this.options.connect())
    return this.link
  }

  /** Makes a connection being made the current one; requests wait for it. */
  private track(connecting: Promise<HostLink>): Promise<HostLink> {
    const generation = ++this.generation
    const link = connecting.then((host) => {
      this.wire(host, generation)
      return host
    })
    link.catch(() => {
      if (this.generation === generation) this.link = undefined
    })
    return link
  }

  private wire(host: HostLink, generation: number): void {
    if (this.wired.has(host)) return
    this.wired.add(host)
    host.on('output', (viewId, data) => {
      const view = this.views.get(viewId)
      if (view) sendTo(view.contents, 'terminal:output', viewId, data)
    })
    host.on('exit', (tabId, exit) => this.exited(tabId, exit))
    host.on('usage', (bytes) => this.emit('usage', bytes))
    host.on('command', (name, seshId) => this.emit('command', name, seshId))
    this.ready = host
    if (this.described) host.send(this.described)
    this.emit('connected', host.welcome)
    host.on('closed', (expected) => {
      if (this.ready === host) this.ready = undefined
      if (this.generation !== generation) return
      if (expected) this.link = undefined
      else this.link = this.track(this.recover(host.welcome.pid))
    })
  }

  /**
   * The connection dropped. A host that still runs is reached again and its terminals taken up where they are; else
   * the host is lost, and a new one is started.
   */
  private async recover(pid: number): Promise<HostLink> {
    const { reopen, isRunning = processRuns, reconnectDelayMs = RECONNECT_DELAY_MS } = this.options
    for (let attempt = 0; reopen && attempt < RECONNECT_ATTEMPTS && isRunning(pid); attempt++) {
      const host = await reopen().catch(() => undefined)
      if (host?.welcome.pid === pid) {
        // `track` has made this recovery the current connection by now.
        this.wire(host, this.generation)
        await this.reconcile(host)
        return host
      }
      host?.leave()
      await delay(reconnectDelayMs)
    }
    this.lost()
    return this.options.connect()
  }

  /** Brings what this app knows in line with the host it reached again, and shows every view afresh. */
  private async reconcile(host: HostLink): Promise<void> {
    const terminals = parseTerminalList(await host.request({ t: 'list' }).catch(() => undefined)) ?? []
    const known = new Map(terminals.map((info) => [info.tabId, info]))
    for (const [tabId, tab] of [...this.tabs]) {
      const info = known.get(tabId)
      if (info?.exit) this.exited(tabId, info.exit)
      if (info) continue
      // Gone from the host while this app was away from it: an ended terminal it no longer kept, or one that ended.
      this.tabs.delete(tabId)
      this.forgetViews(tabId)
      if (!tab.exited) this.emit('exit', tabId, { exitCode: -1 })
    }
    for (const [viewId, view] of this.views) {
      host
        .request({ t: 'attach', tabId: view.tabId, viewId })
        .then((value) => {
          const { data } = parseSnapshot(value)
          if (this.views.get(viewId) === view) sendTo(view.contents, 'terminal:output', viewId, RESET_VIEW + data)
        })
        .catch(() => undefined)
    }
  }

  private exited(tabId: string, exit: TerminalExit): void {
    const tab = this.tabs.get(tabId)
    if (!tab || tab.exited) return
    tab.exited = true
    this.emit('exit', tabId, exit)
  }

  /** The host stopped: every tab it ran has ended. */
  private lost(why: Pick<TerminalExit, 'stopped'> = {}): void {
    const tabs = [...this.tabs]
    this.tabs.clear()
    for (const [tabId, { exited }] of tabs) {
      this.forgetViews(tabId)
      if (!exited) this.emit('exit', tabId, { exitCode: -1, hostLost: true, ...why })
    }
  }

  /** Sends in order with every other frame, once connected. Nothing is sent when the host cannot be reached. */
  private sendToHost(frame: Parameters<HostLink['send']>[0]): void {
    this.host()
      .then((host) => host.send(frame))
      .catch(() => undefined)
  }

  private forgetViews(tabId: string): void {
    for (const [viewId, view] of this.views) if (view.tabId === tabId) this.views.delete(viewId)
  }

  private newestView(tabId: string): string | undefined {
    let newest: string | undefined
    // Views are kept in the order they attached.
    for (const [viewId, view] of this.views) if (view.tabId === tabId) newest = viewId
    return newest
  }

  private ownView(viewId: string, contentsId: number): View | undefined {
    const view = this.views.get(viewId)
    return view?.contents.id === contentsId ? view : undefined
  }

  private detachWhenDestroyed(contents: ViewerContents): void {
    if (this.watchedContents.has(contents)) return
    this.watchedContents.add(contents)
    const contentsId = contents.id
    contents.once('destroyed', () => {
      for (const viewId of [...this.views.keys()]) this.detach(viewId, contentsId)
    })
  }
}

function parseSnapshot(value: unknown): TerminalSnapshot {
  if (
    !isRecord(value) ||
    typeof value.data !== 'string' ||
    !Number.isInteger(value.cols) ||
    !Number.isInteger(value.rows)
  ) {
    throw new Error('The sesh host sent a screen sesh does not understand')
  }
  return {
    data: value.data,
    cols: value.cols as number,
    rows: value.rows as number,
    ...(value.redraw === true ? { redraw: true } : {}),
  }
}

const KINDS = ['done', 'failed', 'question', 'permission', 'ended']

/** The notifications in a `missed` reply; whatever is not one is left out. */
function parseMissed(value: unknown): SeshNotification[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item: unknown): SeshNotification[] => {
    if (!isRecord(item)) return []
    const { id, seshId, title, folder, colour, kind, preview, at, read } = item
    const texts = [id, seshId, title, folder, preview, at]
    if (!texts.every((text) => typeof text === 'string' && text.length <= 10_000)) return []
    if (!KINDS.includes(kind as string) || typeof read !== 'boolean') return []
    if (colour !== undefined && !Number.isInteger(colour)) return []
    return [
      {
        id: id as string,
        seshId: seshId as string,
        title: title as string,
        folder: folder as string,
        ...(colour !== undefined ? { colour: colour as number } : {}),
        kind: kind as SeshNotification['kind'],
        preview: preview as string,
        at: at as string,
        read,
        done: false,
      },
    ]
  })
}

function processRuns(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // Running, but owned by someone else: this app may not signal it.
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

function definedOnly(env: NodeJS.ProcessEnv): Record<string, string> {
  return Object.fromEntries(Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined))
}
