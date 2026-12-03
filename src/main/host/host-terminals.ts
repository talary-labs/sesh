import { seshIdOfTab } from '../../shared/tabs'
import { EventEmitter } from 'node:events'
import type { TerminalSnapshot } from '../../shared/ipc'
import { countShellsUnder } from '../terminals/background-shells'
import { hasChildProcess as hasChild, killTrees as killProcessTrees } from '../terminals/child-processes'
import { Terminal, type TerminalExit, type TerminalOptions, type TerminalViewer } from '../terminals/terminal'
import type { HostTerminalInfo, TerminalMeta } from './protocol'

/** The part of a terminal the host uses, so tests can stand in for it. */
export type HostedTerminal = Pick<
  Terminal,
  | 'pid'
  | 'write'
  | 'resize'
  | 'snapshot'
  | 'attach'
  | 'detach'
  | 'kill'
  | 'dispose'
  | 'abandon'
  | 'once'
  | 'lastOutputAt'
>

export interface HostTerminalsOptions {
  createTerminal?: (options: TerminalOptions) => HostedTerminal
  hasChildProcess?: (pid: number) => Promise<boolean>
  killTrees?: (pids: number[]) => boolean
}

interface Hosted {
  terminal: HostedTerminal
  meta: TerminalMeta
  busyUnknown: boolean
  exit?: TerminalExit
  /** Set once the user stopped it from the tray, so its exit says so. */
  stopping?: boolean
  /** Set when the app that showed it went away; views are told to have it drawn again until one resizes it. */
  unseen?: boolean
  /** The connection whose view was the last to stop showing it. */
  lastShownBy?: object
}

interface View {
  tabId: string
  /** The connection that attached it, so its views go when it does. */
  owner: object
  viewer: TerminalViewer
}

/**
 * The host's terminals by tab id, and the views apps show them through. A terminal that ended is kept, for its last
 * screen, only while `keepExited` is on, which the host sets while an app is connected. Emits 'exit' once per terminal.
 */
export class HostTerminals extends EventEmitter<{ exit: [tabId: string, exit: TerminalExit] }> {
  private readonly terminals = new Map<string, Hosted>()
  private readonly views = new Map<string, View>()
  private keepExitedTerminals = false
  private readonly createTerminal: (options: TerminalOptions) => HostedTerminal
  private readonly hasChildProcess: (pid: number) => Promise<boolean>
  private readonly killTrees: (pids: number[]) => boolean

  constructor(options: HostTerminalsOptions = {}) {
    super()
    this.createTerminal = options.createTerminal ?? ((terminalOptions) => new Terminal(terminalOptions))
    this.hasChildProcess = options.hasChildProcess ?? hasChild
    this.killTrees = options.killTrees ?? killProcessTrees
  }

  set keepExited(keep: boolean) {
    this.keepExitedTerminals = keep
    if (keep) return
    for (const [tabId, hosted] of [...this.terminals]) if (hosted.exit) this.close(tabId)
  }

  /**
   * Starts the tab's terminal. A terminal the tab had is ended first, as the app no longer shows it. Throws when the
   * process cannot be started.
   */
  start(tabId: string, options: TerminalOptions, meta: TerminalMeta = {}): void {
    this.close(tabId)
    const hosted: Hosted = { terminal: this.createTerminal(options), meta, busyUnknown: options.busyUnknown ?? false }
    this.terminals.set(tabId, hosted)
    hosted.terminal.once('exit', (exit) => this.onExit(tabId, hosted, exit))
  }

  /**
   * Every terminal, with its exit once it ended. One being stopped counts as ended already: its process may take a
   * moment to go, and an app starting meanwhile must resume its sesh, not take up the one going.
   */
  list(): HostTerminalInfo[] {
    return [...this.terminals].map(([tabId, { meta, exit, stopping }]) => {
      const ended = exit ?? (stopping ? { exitCode: -1 } : undefined)
      return {
        tabId,
        meta,
        ...(ended ? { exit: { exitCode: ended.exitCode, ...(ended.signal ? { signal: ended.signal } : {}) } } : {}),
      }
    })
  }

  /** When any terminal of the sesh last wrote output; undefined when none has. */
  lastOutputAt(seshId: string): number | undefined {
    let last: number | undefined
    for (const [tabId, { terminal }] of this.terminals) {
      if (seshIdOfTab(tabId) !== seshId || terminal.lastOutputAt === undefined) continue
      last = Math.max(last ?? 0, terminal.lastOutputAt)
    }
    return last
  }

  /** How many terminals still run a process. */
  runningCount(): number {
    return [...this.terminals.values()].filter(({ exit }) => !exit).length
  }

  /** The process id of each terminal still running, by tab id. */
  pids(): Map<string, number> {
    const pids = new Map<string, number>()
    for (const [tabId, { terminal, exit }] of this.terminals) {
      if (!exit && terminal.pid !== undefined) pids.set(tabId, terminal.pid)
    }
    return pids
  }

  /** Ends the tab's process and those under it; its exit, marked stopped, still follows. */
  stop(tabId: string): void {
    const hosted = this.terminals.get(tabId)
    const pid = hosted?.terminal.pid
    if (!hosted || hosted.exit || pid === undefined) return
    hosted.stopping = true
    if (!this.killTrees([pid])) hosted.terminal.kill()
  }

  /** Starts a view of the tab's terminal: its screen so far, then live output through `send`. */
  async attach(tabId: string, viewId: string, owner: object, send: TerminalViewer): Promise<TerminalSnapshot> {
    const hosted = this.hosted(tabId)
    this.detach(viewId)
    const view: View = { tabId, owner, viewer: send }
    this.views.set(viewId, view)
    const snapshot = await hosted.terminal.attach(view.viewer)
    return hosted.unseen ? { ...snapshot, redraw: true } : snapshot
  }

  detach(viewId: string): void {
    const view = this.views.get(viewId)
    if (!view) return
    const hosted = this.terminals.get(view.tabId)
    hosted?.terminal.detach(view.viewer)
    this.views.delete(viewId)
    if (hosted && !this.isShown(view.tabId)) hosted.lastShownBy = view.owner
  }

  /**
   * Stops every view a connection made. Terminals it showed last, also through views it stopped before it went, are
   * marked to be drawn again when shown.
   */
  detachOwner(owner: object): void {
    for (const [viewId, view] of [...this.views]) if (view.owner === owner) this.detach(viewId)
    for (const [tabId, hosted] of this.terminals) {
      if (hosted.lastShownBy === owner && !this.isShown(tabId)) hosted.unseen = true
    }
  }

  private isShown(tabId: string): boolean {
    return [...this.views.values()].some((view) => view.tabId === tabId)
  }

  write(tabId: string, data: string): void {
    this.terminals.get(tabId)?.terminal.write(data)
  }

  resize(tabId: string, cols: number, rows: number): void {
    const hosted = this.terminals.get(tabId)
    if (!hosted) return
    // A view that sized it has drawn it, so later views need no redraw.
    hosted.unseen = false
    hosted.terminal.resize(cols, rows)
  }

  snapshot(tabId: string): Promise<TerminalSnapshot> {
    return this.hosted(tabId).terminal.snapshot()
  }

  /** Whether the tab's shell may be running a command. True when that cannot be told. */
  isBusy(tabId: string): Promise<boolean> {
    const hosted = this.terminals.get(tabId)
    const pid = hosted?.terminal.pid
    if (!hosted || pid === undefined) return Promise.resolve(false)
    return hosted.busyUnknown ? Promise.resolve(true) : this.hasChildProcess(pid)
  }

  /** How many shells run under the tab's process; null when that cannot be told. */
  async shellsRunning(tabId: string): Promise<number | null> {
    const pid = this.terminals.get(tabId)?.terminal.pid
    return pid === undefined ? null : ((await countShellsUnder(pid)) ?? null)
  }

  /** Ends the tab's process, if still running, and forgets it and its views. */
  close(tabId: string): void {
    const hosted = this.terminals.get(tabId)
    if (!hosted) return
    this.forget(tabId)
    hosted.terminal.dispose()
  }

  /** Ends every process and the processes under it at once, then forgets every terminal. */
  stopAll(): void {
    const pids = [...this.terminals.values()].flatMap(({ terminal }) =>
      terminal.pid === undefined ? [] : [terminal.pid],
    )
    // Ending a terminal one by one blocks for about two seconds each on Windows.
    const killed = this.killTrees(pids)
    for (const [tabId, { terminal }] of [...this.terminals]) {
      this.forget(tabId)
      if (killed) terminal.abandon()
      else terminal.dispose()
    }
  }

  private onExit(tabId: string, hosted: Hosted, exit: TerminalExit): void {
    if (this.terminals.get(tabId) !== hosted) return
    hosted.exit = hosted.stopping ? { ...exit, stopped: true } : exit
    this.emit('exit', tabId, hosted.exit)
    if (!this.keepExitedTerminals) this.close(tabId)
  }

  private forget(tabId: string): void {
    this.terminals.delete(tabId)
    for (const [viewId, view] of [...this.views]) if (view.tabId === tabId) this.views.delete(viewId)
  }

  private hosted(tabId: string): Hosted {
    const hosted = this.terminals.get(tabId)
    if (!hosted) throw new Error(`No terminal for tab ${tabId}`)
    return hosted
  }
}
