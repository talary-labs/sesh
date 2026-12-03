import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { connect, type Socket } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { HOST_FLAG, hostPipePath, makeHostDir, readHostInfo } from './host-files'
import { startDetached } from './windows-launch'
import {
  encodeFrame,
  HOST_PROTOCOL,
  MAX_FRAME_LENGTH,
  MAX_HELLO_LENGTH,
  parseHostFrame,
  type AppCommand,
  type AppFrame,
  type HostExit,
  type HostFrame,
} from './protocol'
import { appProof, hostDecision, hostProof, proofMatches, type HostVersion } from './handshake'
import { LineReader } from './line-reader'

type Welcome = Extract<HostFrame, { t: 'welcome' }>

/** An app frame that is answered, without the id the connection gives it. */
export type HostRequest = AppFrame extends infer F ? (F extends { id: number } ? Omit<F, 'id'> : never) : never

/** A frame that is not answered. */
export type HostMessage = Exclude<AppFrame, { id: number } | { t: 'hello' } | { t: 'stop' }>

/**
 * One app's connection to the host, after hello. Emits 'output' and 'exit' as the host sends them, and 'closed' once,
 * with whether the app closed it itself.
 */
export class HostConnection extends EventEmitter<{
  output: [viewId: string, data: string]
  exit: [tabId: string, exit: HostExit & { stopped?: boolean }]
  /** Memory of each terminal's process tree, by tab id. */
  usage: [bytes: Record<string, number>]
  command: [name: AppCommand, seshId?: string]
  closed: [expected: boolean]
}> {
  private nextId = 1
  private readonly pending = new Map<number, { resolve: (value: unknown) => void; reject: (error: Error) => void }>()
  private leaving = false
  private isClosed = false

  constructor(
    private readonly socket: Socket,
    reader: FrameReader,
    readonly welcome: Welcome,
    private readonly requestTimeoutMs = REQUEST_TIMEOUT_MS,
  ) {
    super()
    reader.deliverTo((frame) => this.onFrame(frame))
    socket.on('close', () => this.onClose())
  }

  get closed(): boolean {
    return this.isClosed
  }

  /**
   * Sends a request and resolves with the host's answer. Rejects with its error, when the connection closes, or when the
   * host does not answer in time.
   */
  request(frame: HostRequest): Promise<unknown> {
    if (this.isClosed) return Promise.reject(new Error('The sesh host is not connected'))
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`The sesh host did not answer ${frame.t} in time`))
      }, this.requestTimeoutMs)
      const settle =
        <T>(done: (value: T) => void) =>
        (value: T): void => {
          clearTimeout(timer)
          done(value)
        }
      this.pending.set(id, { resolve: settle(resolve), reject: settle(reject) })
      this.socket.write(encodeFrame({ ...frame, id }))
    })
  }

  send(frame: HostMessage): void {
    if (!this.isClosed) this.socket.write(encodeFrame(frame))
  }

  /** Closes the connection; the host keeps running what it runs. */
  leave(): void {
    this.leaving = true
    this.socket.end()
  }

  /** Asks the host to stop every terminal and exit, and resolves once it has closed the connection. */
  stopHost(): Promise<void> {
    this.leaving = true
    const closed = new Promise<void>((resolve) => (this.isClosed ? resolve() : this.once('closed', () => resolve())))
    this.socket.write(encodeFrame({ t: 'stop' }))
    return closed
  }

  private onFrame(frame: HostFrame): void {
    switch (frame.t) {
      case 'reply': {
        const waiting = this.pending.get(frame.id)
        this.pending.delete(frame.id)
        if (frame.ok) waiting?.resolve(frame.value)
        else waiting?.reject(new Error(frame.error))
        return
      }
      case 'output':
        this.emit('output', frame.viewId, frame.data)
        return
      case 'exit':
        this.emit('exit', frame.tabId, {
          exitCode: frame.exitCode,
          ...(frame.signal !== undefined ? { signal: frame.signal } : {}),
          ...(frame.stopped ? { stopped: true } : {}),
        })
        return
      case 'usage':
        this.emit('usage', frame.bytes)
        return
      case 'command':
        this.emit('command', frame.name, frame.seshId)
        return
      case 'welcome':
      case 'challenge':
        return
    }
  }

  private onClose(): void {
    if (this.isClosed) return
    this.isClosed = true
    for (const { reject } of this.pending.values()) reject(new Error('The sesh host closed the connection'))
    this.pending.clear()
    this.emit('closed', this.leaving)
  }
}

/** Holds the frames that come before the connection is ready for them. */
class FrameReader extends LineReader {
  private handler?: (frame: HostFrame) => void
  private readonly held: HostFrame[] = []

  deliver(frame: HostFrame): void {
    if (this.handler) this.handler(frame)
    else this.held.push(frame)
  }

  deliverTo(handler: (frame: HostFrame) => void): void {
    this.handler = handler
    for (const frame of this.held.splice(0)) handler(frame)
  }
}

export interface ConnectOptions {
  userData: string
  /** What `execPath` is given before the host's own arguments, such as the script Electron runs in development. */
  hostArgs: string[]
  execPath: string
  env: NodeJS.ProcessEnv
  /** This app's protocol and the build of its host script. */
  ours: HostVersion
  /** Asks the user what to do about a host that runs seshes but cannot be used. */
  ask: (running: number) => Promise<'restart' | 'quit'>
  /** Starts a host and gives its process id when known; tests replace it. */
  startHost?: () => number | undefined
  /** Whether a process runs; tests replace it. */
  isRunning?: (pid: number) => boolean
  timeoutMs?: number
}

/** Thrown when the user chose to leave a host that cannot be used as it is. */
export class HostDeclinedError extends Error {}

const CONNECT_TIMEOUT_MS = 15_000
/** How long a host may take to challenge and welcome a connection; one that hangs is not waited for longer. */
const HANDSHAKE_TIMEOUT_MS = 5000
const REQUEST_TIMEOUT_MS = 15_000
const RETRY_MS = 100
/**
 * A host started while an old one still held the pipe gives up at once. One whose process cannot be watched is started
 * again after this.
 */
const RESTART_AFTER_MS = 1000
/** The least wait between two starts, so hosts that give up at once are not started back to back. */
const MIN_RESTART_MS = 250
/** The longest wait for a started host that still runs: its process id may since name another process. */
const MAX_WAIT_MS = 5000

/**
 * Reaches the host of `userData`, starting it when none answers, and makes sure it is one this app can use: an idle
 * host that does not match is replaced, and the user is asked about a busy one that cannot be used.
 */
export async function connectHost(options: ConnectOptions): Promise<HostConnection> {
  const startHost = options.startHost ?? (() => launchHost(options))
  let replaced = false
  for (;;) {
    const connection = await reachOrStart(
      options.userData,
      startHost,
      options.isRunning ?? processRuns,
      options.timeoutMs ?? CONNECT_TIMEOUT_MS,
    )
    const { welcome } = connection
    const decision = hostDecision(options.ours, welcome, welcome.running)
    if (decision === 'use') return connection
    if (decision === 'ask' && (await options.ask(welcome.running)) === 'quit') {
      connection.leave()
      throw new HostDeclinedError('The running seshes were left to the sesh host from an older sesh')
    }
    if (replaced) {
      connection.leave()
      throw new Error('The sesh host still does not match after it was started again')
    }
    await connection.stopHost()
    replaced = true
  }
}

async function reachOrStart(
  userData: string,
  startHost: () => number | undefined,
  isRunning: (pid: number) => boolean,
  timeoutMs: number,
): Promise<HostConnection> {
  const deadline = Date.now() + timeoutMs
  let started: StartedHost | undefined
  for (;;) {
    const connection = await open(userData)
    if (connection) return connection
    if (Date.now() > deadline) throw new Error('The sesh host did not start')
    if (shouldStartHost(started, Date.now(), isRunning)) {
      const at = Date.now()
      const pid = startHost()
      started = pid === undefined ? { at } : { at, pid }
    }
    await delay(RETRY_MS)
  }
}

/** A host this app started and is waiting for. */
export interface StartedHost {
  at: number
  pid?: number
}

/**
 * Whether to start a host now: none was started yet, or the one started gave up. A slow host that still runs is waited
 * for up to a limit, as a second one would only slow both down.
 */
export function shouldStartHost(
  started: StartedHost | undefined,
  now: number,
  isRunning: (pid: number) => boolean,
): boolean {
  if (started === undefined) return true
  const waited = now - started.at
  if (started.pid !== undefined) return waited > MAX_WAIT_MS || (waited > MIN_RESTART_MS && !isRunning(started.pid))
  return waited > RESTART_AFTER_MS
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

/**
 * Connects, answers the host's challenge with proof of the token the host wrote, and checks the host's proof in return
 * before anything else is sent. Undefined when no host answers, it cannot prove itself, or it does not do so in time.
 */
export async function open(
  userData: string,
  timeouts: { handshakeMs?: number; requestMs?: number } = {},
): Promise<HostConnection | undefined> {
  const socket = await connected(hostPipePath(userData))
  if (!socket) return undefined
  const info = readHostInfo(userData)
  if (!info) {
    socket.destroy()
    return undefined
  }
  socket.setEncoding('utf8')
  const nonce = randomBytes(32).toString('hex')
  let welcomed: Welcome | undefined
  let helloSent = false
  let settle: () => void = () => undefined
  const settled = new Promise<void>((resolve) => (settle = resolve))
  const reader = new FrameReader(
    (line) => {
      const frame = parseHostFrame(line)
      if (welcomed && frame) {
        reader.deliver(frame)
      } else if (frame?.t === 'challenge' && !helloSent) {
        helloSent = true
        socket.write(
          encodeFrame({ t: 'hello', protocol: HOST_PROTOCOL, nonce, proof: appProof(info.token, frame.nonce) }),
        )
      } else if (frame?.t === 'welcome' && helloSent && proofMatches(hostProof(info.token, nonce), frame.proof)) {
        welcomed = frame
        settle()
      } else {
        socket.destroy()
      }
    },
    () => socket.destroy(),
    MAX_HELLO_LENGTH,
  )
  socket.on('data', (chunk: string) => reader.push(chunk))
  socket.on('error', () => socket.destroy())
  socket.once('close', () => settle())
  const timer = setTimeout(() => socket.destroy(), timeouts.handshakeMs ?? HANDSHAKE_TIMEOUT_MS)
  await settled
  clearTimeout(timer)
  if (!welcomed || socket.destroyed) return undefined
  reader.maxLength = MAX_FRAME_LENGTH
  return new HostConnection(socket, reader, welcomed, timeouts.requestMs)
}

function connected(pipe: string): Promise<Socket | undefined> {
  return new Promise((resolve) => {
    const socket = connect(pipe)
    socket.once('connect', () => {
      socket.removeAllListeners('error')
      resolve(socket)
    })
    socket.once('error', () => resolve(undefined))
  })
}

/**
 * Starts a host that outlives this app, as an Electron app with no windows. It keeps its own log, and works in its own
 * folder, so it never holds the folder sesh was started from.
 */
function launchHost({ userData, hostArgs, execPath, env }: ConnectOptions): number | undefined {
  const cwd = makeHostDir(userData)
  const args = [...hostArgs, HOST_FLAG, '--user-data', userData]
  // An Electron app, for its tray and notifications, even when this app was started in Node mode by a test.
  const { ELECTRON_RUN_AS_NODE: _node, ...hostEnv } = env
  if (process.platform === 'win32') {
    try {
      return startDetached(execPath, args, hostEnv, cwd)
    } catch (error) {
      console.warn('The sesh host is started the plain way, sharing what this app passes on:', error)
    }
  }
  // Detached, so it leaves this app's process group and, on Windows, the job that would end it with the app.
  const child = spawn(execPath, args, { detached: true, stdio: 'ignore', windowsHide: true, env: hostEnv, cwd })
  child.unref()
  return child.pid
}
