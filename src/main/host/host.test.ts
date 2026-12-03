import { EventEmitter } from 'node:events'
import { mkdirSync } from 'node:fs'
import { connect, createServer, type Socket } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import type { TerminalSnapshot } from '../../shared/ipc'
import type { TerminalExit, TerminalOptions, TerminalViewer } from '../terminals/terminal'
import { useTempDir } from '../test/temp-dir'
import { until } from '../test/until'
import { connectHost, HostDeclinedError, open, type HostConnection } from './host-connection'
import { hostDir, hostPipePath, writeHostInfo } from './host-files'
import { HostServer, type HostServerOptions } from './host-server'
import { HostTerminals, type HostedTerminal } from './host-terminals'
import { HOST_PROTOCOL, type SeshesFrame } from './protocol'
import type { SeshNotification } from '../../shared/notifications'

const tempDir = useTempDir()

/** Stands in for a terminal: records what it is sent and lets a test write output or end it. */
class FakeTerminal extends EventEmitter<{ exit: [TerminalExit] }> {
  static started: FakeTerminal[] = []
  readonly written: string[] = []
  readonly viewers = new Set<TerminalViewer>()
  size = { cols: 80, rows: 24 }
  disposed = false
  ended = false
  lastOutputAt: number | undefined

  constructor(readonly options: TerminalOptions) {
    super()
    FakeTerminal.started.push(this)
  }

  get pid(): number | undefined {
    return this.ended ? undefined : 1000
  }

  write(data: string): void {
    this.written.push(data)
  }

  resize(cols: number, rows: number): void {
    this.size = { cols, rows }
  }

  snapshot(): Promise<TerminalSnapshot> {
    return Promise.resolve({ data: 'screen', ...this.size })
  }

  attach(viewer: TerminalViewer): Promise<TerminalSnapshot> {
    this.viewers.add(viewer)
    return this.snapshot()
  }

  detach(viewer: TerminalViewer): void {
    this.viewers.delete(viewer)
  }

  dispose(): void {
    this.disposed = true
  }

  abandon(): void {
    this.disposed = true
  }

  kill(): void {
    this.end(1)
  }

  output(data: string): void {
    for (const viewer of this.viewers) viewer(data)
  }

  end(exitCode: number): void {
    this.ended = true
    this.emit('exit', { exitCode })
  }
}

interface Running {
  server: HostServer
  terminals: HostTerminals
  idle: number
  stopped: number
}

const servers: HostServer[] = []
const connections: HostConnection[] = []

afterEach(() => {
  for (const connection of connections.splice(0)) connection.leave()
  for (const server of servers.splice(0)) server.close()
  FakeTerminal.started = []
})

/** Starts a host for `userData` in this process, as the host's own entry would. */
async function startHost(
  userData: string,
  protocol = HOST_PROTOCOL,
  build = 'b1',
  idleMs = 20,
  maxBufferedBytes?: number,
  extra: Partial<HostServerOptions> = {},
): Promise<Running> {
  mkdirSync(hostDir(userData), { recursive: true })
  const terminals = new HostTerminals({
    createTerminal: (options) => new FakeTerminal(options) as unknown as HostedTerminal,
    killTrees: () => true,
  })
  const running: Running = { server: undefined as unknown as HostServer, terminals, idle: 0, stopped: 0 }
  const token = `token-${build}-${protocol}`
  running.server = new HostServer({
    pipe: hostPipePath(userData),
    token,
    protocol,
    build,
    terminals,
    idleMs,
    onIdle: () => running.idle++,
    onStop: () => running.stopped++,
    ...(maxBufferedBytes !== undefined ? { maxBufferedBytes } : {}),
    ...extra,
  })
  servers.push(running.server)
  await running.server.listen()
  writeHostInfo(userData, { pid: process.pid, protocol, build, token })
  return running
}

async function reach(userData: string, options: Partial<Parameters<typeof connectHost>[0]> = {}) {
  const connection = await connectHost({
    userData,
    hostArgs: [],
    execPath: 'unused',
    env: {},
    ours: { protocol: HOST_PROTOCOL, build: 'b1' },
    ask: () => Promise.resolve('quit'),
    startHost: () => void startHost(userData),
    timeoutMs: 5000,
    ...options,
  })
  connections.push(connection)
  return connection
}

const startFrame = (tabId: string) => ({
  t: 'start' as const,
  tabId,
  command: { file: 'sh', args: [] },
  cwd: '/w',
  env: { A: '1' },
  meta: { shell: 'sh' },
})

describe('sesh host', () => {
  it('tells apps of a terminal stopped from the tray, and takes seshes, missed notifications and test tray items', async () => {
    const userData = tempDir()
    const seen: { seshes: SeshesFrame[]; items: string[] } = { seshes: [], items: [] }
    const missed: SeshNotification = {
      id: 'n1',
      seshId: 's1',
      title: 'Fix',
      folder: '/w',
      kind: 'done',
      preview: 'ok',
      at: 'now',
      read: false,
      done: false,
    }
    const running = await startHost(userData, HOST_PROTOCOL, 'b1', 20, undefined, {
      onSeshes: (frame) => seen.seshes.push(frame),
      takeMissed: () => [missed],
      onTrayItem: (item, seshId) => seen.items.push(`${item}:${seshId ?? ''}`),
    })
    const host = await open(userData)
    if (!host) throw new Error('no host')
    connections.push(host)
    const exits: unknown[] = []
    host.on('exit', (tabId, exit) => exits.push([tabId, exit]))
    await host.request(startFrame('s1'))
    running.terminals.stop('s1')
    // Listed as ended at once, before its process has gone.
    expect(await host.request({ t: 'list' })).toEqual([{ tabId: 's1', meta: { shell: 'sh' }, exit: { exitCode: -1 } }])
    FakeTerminal.started[0]?.end(1)
    await until(() => exits.length === 1)
    expect(exits).toEqual([['s1', { exitCode: 1, stopped: true }]])

    const frame: SeshesFrame = {
      t: 'seshes',
      seshes: [],
      quiet: false,
      claudeHome: '/c',
      launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      updateWaiting: false,
    }
    host.send(frame)
    host.send({ t: 'tray', item: 'stop-all' })
    await until(() => seen.seshes.length === 1 && seen.items.length === 1)
    expect(seen.items).toEqual(['stop-all:'])
    expect(await host.request({ t: 'missed' })).toEqual([missed])
  })

  it('starts the host when none answers and runs terminals for the app', async () => {
    const userData = tempDir()
    const host = await reach(userData)
    const outputs: string[] = []
    const exits: [string, TerminalExit][] = []
    host.on('output', (viewId, data) => outputs.push(`${viewId}:${data}`))
    host.on('exit', (tabId, exit) => exits.push([tabId, exit]))

    await host.request(startFrame('s1'))
    const terminal = FakeTerminal.started[0]
    expect(terminal?.options).toMatchObject({ cwd: '/w', env: { A: '1' } })
    expect(await host.request({ t: 'attach', tabId: 's1', viewId: 'v1' })).toEqual({
      data: 'screen',
      cols: 80,
      rows: 24,
    })
    terminal?.output('hi')
    host.send({ t: 'write', tabId: 's1', data: 'typed' })
    host.send({ t: 'resize', tabId: 's1', cols: 100, rows: 30 })
    await until(() => outputs.length === 1 && terminal?.written.length === 1 && terminal.size.cols === 100)
    expect(outputs).toEqual(['v1:hi'])

    // Starting a tab again ends the terminal it had, so no process is left behind.
    await host.request(startFrame('s1'))
    expect(terminal?.disposed).toBe(true)
    const restarted = FakeTerminal.started[1]
    await expect(host.request({ t: 'snapshot', tabId: 'nope' })).rejects.toThrow()
    expect(await host.request({ t: 'shells', tabId: 'nope' })).toBeNull()
    restarted?.end(2)
    await until(() => exits.length === 1)
    expect(exits).toEqual([['s1', { exitCode: 2 }]])
    expect(await host.request({ t: 'list' })).toEqual([{ tabId: 's1', meta: { shell: 'sh' }, exit: { exitCode: 2 } }])
  })

  it('closes a connection that cannot prove the token, having sent nothing but its challenge', async () => {
    const userData = tempDir()
    await startHost(userData)
    for (const first of [
      { t: 'hello', protocol: HOST_PROTOCOL, nonce: 'a'.repeat(64), proof: 'b'.repeat(64) },
      { t: 'list', id: 1 },
      { t: 'hello', protocol: HOST_PROTOCOL, nonce: 'a'.repeat(64), proof: 'b'.repeat(64), pad: 'x'.repeat(2000) },
    ]) {
      const received = await new Promise<string>((resolve) => {
        let text = ''
        const socket = connect(hostPipePath(userData), () => socket.write(JSON.stringify(first) + '\n'))
        socket.setEncoding('utf8')
        socket.on('data', (chunk: string) => (text += chunk))
        socket.on('close', () => resolve(text))
      })
      expect(
        received
          .trim()
          .split('\n')
          .map((line) => (JSON.parse(line) as { t: string }).t),
      ).toEqual(['challenge'])
    }
  })

  it('sends nothing past its hello to something on the pipe that cannot prove the token, or does not answer', async () => {
    const userData = tempDir()
    mkdirSync(hostDir(userData), { recursive: true })
    writeHostInfo(userData, { pid: process.pid, protocol: HOST_PROTOCOL, build: 'b1', token: 'the-token' })
    for (const answer of ['wrong proof', 'silence'] as const) {
      const heard: string[] = []
      const squatter = createServer((socket) => {
        socket.setEncoding('utf8')
        socket.on('data', (chunk: string) => heard.push(chunk))
        if (answer === 'silence') return
        socket.write(JSON.stringify({ t: 'challenge', nonce: 'c'.repeat(64) }) + '\n')
        socket.once('data', () => {
          const welcome = {
            t: 'welcome',
            protocol: HOST_PROTOCOL,
            build: 'b1',
            pid: 1,
            running: 0,
            proof: 'd'.repeat(64),
          }
          socket.write(JSON.stringify(welcome) + '\n')
        })
      })
      await new Promise<void>((resolve) => squatter.listen(hostPipePath(userData), resolve))
      try {
        expect(await open(userData, { handshakeMs: 300 })).toBeUndefined()
        const frames = heard.join('').trim()
        expect(frames === '' || frames.split('\n').every((line) => line.includes('"hello"'))).toBe(true)
        expect(frames).not.toContain('the-token')
      } finally {
        await new Promise((resolve) => squatter.close(resolve))
      }
    }
  })

  it('gives up on a request the host does not answer', async () => {
    const userData = tempDir()
    const running = await startHost(userData)
    const host = await open(userData, { requestMs: 50 })
    if (!host) throw new Error('no host')
    connections.push(host)
    let release: () => void = () => undefined
    const answering = new Promise<boolean>((resolve) => (release = () => resolve(true)))
    running.terminals.isBusy = () => answering
    await host.request(startFrame('s1'))
    await expect(host.request({ t: 'busy', tabId: 's1' })).rejects.toThrow(/did not answer busy in time/)
    release()
  })

  it('holds back output an app does not read, and shows its views afresh once it reads again', async () => {
    const userData = tempDir()
    const running = await startHost(userData, HOST_PROTOCOL, 'b1', 20, 64 * 1024)
    const host = await open(userData)
    if (!host) throw new Error('no host')
    connections.push(host)
    await host.request(startFrame('s1'))
    await host.request({ t: 'attach', tabId: 's1', viewId: 'v1' })
    const outputs: string[] = []
    host.on('output', (_viewId, data) => outputs.push(data))
    const socket = (host as unknown as { socket: Socket }).socket
    socket.pause()
    const terminal = FakeTerminal.started[0]
    const line = 'y'.repeat(16 * 1024)
    for (let i = 0; i < 400; i++) terminal?.output(line)
    socket.resume()
    await until(() => outputs.some((data) => data.startsWith('\x1bc')))
    expect(outputs.length).toBeLessThan(400)
    expect(outputs.at(-1)).toBe('\x1bcscreen')
    expect(running.terminals.list()).toHaveLength(1)
  })

  it('keeps running terminals when the app leaves, drops ended ones, and is idle once nothing runs', async () => {
    const userData = tempDir()
    const running = await startHost(userData)
    const first = await reach(userData)
    await first.request(startFrame('s1'))
    await first.request(startFrame('s2'))
    FakeTerminal.started[1]?.end(0)
    first.leave()
    await until(() => running.terminals.list().length === 1)

    const second = await reach(userData)
    expect(second.welcome.running).toBe(1)
    expect(await second.request({ t: 'list' })).toEqual([{ tabId: 's1', meta: { shell: 'sh' } }])
    second.send({ t: 'close', tabId: 's1' })
    await until(() => FakeTerminal.started[0]?.disposed === true)
    second.leave()
    await until(() => running.idle === 1)
  })

  it('replaces an idle host of another build', async () => {
    const userData = tempDir()
    const old = await startHost(userData, HOST_PROTOCOL, 'old')
    const host = await reach(userData)
    expect(old.stopped).toBe(1)
    expect(host.welcome.build).toBe('b1')
  })

  it('keeps using a busy host of another build that speaks the same protocol', async () => {
    const userData = tempDir()
    const old = await startHost(userData, HOST_PROTOCOL, 'old')
    const first = await open(userData)
    if (!first) throw new Error('no host')
    connections.push(first)
    await first.request(startFrame('s1'))
    const host = await reach(userData)
    expect(old.stopped).toBe(0)
    expect(host.welcome.build).toBe('old')
  })

  it('asks about a busy host that speaks another protocol: quit leaves it, restart replaces it', async () => {
    const userData = tempDir()
    const old = await startHost(userData, HOST_PROTOCOL + 1, 'old')
    old.terminals.start('s1', { command: { file: 'sh', args: [] }, cwd: '/w', env: {} })
    const asked: number[] = []
    await expect(
      reach(userData, { ask: (count) => (asked.push(count), Promise.resolve('quit')) }),
    ).rejects.toBeInstanceOf(HostDeclinedError)
    expect(asked).toEqual([1])
    expect(old.stopped).toBe(0)

    const host = await reach(userData, { ask: () => Promise.resolve('restart') })
    expect(old.stopped).toBe(1)
    expect(FakeTerminal.started[0]?.disposed).toBe(true)
    expect(host.welcome.protocol).toBe(HOST_PROTOCOL)
  })
})

describe('HostTerminals', () => {
  it('asks views after an app went away to have the screen drawn again, until one resizes it', async () => {
    const terminals = new HostTerminals({
      createTerminal: (options) => new FakeTerminal(options) as unknown as HostedTerminal,
      killTrees: () => true,
    })
    const viewer = (): void => undefined
    terminals.start('s1:conversation', { command: { file: 'sh', args: [] }, cwd: '/w', env: {} })
    const firstApp = {}
    expect((await terminals.attach('s1:conversation', 'v1', firstApp, viewer)).redraw).toBeUndefined()

    terminals.detachOwner(firstApp)
    expect((await terminals.attach('s1:conversation', 'v2', {}, viewer)).redraw).toBe(true)
    expect((await terminals.attach('s1:conversation', 'v3', {}, viewer)).redraw).toBe(true)
    terminals.resize('s1:conversation', 79, 24)
    expect((await terminals.attach('s1:conversation', 'v4', {}, viewer)).redraw).toBeUndefined()

    // An app that stops its views before it goes, as a closing window does, counts the same.
    const closingApp = {}
    await terminals.attach('s1:conversation', 'v5', closingApp, viewer)
    for (const viewId of ['v2', 'v3', 'v4', 'v5']) terminals.detach(viewId)
    terminals.detachOwner(closingApp)
    expect((await terminals.attach('s1:conversation', 'v6', {}, viewer)).redraw).toBe(true)
  })
})
