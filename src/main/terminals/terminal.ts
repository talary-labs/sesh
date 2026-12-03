import { EventEmitter } from 'node:events'
import { SerializeAddon } from '@xterm/addon-serialize'
import { Terminal as HeadlessTerminal } from '@xterm/headless'
import { spawn, type IDisposable, type IPty } from 'node-pty'
import type { TerminalSnapshot } from '../../shared/ipc'
import { DEFAULT_COLS, DEFAULT_ROWS, SCROLLBACK_LINES } from '../../shared/terminal'
import type { LaunchCommand } from '../agent/launch'

export interface TerminalOptions {
  command: LaunchCommand
  cwd: string
  env: NodeJS.ProcessEnv
  cols?: number
  rows?: number
  /** Whether the busy check cannot see the commands it runs, so it always counts as busy. */
  busyUnknown?: boolean
}

export interface TerminalExit {
  exitCode: number
  signal?: number
  /** Set when the process ended because the sesh host stopped. */
  hostLost?: boolean
  /** Set when the user stopped it from the sesh icon by the clock. */
  stopped?: boolean
}

/** Something that shows a terminal, such as a window. */
export type TerminalViewer = (data: string) => void

/** Output is collected this long before it is passed on, so a busy agent does not flood IPC. */
const OUTPUT_BATCH_MS = 8

/**
 * One process in a pseudo terminal, plus a headless terminal that mirrors its screen. The mirror lets any window that
 * starts showing the terminal (now or, later, after the terminal moves to another window) get the full screen first
 * and then live output. Emits 'exit' once when the process ends.
 */
export class Terminal extends EventEmitter<{ exit: [TerminalExit] }> {
  private readonly pty: IPty
  private readonly mirror: HeadlessTerminal
  private readonly serializer = new SerializeAddon()
  private readonly viewers = new Set<TerminalViewer>()
  private readonly pendingViewers = new Set<TerminalViewer>()
  private pendingOutput = ''
  private flushTimer?: NodeJS.Timeout
  private attachQueue: Promise<unknown> = Promise.resolve()
  private attaching = false
  private exitInfo?: TerminalExit
  private disposed = false
  /** When the process last wrote output, in milliseconds since 1970. */
  lastOutputAt: number | undefined
  private readonly ptyListeners: IDisposable[]

  constructor(options: TerminalOptions) {
    super()
    const cols = options.cols ?? DEFAULT_COLS
    const rows = options.rows ?? DEFAULT_ROWS
    this.mirror = new HeadlessTerminal({ cols, rows, scrollback: SCROLLBACK_LINES, allowProposedApi: true })
    this.mirror.loadAddon(this.serializer)
    this.pty = spawn(options.command.file, options.command.args, {
      name: 'xterm-256color',
      cwd: options.cwd,
      env: options.env,
      cols,
      rows,
    })
    this.ptyListeners = [
      this.pty.onData((data) => this.onOutput(data)),
      this.pty.onExit(({ exitCode, signal }) => this.onExit({ exitCode, ...(signal ? { signal } : {}) })),
    ]
  }

  /** The process id, until the process has ended. */
  get pid(): number | undefined {
    return this.exitInfo || this.disposed ? undefined : this.pty.pid
  }

  get exited(): TerminalExit | undefined {
    return this.exitInfo
  }

  write(data: string): void {
    if (!this.exitInfo && !this.disposed) this.pty.write(data)
  }

  resize(cols: number, rows: number): void {
    if (this.disposed) return
    this.mirror.resize(cols, rows)
    if (!this.exitInfo) this.pty.resize(cols, rows)
  }

  /** The screen as it is now, without becoming a viewer. Output not yet passed on is left out. */
  async snapshot(): Promise<TerminalSnapshot> {
    await new Promise<void>((resolve) => this.mirror.write('', resolve))
    return this.currentScreen()
  }

  /**
   * Adds a viewer and returns the screen to show before the live output that follows. Output is held back while the
   * snapshot is taken, so the viewer neither misses nor repeats any of it.
   */
  attach(viewer: TerminalViewer): Promise<TerminalSnapshot> {
    this.pendingViewers.add(viewer)
    const attached = this.attachQueue.then(async () => {
      this.attaching = true
      try {
        this.flush()
        await new Promise<void>((resolve) => this.mirror.write('', resolve))
        // A viewer detached while it waited is not added.
        if (this.pendingViewers.delete(viewer)) this.viewers.add(viewer)
        return this.currentScreen()
      } finally {
        this.attaching = false
        this.scheduleFlush()
      }
    })
    this.attachQueue = attached.catch(() => undefined)
    return attached
  }

  detach(viewer: TerminalViewer): void {
    this.pendingViewers.delete(viewer)
    this.viewers.delete(viewer)
  }

  /** Ends the process. The terminal still emits 'exit' when it is gone. */
  kill(): void {
    if (this.exitInfo) return
    try {
      this.pty.kill()
    } catch {
      // Already gone: the exit event follows.
    }
  }

  /** Ends the process and stops all work: no more output, events or timers. */
  dispose(): void {
    if (this.disposed) return
    this.kill()
    this.abandon()
  }

  /** Stops all work without ending the process, for a process that has been ended by other means. */
  abandon(): void {
    if (this.disposed) return
    this.disposed = true
    for (const listener of this.ptyListeners) listener.dispose()
    clearTimeout(this.flushTimer)
    this.flushTimer = undefined
    this.pendingOutput = ''
    this.viewers.clear()
    this.pendingViewers.clear()
    this.mirror.dispose()
  }

  private currentScreen(): TerminalSnapshot {
    return { data: this.serializer.serialize(), cols: this.mirror.cols, rows: this.mirror.rows }
  }

  private onOutput(data: string): void {
    if (this.disposed) return
    this.lastOutputAt = Date.now()
    this.pendingOutput += data
    this.scheduleFlush()
  }

  private scheduleFlush(): void {
    if (this.disposed || this.flushTimer || this.pendingOutput === '') return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = undefined
      if (!this.attaching) this.flush()
    }, OUTPUT_BATCH_MS)
  }

  private flush(): void {
    if (this.disposed || this.pendingOutput === '') return
    const data = this.pendingOutput
    this.pendingOutput = ''
    this.mirror.write(data)
    for (const viewer of this.viewers) viewer(data)
  }

  private onExit(exit: TerminalExit): void {
    if (this.disposed) return
    this.exitInfo = exit
    clearTimeout(this.flushTimer)
    this.flushTimer = undefined
    // Output can still be held back by an attach; it is passed on when the attach finishes.
    if (!this.attaching) this.flush()
    this.emit('exit', exit)
  }
}
