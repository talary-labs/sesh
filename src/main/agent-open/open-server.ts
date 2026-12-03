import { createHmac, randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { createServer, type Server, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { MAX_REQUEST_LENGTH, parseRequest, type OpenAnswer, type OpenKind } from './protocol'

/** What a request carries besides its target: the browser it names for a page, and a bookmark's arguments. */
export interface OpenExtra {
  browser?: string
  args: readonly string[]
}

/** Opens `target` for a sesh, or lists what it names, and says what came of it. */
export type OpenHandler = (seshId: string, target: string, extra: OpenExtra) => Promise<OpenAnswer>

/** How long a program may take to send its request once connected. */
const REQUEST_TIMEOUT_MS = 10_000

/** A local pipe name, or a socket file outside Windows, that no other run of sesh uses. */
export function newPipePath(platform: NodeJS.Platform = process.platform): string {
  const name = `sesh-open-${randomBytes(8).toString('hex')}`
  return platform === 'win32' ? `\\\\.\\pipe\\${name}` : path.join(tmpdir(), `${name}.sock`)
}

export interface OpenServerOptions {
  requestTimeoutMs?: number
  /** Makes each sesh's token; the same secret gives the same tokens, so a sesh's programs outlive a restart of sesh. */
  secret?: Buffer
}

/**
 * The channel programs in a sesh use to ask sesh to open something. One pipe serves every sesh; each sesh's programs
 * carry a token that names it, valid while the sesh is open.
 */
export class OpenServer {
  private readonly tokens = new Map<string, string>()
  private readonly server: Server
  private readonly requestTimeoutMs: number
  private readonly secret: Buffer

  constructor(
    readonly pipe: string,
    private readonly handlers: Partial<Record<OpenKind, OpenHandler>>,
    options: OpenServerOptions = {},
  ) {
    this.requestTimeoutMs = options.requestTimeoutMs ?? REQUEST_TIMEOUT_MS
    this.secret = options.secret ?? randomBytes(32)
    this.server = createServer((socket) => this.serve(socket))
  }

  listen(): Promise<void> {
    if (!this.pipe.startsWith('\\\\')) rmSync(this.pipe, { force: true })
    return new Promise((resolve, reject) => {
      this.server.once('error', reject)
      this.server.listen(this.pipe, () => {
        this.server.off('error', reject)
        resolve()
      })
    })
  }

  /** The sesh's token, taken from then on until the sesh is dropped. */
  tokenFor(seshId: string): string {
    const token = createHmac('sha256', this.secret).update(seshId).digest('hex')
    this.tokens.set(token, seshId)
    return token
  }

  /** Forgets the sesh's token, so its programs are answered as not open. */
  drop(seshId: string): void {
    for (const [token, owner] of this.tokens) if (owner === seshId) this.tokens.delete(token)
  }

  stop(): void {
    this.server.close()
  }

  private serve(socket: Socket): void {
    let received = ''
    socket.setEncoding('utf8')
    socket.on('error', () => socket.destroy())
    socket.setTimeout(this.requestTimeoutMs, () => socket.destroy())
    socket.on('data', (chunk: string) => {
      received += chunk
      const end = received.indexOf('\n')
      if (end === -1 && received.length <= MAX_REQUEST_LENGTH) return
      socket.removeAllListeners('data')
      // Opening the page may take longer than sending the request did.
      socket.setTimeout(0)
      void this.answer(end === -1 ? undefined : received.slice(0, end)).then((answer) => {
        if (!socket.destroyed) socket.end(JSON.stringify(answer) + '\n')
      })
    })
  }

  private async answer(line: string | undefined): Promise<OpenAnswer> {
    const request = line === undefined ? undefined : parseRequest(line)
    if (!request) return { outcome: 'problem', message: 'sesh did not understand the request.' }
    const seshId = this.tokens.get(request.token)
    if (seshId === undefined) return { outcome: 'not-open', message: 'This sesh is no longer open in sesh.' }
    const handler = this.handlers[request.kind]
    if (!handler) return { outcome: 'problem', message: `sesh cannot open a ${request.kind} yet.` }
    try {
      const extra = { ...(request.browser !== undefined ? { browser: request.browser } : {}), args: request.args ?? [] }
      return await handler(seshId, request.target, extra)
    } catch (error) {
      return { outcome: 'problem', message: `sesh could not open it: ${String(error)}` }
    }
  }
}
