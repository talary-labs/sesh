import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import type { HostMessage, HostRequest } from '../host/host-connection'
import { MAX_WRITE_LENGTH, type AppCommand, type HostExit, type SeshesFrame } from '../host/protocol'
import { until } from '../test/until'
import type { TerminalExit } from './terminal'
import { TerminalHost, type HostLink, type ViewerContents } from './terminal-host'

/** A stand-in for a window's web contents that records the terminal output sent to it. */
class FakeContents extends EventEmitter {
  private static nextId = 1
  readonly id = FakeContents.nextId++
  readonly output = new Map<string, string>()

  send(channel: string, viewId: string, data: string): void {
    if (channel === 'terminal:output') this.output.set(viewId, (this.output.get(viewId) ?? '') + data)
  }

  isDestroyed(): boolean {
    return false
  }

  get contents(): ViewerContents {
    return this as unknown as ViewerContents
  }
}

/** Stands in for a connection to the host: records frames and answers requests as told. */
class FakeLink extends EventEmitter<{
  output: [viewId: string, data: string]
  exit: [tabId: string, exit: HostExit & { stopped?: boolean }]
  usage: [bytes: Record<string, number>]
  command: [name: AppCommand, seshId?: string]
  closed: [expected: boolean]
}> {
  readonly requests: HostRequest[] = []
  readonly sent: HostMessage[] = []
  left = false
  readonly welcome = { pid: 4242 }
  answer: (request: HostRequest) => Promise<unknown> = (request) =>
    Promise.resolve(request.t === 'attach' || request.t === 'snapshot' ? { data: 'screen', cols: 80, rows: 24 } : true)

  request(frame: HostRequest): Promise<unknown> {
    this.requests.push(frame)
    return this.answer(frame)
  }

  send(frame: HostMessage): void {
    this.sent.push(frame)
  }

  leave(): void {
    this.left = true
  }

  stopped = false

  stopHost(): Promise<void> {
    this.stopped = true
    this.emit('closed', true)
    return Promise.resolve()
  }

  get link(): HostLink {
    return this as unknown as HostLink
  }
}

const command = { file: 'sh', args: [] }

interface HostWith {
  host: TerminalHost
  exits: [string, TerminalExit][]
  connects: () => number
}

/** A terminal host whose connections come from `links` in turn; `reopened` answer a dropped connection. */
function hostWith(
  links: FakeLink[],
  reopened: (FakeLink | undefined)[] = [],
  hostRuns: () => boolean = () => false,
): HostWith {
  let connects = 0
  const host = new TerminalHost({
    connect: () => {
      const link = links[connects++]
      return link ? Promise.resolve(link.link) : Promise.reject(new Error('no host'))
    },
    reopen: () => Promise.resolve(reopened.shift()?.link),
    isRunning: hostRuns,
    reconnectDelayMs: 1,
  })
  const exits: [string, TerminalExit][] = []
  host.on('exit', (tabId, exit) => exits.push([tabId, exit]))
  return { host, exits, connects: () => connects }
}

describe('TerminalHost', () => {
  it('starts a terminal in the host with its environment and meta, and shows it in a window', async () => {
    const link = new FakeLink()
    const { host } = hostWith([link])
    host.start('s1', { command, cwd: '/w', env: { A: '1', B: undefined }, meta: { shell: 'sh' } })
    const contents = new FakeContents()
    const view = await host.attach('s1', contents.contents)
    expect(link.requests[0]).toEqual({
      t: 'start',
      tabId: 's1',
      command,
      cwd: '/w',
      env: { A: '1' },
      meta: { shell: 'sh' },
    })
    expect(view.snapshot).toEqual({ data: 'screen', cols: 80, rows: 24 })
    link.emit('output', view.viewId, 'hello')
    expect(contents.output.get(view.viewId)).toBe('hello')
  })

  it('types and resizes only from a window that shows the terminal, and the size from its newest view only', async () => {
    const link = new FakeLink()
    const { host } = hostWith([link])
    const inputs: string[] = []
    host.on('input', (tabId, data) => inputs.push(`${tabId}:${data}`))
    host.start('s1', { command, cwd: '/w', env: {} })
    const leaving = new FakeContents()
    const arriving = new FakeContents()
    const old = await host.attach('s1', leaving.contents)
    const newest = await host.attach('s1', arriving.contents)
    host.write(newest.viewId, leaving.id, 'not mine')
    host.write(newest.viewId, arriving.id, 'x')
    host.resize(old.viewId, leaving.id, 40, 10)
    host.resize(newest.viewId, arriving.id, 50, 20)
    await until(() => link.sent.length === 2)
    expect(link.sent).toEqual([
      { t: 'write', tabId: 's1', data: 'x' },
      { t: 'resize', tabId: 's1', cols: 50, rows: 20 },
    ])
    expect(inputs).toEqual(['s1:x'])
  })

  it('passes on each exit once and keeps an ended terminal to show until it is closed', async () => {
    const link = new FakeLink()
    const { host, exits } = hostWith([link])
    host.start('s1', { command, cwd: '/w', env: {} })
    await until(() => link.requests.length === 1)
    link.emit('exit', 's1', { exitCode: 3 })
    link.emit('exit', 's1', { exitCode: 3 })
    expect(exits).toEqual([['s1', { exitCode: 3 }]])
    await expect(host.snapshot('s1')).resolves.toMatchObject({ data: 'screen' })
    await expect(host.isBusy('s1')).resolves.toBe(false)
    host.close('s1')
    await until(() => link.sent.length === 1)
    expect(link.sent).toEqual([{ t: 'close', tabId: 's1' }])
    await expect(host.snapshot('s1')).rejects.toThrow()
  })

  it('ends a tab the host could not start', async () => {
    const link = new FakeLink()
    link.answer = () => Promise.reject(new Error('spawn failed'))
    const { host, exits } = hostWith([link])
    host.start('s1', { command, cwd: '/w', env: {} })
    await until(() => exits.length === 1)
    expect(exits).toEqual([['s1', { exitCode: -1 }]])
  })

  it('tells every host it reaches about the seshes, and passes on its memory readings and commands', async () => {
    const first = new FakeLink()
    const second = new FakeLink()
    const { host } = hostWith([first, second])
    const frame: SeshesFrame = {
      t: 'seshes',
      seshes: [],
      quiet: false,
      claudeHome: '/c',
      launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      updateWaiting: false,
    }
    host.describe(frame)
    await until(() => first.sent.length === 1)
    const usage: Record<string, number>[] = []
    const commands: string[] = []
    host.on('usage', (bytes) => usage.push(bytes))
    host.on('command', (name, seshId) => commands.push(`${name}:${seshId ?? ''}`))
    first.emit('usage', { s1: 5 })
    first.emit('command', 'show', 's1')
    expect(usage).toEqual([{ s1: 5 }])
    expect(commands).toEqual(['show:s1'])
    first.emit('closed', false)
    host.start('s2', { command, cwd: '/w', env: {} })
    await until(() => second.requests.length === 1)
    expect(second.sent[0]).toEqual(frame)
  })

  it('starts no host to describe the seshes once it has let go of the host', async () => {
    const link = new FakeLink()
    const { host, connects } = hostWith([link])
    host.leave()
    host.describe({
      t: 'seshes',
      seshes: [],
      quiet: false,
      claudeHome: '/c',
      launch: { file: 'sesh', args: [], cwd: '/', env: {} },
      updateWaiting: false,
    })
    await new Promise((resolve) => setTimeout(resolve, 10))
    expect(connects()).toBe(0)
  })

  it('ends every tab as stopped when the host is restarted, and starts a new host next time', async () => {
    const first = new FakeLink()
    const second = new FakeLink()
    const { host, exits } = hostWith([first, second])
    host.start('s1', { command, cwd: '/w', env: {} })
    await until(() => first.requests.length === 1)
    await host.restartHost()
    expect(first.stopped).toBe(true)
    expect(exits).toEqual([['s1', { exitCode: -1, hostLost: true, stopped: true }]])
    host.start('s1', { command, cwd: '/w', env: {} })
    await until(() => second.requests.length === 1)
  })

  it('passes on a terminal stopped from the tray', async () => {
    const link = new FakeLink()
    const { host, exits } = hostWith([link])
    host.start('s1', { command, cwd: '/w', env: {} })
    await until(() => link.requests.length === 1)
    link.emit('exit', 's1', { exitCode: 1, stopped: true })
    expect(exits).toEqual([['s1', { exitCode: 1, stopped: true }]])
  })

  it('sends a large paste in pieces the host accepts', async () => {
    const link = new FakeLink()
    const { host } = hostWith([link])
    host.start('s1', { command, cwd: '/w', env: {} })
    const contents = new FakeContents()
    const view = await host.attach('s1', contents.contents)
    host.write(view.viewId, contents.id, 'p'.repeat(MAX_WRITE_LENGTH * 2 + 1))
    await until(() => link.sent.length === 3)
    expect(link.sent.map((frame) => (frame.t === 'write' ? frame.data.length : 0))).toEqual([
      MAX_WRITE_LENGTH,
      MAX_WRITE_LENGTH,
      1,
    ])
  })

  it('reaches a host that still runs again when the connection drops, and shows every view afresh', async () => {
    const first = new FakeLink()
    const again = new FakeLink()
    again.answer = (request) =>
      Promise.resolve(request.t === 'list' ? [{ tabId: 's1', meta: {} }] : { data: 'screen now', cols: 80, rows: 24 })
    const { host, exits, connects } = hostWith([first], [undefined, again], () => true)
    host.start('s1', { command, cwd: '/w', env: {} })
    host.start('s2', { command, cwd: '/w', env: {} })
    const contents = new FakeContents()
    const view = await host.attach('s1', contents.contents)
    first.emit('closed', false)
    await until(() => contents.output.get(view.viewId) === '\x1bcscreen now')
    expect(exits).toEqual([['s2', { exitCode: -1 }]])
    expect(connects()).toBe(1)
    again.emit('output', view.viewId, ' and more')
    expect(contents.output.get(view.viewId)).toBe('\x1bcscreen now and more')
  })

  it('ends every running tab when the host is lost, and reaches a new host next time', async () => {
    const first = new FakeLink()
    const second = new FakeLink()
    const { host, exits, connects } = hostWith([first, second])
    host.start('s1', { command, cwd: '/w', env: {} })
    host.start('s1/t1', { command, cwd: '/w', env: {} })
    await until(() => first.requests.length === 2)
    first.emit('exit', 's1/t1', { exitCode: 0 })
    first.emit('closed', false)
    expect(exits).toEqual([
      ['s1/t1', { exitCode: 0 }],
      ['s1', { exitCode: -1, hostLost: true }],
    ])
    host.start('s2', { command, cwd: '/w', env: {} })
    await until(() => second.requests.length === 1)
    expect(connects()).toBe(2)
    expect(second.requests).toEqual([expect.objectContaining({ t: 'start', tabId: 's2' })])
  })

  it('learns the running terminals from the host and lets go of it on leaving, ending nothing', async () => {
    const link = new FakeLink()
    link.answer = () =>
      Promise.resolve([
        { tabId: 's1', meta: {} },
        { tabId: 's2', meta: {}, exit: { exitCode: 0 } },
      ])
    const { host, exits } = hostWith([link])
    expect(await host.running()).toHaveLength(2)
    link.answer = () => Promise.resolve(true)
    await expect(host.isBusy('s1')).resolves.toBe(true)
    await expect(host.isBusy('s2')).resolves.toBe(false)
    host.leave()
    await until(() => link.left)
    link.emit('closed', true)
    expect(exits).toEqual([])
  })

  it('refuses a list or screen it does not understand', async () => {
    const link = new FakeLink()
    link.answer = () => Promise.resolve({ not: 'a list' })
    const { host } = hostWith([link])
    await expect(host.running()).rejects.toThrow()
    host.start('s1', { command, cwd: '/w', env: {} })
    link.answer = () => Promise.resolve({ data: 1 })
    await expect(host.snapshot('s1')).rejects.toThrow()
  })
})
