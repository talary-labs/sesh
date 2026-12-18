import { connect, type Socket } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { newPipePath } from '../../agent-open/open-server'
import { until } from '../../test/until'
import { FrameReader, frame } from './protocol'
import { TabsServer } from './tabs-server'

const servers: TabsServer[] = []
const sockets: Socket[] = []
afterEach(() => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const server of servers.splice(0)) server.stop()
})

async function serve(openTimeoutMs?: number, warn?: (message: string) => void): Promise<TabsServer> {
  const server = new TabsServer(newPipePath(), openTimeoutMs, warn, 1)
  servers.push(server)
  await server.listen()
  return server
}

/** Connects as the extension through its host would, keeping every message sesh sends. */
function extension(server: TabsServer, browser?: 'edge' | 'chrome'): { socket: Socket; received: unknown[] } {
  const received: unknown[] = []
  const reader = new FrameReader()
  const socket = connect(server.pipe)
  sockets.push(socket)
  socket.on('data', (chunk: Buffer) => received.push(...reader.push(chunk)))
  if (browser) {
    socket.write(frame({ type: 'hello', version: 1, browser, instance: `${browser}1234` }))
    socket.write(frame({ type: 'tabs', windows: [] }))
  }
  return { socket, received }
}

const miro = {
  id: 1,
  focused: true,
  tabs: [{ id: 11, title: 'Miro', url: 'https://miro.com/', active: true, groupId: 5 }],
  groups: [{ id: 5, title: 'support', color: 'blue', collapsed: false }],
}

describe('TabsServer', () => {
  it('asks a new connection for its tabs, and lists its windows once it said which browser it is', async () => {
    const server = await serve()
    let changes = 0
    server.on('changed', () => changes++)
    const { socket, received } = extension(server)
    await until(() => received.length > 0)
    expect(received).toEqual([{ type: 'sync' }])
    socket.write(frame({ type: 'hello', version: 1, browser: 'edge', instance: 'edge1234' }))
    // Not ready until it has reported its windows.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(server.connectedBrowsers()).toEqual([])
    socket.write(frame({ type: 'tabs', windows: [miro] }))
    await until(() => server.windows().length === 1)
    expect(server.windows()).toEqual([{ ...miro, key: 'edge1234:1', browser: 'edge' }])
    expect(server.connectedBrowsers()).toEqual(['edge'])
    expect(changes).toBe(1)

    socket.destroy()
    await until(() => server.connectedBrowsers().length === 0)
    expect(server.windows()).toEqual([])
    expect(changes).toBe(2)
  })

  it('sends a show, close or group request only to the connection holding that tab or group', async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    const chrome = extension(server, 'chrome')
    edge.socket.write(frame({ type: 'tabs', windows: [miro] }))
    await until(() => server.connectedBrowsers().length === 2 && server.windows().length === 1)
    server.closeTab('edge1234:1', 11)
    server.showTab('edge1234:1', 11)
    server.closeTab('edge1234:1', 99)
    server.closeTab('chrome1234:1', 11)
    server.updateGroup('edge1234:5', 'billing', 'red')
    server.updateGroup('edge1234:6', 'billing', 'red')
    server.collapseGroup('edge1234:5', true)
    server.collapseGroup('edge1234:6', true)
    await until(() => edge.received.length === 6)
    expect(edge.received.slice(2)).toEqual([
      { type: 'close-tab', tabId: 11 },
      { type: 'show-tab', tabId: 11 },
      { type: 'update-group', groupId: 5, title: 'billing', color: 'red' },
      { type: 'collapse-group', groupId: 5, collapsed: true },
    ])
    expect(chrome.received).toEqual([{ type: 'sync' }, { type: 'seshes', seshes: [] }])
  })

  it("opens a page in a sesh's group or in a new window, and resolves to where the extension put it", async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    edge.socket.write(frame({ type: 'tabs', windows: [miro] }))
    await until(() => server.windows().length === 1)
    const inGroup = server.open('https://notion.so/', { groupKey: 'edge1234:5' })
    const inWindow = server.open('https://jira.com/', { browser: 'edge', group: { title: 'support', color: 'blue' } })
    await until(() => edge.received.length === 4)
    expect(edge.received.slice(2)).toEqual([
      { type: 'open', requestId: 1, url: 'https://notion.so/', groupId: 5 },
      { type: 'open', requestId: 2, url: 'https://jira.com/', group: { title: 'support', color: 'blue' } },
    ])
    edge.socket.write(frame({ type: 'opened', requestId: 1, windowId: 1, tabId: 12, groupId: 5 }))
    edge.socket.write(frame({ type: 'open-failed', requestId: 2 }))
    expect(await inGroup).toEqual({ windowKey: 'edge1234:1', tabId: 12, groupKey: 'edge1234:5' })
    expect(await inWindow).toEqual({ failed: 'the extension answered open-failed' })
    const noChrome = server.open('https://x.com/', { browser: 'chrome', group: { title: 's', color: 'red' } })
    expect(await noChrome).toEqual({ failed: 'the extension is not connected' })
    expect(await server.open('https://x.com/', { groupKey: 'edge1234:9' })).toEqual({
      failed: 'no connected extension reports that group',
    })
  })

  it('knows whether the extension connected in a browser opens pages in the background, from the version it says', async () => {
    const server = await serve()
    expect(server.opensInBackground('edge')).toBe(false)
    const edge = extension(server, 'edge')
    edge.socket.write(frame({ type: 'tabs', windows: [miro] }))
    await until(() => server.windows().length === 1)
    expect(server.opensInBackground('edge')).toBe(false)
    edge.socket.write(frame({ type: 'hello', version: 2, browser: 'edge', instance: 'edge1234' }))
    await until(() => server.opensInBackground('edge'))
    expect(server.opensInBackground('chrome')).toBe(false)
  })

  it('asks for a page in the background when told to', async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    edge.socket.write(frame({ type: 'tabs', windows: [miro] }))
    await until(() => server.windows().length === 1)
    void server.open('https://notion.so/', { groupKey: 'edge1234:5' }, true)
    void server.open('https://jira.com/', { browser: 'edge', group: { title: 'support', color: 'blue' } }, true)
    await until(() => edge.received.length === 4)
    expect(edge.received.slice(2)).toMatchObject([
      { type: 'open', url: 'https://notion.so/', groupId: 5, background: true },
      { type: 'open', url: 'https://jira.com/', background: true },
    ])
  })

  it('gives up on an open the extension does not answer, telling it to take the page back, or when it goes away', async () => {
    const server = await serve(100)
    const edge = extension(server, 'edge')
    await until(() => server.connectedBrowsers().length === 1)
    const look = { title: 's', color: 'red' } as const
    expect(await server.open('https://a.com/', { browser: 'edge', group: look })).toEqual({
      failed: 'the extension did not answer within 0.1 s',
    })
    await until(() => edge.received.length === 4)
    expect(edge.received.at(-1)).toEqual({ type: 'cancel-open', requestId: 1 })
    // Its late answer finds nothing waiting.
    edge.socket.write(frame({ type: 'opened', requestId: 1, windowId: 3, tabId: 30, groupId: 7 }))
    const pending = server.open('https://b.com/', { browser: 'edge', group: look })
    edge.socket.destroy()
    expect(await pending).toEqual({ failed: 'the extension disconnected before it answered' })
  })

  it('warns of what it leaves out of a report once until that changes, of a message it cannot read, and of a disconnect, but not as sesh stops', async () => {
    const warnings: string[] = []
    const server = await serve(undefined, (message) => warnings.push(message))
    const edge = extension(server, 'edge')
    const odd = { ...miro, tabs: [...miro.tabs, { ...miro.tabs[0], id: -1 }] }
    edge.socket.write(frame({ type: 'tabs', windows: [odd] }))
    edge.socket.write(frame({ type: 'tabs', windows: [odd] }))
    edge.socket.write(frame({ type: 'opened', requestId: 'x' }))
    edge.socket.write(frame({ type: 'odd\u0007\nline', requestId: 1 }))
    await until(() => warnings.length === 3)
    expect(server.windows()[0]?.tabs.map(({ id }) => id)).toEqual([11])
    edge.socket.destroy()
    await until(() => warnings.length === 4)
    const chrome = extension(server, 'chrome')
    await until(() => server.connectedBrowsers().length === 1)
    server.stop()
    await new Promise<void>((resolve) => chrome.socket.once('close', () => resolve()))
    expect(warnings).toEqual([
      'Left out 1 windows, tabs or groups the extension in Microsoft Edge reported that could not be read.',
      'Ignored a message from the extension in Microsoft Edge that could not be read (opened).',
      'Ignored a message from the extension in Microsoft Edge that could not be read (odd??line).',
      'The extension in Microsoft Edge disconnected.',
    ])
  })

  it("starts each run's request ids somewhere new, so the extension never takes them for an earlier run's", async () => {
    const starts = await Promise.all(
      [0, 1].map(async () => {
        const server = new TabsServer(newPipePath())
        servers.push(server)
        await server.listen()
        const edge = extension(server, 'edge')
        await until(() => server.connectedBrowsers().length === 1)
        void server.open('https://a.com/', { browser: 'edge', group: { title: 's', color: 'red' } })
        await until(() => edge.received.length === 3)
        return (edge.received[2] as { requestId: number }).requestId
      }),
    )
    expect(starts.every((id) => Number.isSafeInteger(id) && id > 0)).toBe(true)
    expect(starts[0]).not.toBe(starts[1])
  })

  it('lists the open seshes to each connection as it says hello, and again when they change', async () => {
    const server = await serve()
    const seshes = [{ id: 'a', name: 'support', color: 'blue' }] as const
    server.setSeshes([...seshes])
    const edge = extension(server, 'edge')
    await until(() => edge.received.length === 2)
    expect(edge.received[1]).toEqual({ type: 'seshes', seshes })
    server.setSeshes([...seshes])
    server.setSeshes([])
    await until(() => edge.received.length === 3)
    expect(edge.received[2]).toEqual({ type: 'seshes', seshes: [] })
  })

  it("puts a tab in a group of its own window, or a new one there, and resolves to the group's key", async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    const other = {
      ...miro,
      id: 2,
      tabs: [{ ...miro.tabs[0], id: 21, groupId: 6 }],
      groups: [{ ...miro.groups[0], id: 6 }],
    }
    edge.socket.write(frame({ type: 'tabs', windows: [miro, other] }))
    await until(() => server.windows().length === 2)
    const intoGroup = server.groupTab('edge1234:1', 11, { groupKey: 'edge1234:5' })
    const intoNew = server.groupTab('edge1234:1', 11, { group: { title: 'billing', color: 'red' } })
    await until(() => edge.received.length === 4)
    expect(edge.received.slice(2)).toEqual([
      { type: 'group-tab', requestId: 1, tabId: 11, groupId: 5 },
      { type: 'group-tab', requestId: 2, tabId: 11, group: { title: 'billing', color: 'red' } },
    ])
    edge.socket.write(frame({ type: 'grouped', requestId: 1, groupId: 5 }))
    edge.socket.write(frame({ type: 'group-failed', requestId: 2 }))
    expect(await intoGroup).toBe('edge1234:5')
    expect(await intoNew).toBeUndefined()
    // A group of another window, a tab it did not report, or a window it did not report is refused unsent.
    expect(await server.groupTab('edge1234:1', 11, { groupKey: 'edge1234:6' })).toBeUndefined()
    expect(await server.groupTab('edge1234:1', 99, { groupKey: 'edge1234:5' })).toBeUndefined()
    expect(await server.groupTab('edge1234:7', 11, { groupKey: 'edge1234:5' })).toBeUndefined()
    expect(edge.received).toHaveLength(4)
  })

  it('brings a group back in the newest connection of its browser, and resolves to where', async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    await until(() => server.connectedBrowsers().length === 1)
    const group = { title: 'support', color: 'blue' } as const
    const restoring = server.restoreGroup('edge', { group, urls: ['https://a.com/', 'https://b.com/'], closedAfter: 5 })
    const failing = server.restoreGroup('edge', { group, urls: ['https://c.com/'] })
    await until(() => edge.received.length === 4)
    expect(edge.received.slice(2)).toEqual([
      { type: 'restore-group', requestId: 1, group, urls: ['https://a.com/', 'https://b.com/'], closedAfter: 5 },
      { type: 'restore-group', requestId: 2, group, urls: ['https://c.com/'] },
    ])
    edge.socket.write(frame({ type: 'restored', requestId: 1, windowId: 3, groupId: 4 }))
    edge.socket.write(frame({ type: 'restore-failed', requestId: 2 }))
    const restored = await restoring
    expect(restored).toEqual({ windowKey: 'edge1234:3', groupKey: 'edge1234:4', requestId: 1 })
    expect(await failing).toBeUndefined()
    expect(await server.restoreGroup('chrome', { group, urls: ['https://a.com/'] })).toBeUndefined()
    // Taking it back closes what it made.
    if (restored) server.takeBack(restored)
    await until(() => edge.received.length === 5)
    expect(edge.received[4]).toEqual({ type: 'cancel-open', requestId: 1 })
  })

  it('gives up on a restore the extension does not answer, telling it to close what it makes', async () => {
    const server = await serve(25)
    const edge = extension(server, 'edge')
    await until(() => server.connectedBrowsers().length === 1)
    const group = { title: 'support', color: 'blue' } as const
    expect(await server.restoreGroup('edge', { group, urls: ['https://a.com/'] })).toBeUndefined()
    await until(() => edge.received.length === 4)
    expect(edge.received[3]).toEqual({ type: 'cancel-open', requestId: 1 })
  })

  it('passes on a move only for a web page the connection reported', async () => {
    const server = await serve()
    const edge = extension(server, 'edge')
    const settings = { id: 12, title: 'Settings', url: 'edge://settings/', active: false, groupId: -1 }
    edge.socket.write(frame({ type: 'tabs', windows: [{ ...miro, tabs: [...miro.tabs, settings] }] }))
    await until(() => server.windows().length === 1)
    const moves: unknown[] = []
    server.on('move', (...args) => moves.push(args))
    edge.socket.write(frame({ type: 'move-tab', tabId: 12, seshId: 'a' }))
    edge.socket.write(frame({ type: 'move-tab', tabId: 99, seshId: 'a' }))
    edge.socket.write(frame({ type: 'move-tab', tabId: 11, seshId: 'a' }))
    await until(() => moves.length === 1)
    expect(moves).toEqual([['edge1234:1', 11, 'a']])
  })

  it('drops a connection that sends a frame too long to be real', async () => {
    const server = await serve()
    const { socket } = extension(server, 'edge')
    await until(() => server.connectedBrowsers().length === 1)
    socket.write(Buffer.from([255, 255, 255, 255]))
    await until(() => server.connectedBrowsers().length === 0)
  })
})
