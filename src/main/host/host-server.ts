import { randomBytes } from 'node:crypto'
import { chmodSync, rmSync } from 'node:fs'
import { connect, createServer, type Server, type Socket } from 'node:net'
import type { TerminalViewer } from '../terminals/terminal'
import type { HostTerminals } from './host-terminals'
import {
  encodeFrame,
  MAX_FRAME_LENGTH,
  MAX_HELLO_LENGTH,
  parseAppFrame,
  RESET_VIEW,
  type AppFrame,
  type HostFrame,
  type SeshesFrame,
  type TrayItem,
} from './protocol'
import { appProof, hostProof, proofMatches } from './handshake'
import { LineReader } from './line-reader'
import type { SeshNotification } from '../../shared/notifications'
import { errorMessage } from '../../shared/errors'

export interface HostServerOptions {
  pipe: string
  token: string
  protocol: number
  build: string
  terminals: HostTerminals
  /** Called when no app is connected and nothing runs, for a while. */
  onIdle: () => void
  /** Called when an app asks the host to stop, once every terminal has been stopped. */
  onStop: () => void
  /** How long the host waits, idle, before `onIdle`. */
  idleMs?: number
  /** How long a new host waits for its first app before it counts as idle. */
  firstAppMs?: number
  /** How much a connection may have waiting to be sent before its views' output is held back. */
  maxBufferedBytes?: number
  /** The app described its seshes. */
  onSeshes?: (frame: SeshesFrame) => void
  /** The notifications given while no app was connected, handed over once. */
  takeMissed?: () => SeshNotification[]
  /** Runs a tray item for a test; without it, `tray` frames are ignored. */
  onTrayItem?: (item: TrayItem, seshId?: string) => void
  /** How many apps are connected changed. */
  onAppsChanged?: (count: number) => void
}

const IDLE_MS = 1000
const FIRST_APP_MS = 30_000
/** A connection must say hello within this, so a stray one cannot keep the host from exiting. */
const HELLO_TIMEOUT_MS = 10_000
const MAX_BUFFERED_BYTES = 4 * 1024 * 1024

/** A connection that proved it knows the token: `ready` once its protocol matches, else it may only stop the host. */
type ConnectionState = 'new' | 'ready' | 'mismatch'

interface Connection {
  socket: Socket
  state: ConnectionState
  reader: LineReader
  /** The host's challenge to this connection. */
  nonce: string
  /** Set while the app reads slower than its terminals write: output is not sent, and its views go stale. */
  paused: boolean
  /** Views that missed output while paused, by view id, with their tab. */
  stale: Map<string, string>
}

/**
 * Serves the host's terminals to apps over a local pipe. Every connection is challenged first and must prove it knows
 * the host's token; anything else closes it with nothing but the challenge sent. The host proves itself in return.
 * Listening on the pipe is the lock that keeps one host per pipe.
 */
export class HostServer {
  private readonly server: Server
  private readonly connections = new Set<Connection>()
  private idleTimer?: NodeJS.Timeout

  constructor(private readonly options: HostServerOptions) {
    this.server = createServer((socket) => this.serve(socket))
    options.terminals.on('exit', (tabId, exit) => {
      this.broadcast({
        t: 'exit',
        tabId,
        exitCode: exit.exitCode,
        ...(exit.signal ? { signal: exit.signal } : {}),
        ...(exit.stopped ? { stopped: true } : {}),
      })
      this.checkIdle(this.options.idleMs ?? IDLE_MS)
    })
  }

  /** Rejects with EADDRINUSE when another host has the pipe. */
  async listen(): Promise<void> {
    const { pipe } = this.options
    try {
      await this.listenOnce()
    } catch (error) {
      if (pipe.startsWith('\\\\') || (error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
      // A socket file outlives a host that crashed; it is taken over only when nothing answers on it.
      if (await answers(pipe)) throw error
      rmSync(pipe, { force: true })
      await this.listenOnce()
    }
    if (!pipe.startsWith('\\\\')) chmodSync(pipe, 0o600)
    this.checkIdle(this.options.firstAppMs ?? FIRST_APP_MS)
  }

  close(): void {
    clearTimeout(this.idleTimer)
    for (const { socket } of this.connections) socket.destroy()
    this.server.close()
  }

  private listenOnce(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.once('error', reject)
      this.server.listen(this.options.pipe, () => {
        this.server.off('error', reject)
        resolve()
      })
    })
  }

  private serve(socket: Socket): void {
    const reader = new LineReader(
      (line) => this.onLine(connection, line),
      () => socket.destroy(),
      MAX_HELLO_LENGTH,
    )
    const connection: Connection = {
      socket,
      state: 'new',
      reader,
      nonce: randomBytes(32).toString('hex'),
      paused: false,
      stale: new Map(),
    }
    this.connections.add(connection)
    clearTimeout(this.idleTimer)
    socket.setEncoding('utf8')
    socket.setTimeout(HELLO_TIMEOUT_MS, () => socket.destroy())
    socket.on('data', (chunk: string) => reader.push(chunk))
    socket.on('error', () => socket.destroy())
    socket.on('close', () => {
      reader.stop()
      this.connections.delete(connection)
      this.options.terminals.detachOwner(connection)
      const wasReady = connection.state === 'ready'
      this.options.terminals.keepExited = this.readyCount() > 0
      if (wasReady) this.options.onAppsChanged?.(this.readyCount())
      this.checkIdle(this.options.idleMs ?? IDLE_MS)
    })
    this.send(connection, { t: 'challenge', nonce: connection.nonce })
  }

  private onLine(connection: Connection, line: string): void {
    const frame = parseAppFrame(line)
    if (connection.state === 'new') {
      const { token, protocol, build } = this.options
      if (frame?.t !== 'hello' || !proofMatches(appProof(token, connection.nonce), frame.proof)) {
        connection.socket.destroy()
        return
      }
      connection.socket.setTimeout(0)
      connection.reader.maxLength = MAX_FRAME_LENGTH
      connection.state = frame.protocol === protocol ? 'ready' : 'mismatch'
      if (connection.state === 'ready') {
        this.options.terminals.keepExited = true
        this.options.onAppsChanged?.(this.readyCount())
      }
      const running = this.options.terminals.runningCount()
      const proof = hostProof(token, frame.nonce)
      this.send(connection, { t: 'welcome', protocol, build, pid: process.pid, running, proof })
      return
    }
    if (frame?.t === 'stop') {
      this.stop()
      return
    }
    if (!frame || connection.state !== 'ready') return
    void this.handle(connection, frame)
  }

  private async handle(connection: Connection, frame: AppFrame): Promise<void> {
    const { terminals } = this.options
    switch (frame.t) {
      case 'list':
        return this.reply(connection, frame.id, () => terminals.list())
      case 'start': {
        const { id, tabId, command, cwd, env, cols, rows, busyUnknown, meta } = frame
        return this.reply(connection, id, () => {
          terminals.start(
            tabId,
            {
              command,
              cwd,
              env,
              ...(cols !== undefined ? { cols } : {}),
              ...(rows !== undefined ? { rows } : {}),
              ...(busyUnknown ? { busyUnknown } : {}),
            },
            meta,
          )
          return true
        })
      }
      case 'attach':
        return this.reply(connection, frame.id, () =>
          terminals.attach(frame.tabId, frame.viewId, connection, this.viewer(connection, frame.tabId, frame.viewId)),
        )
      case 'snapshot':
        return this.reply(connection, frame.id, () => terminals.snapshot(frame.tabId))
      case 'busy':
        return this.reply(connection, frame.id, () => terminals.isBusy(frame.tabId))
      case 'shells':
        return this.reply(connection, frame.id, () => terminals.shellsRunning(frame.tabId))
      case 'detach':
        connection.stale.delete(frame.viewId)
        terminals.detach(frame.viewId)
        return
      case 'write':
        terminals.write(frame.tabId, frame.data)
        return
      case 'resize':
        terminals.resize(frame.tabId, frame.cols, frame.rows)
        return
      case 'close':
        terminals.close(frame.tabId)
        return
      case 'seshes':
        this.options.onSeshes?.(frame)
        return
      case 'missed':
        return this.reply(connection, frame.id, () => this.options.takeMissed?.() ?? [])
      case 'tray':
        this.options.onTrayItem?.(frame.item, frame.seshId)
        return
      case 'hello':
      case 'stop':
        return
    }
  }

  /** Sends a view's output, or marks the view stale while the connection is held back. */
  private viewer(connection: Connection, tabId: string, viewId: string): TerminalViewer {
    return (data) => {
      if (connection.paused) connection.stale.set(viewId, tabId)
      else this.send(connection, { t: 'output', viewId, data })
    }
  }

  /** The app caught up: each stale view gets its screen afresh, then live output again. */
  private resume(connection: Connection): void {
    connection.paused = false
    const { terminals } = this.options
    for (const [viewId, tabId] of [...connection.stale]) {
      connection.stale.delete(viewId)
      terminals
        .attach(tabId, viewId, connection, this.viewer(connection, tabId, viewId))
        .then(({ data }) => this.send(connection, { t: 'output', viewId, data: RESET_VIEW + data }))
        .catch(() => undefined)
    }
  }

  private async reply(connection: Connection, id: number, work: () => unknown): Promise<void> {
    try {
      const value = await work()
      this.send(connection, { t: 'reply', id, ok: true, value })
    } catch (error) {
      this.send(connection, {
        t: 'reply',
        id,
        ok: false,
        error: errorMessage(error),
      })
    }
  }

  private stop(): void {
    this.options.terminals.stopAll()
    this.close()
    this.options.onStop()
  }

  private send(connection: Connection, frame: HostFrame): void {
    const { socket } = connection
    if (socket.destroyed) return
    socket.write(encodeFrame(frame))
    // An app that does not read must not make the host hold its terminals' output without end.
    if (!connection.paused && socket.writableLength > (this.options.maxBufferedBytes ?? MAX_BUFFERED_BYTES)) {
      connection.paused = true
      socket.once('drain', () => this.resume(connection))
    }
  }

  /** How many apps are connected. */
  appCount(): number {
    return this.readyCount()
  }

  /** Sends a frame to every connected app. */
  sendToApps(frame: HostFrame): void {
    this.broadcast(frame)
  }

  private broadcast(frame: HostFrame): void {
    for (const connection of this.connections) if (connection.state === 'ready') this.send(connection, frame)
  }

  private readyCount(): number {
    return [...this.connections].filter(({ state }) => state === 'ready').length
  }

  /** Calls `onIdle` after `delayMs` if by then no app is connected and nothing runs. */
  private checkIdle(delayMs: number): void {
    clearTimeout(this.idleTimer)
    if (this.connections.size > 0 || this.options.terminals.runningCount() > 0) return
    this.idleTimer = setTimeout(() => {
      if (this.connections.size === 0 && this.options.terminals.runningCount() === 0) this.options.onIdle()
    }, delayMs)
  }
}

/** Whether something listens on a socket file. */
function answers(pipe: string): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect(pipe)
    socket.once('connect', () => {
      socket.destroy()
      resolve(true)
    })
    socket.once('error', () => resolve(false))
  })
}
