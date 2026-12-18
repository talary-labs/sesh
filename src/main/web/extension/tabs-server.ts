import { randomInt } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { rmSync } from 'node:fs'
import { createServer, type Server, type Socket } from 'node:net'
import { BROWSERS } from '../../../shared/browsers'
import { isRecord } from '../../persistence/json-file'
import {
  BACKGROUND_OPEN_VERSION,
  FrameReader,
  frame,
  parseExtensionMessage,
  type ExtensionBrowser,
  type ExtensionMessage,
  type ExtensionWindow,
  type GroupColour,
  type GroupLook,
  type GroupToRestore,
  type MenuSesh,
  type SeshMessage,
} from './protocol'

/**
 * A browser window as a connected extension reports it. Its key, `<instance>:<window id>`, names it across connections:
 * the instance names one run of one browser profile, within which the browser's ids stay the same, also when the
 * extension connects again.
 */
export interface ReportedWindow extends ExtensionWindow {
  key: string
  browser: ExtensionBrowser
}

/** A page the extension opened: its window's key, its tab, and the group it went into. */
export interface OpenedTab {
  windowKey: string
  tabId: number
  groupKey: string
}

/** Why the extension did not open a page, in words for sesh's warnings. */
export interface OpenFailure {
  failed: string
}

/** Where to open a page: a group the sesh has, by key, or a new window with a new group of this look. */
export type OpenPlace = { groupKey: string } | { browser: ExtensionBrowser; group: GroupLook }

/** A group the extension brought back: its new window's key and its own key, and the request that did it. */
export interface RestoredGroup {
  windowKey: string
  groupKey: string
  requestId: number
}

/** Where to put a tab: a group in its window, by key, or a new group of this look in its window. */
export type GroupPlace = { groupKey: string } | { group: GroupLook }

/** The extension's view changed, or the user asked to move a tab to a sesh. */
export interface BrowserTabsEvents {
  changed: []
  move: [windowKey: string, tabId: number, seshId: string]
}

/** The extension's view of the browsers, as `WebWindows` reads and uses it. */
export interface BrowserTabs {
  /** The browsers the extension is connected in, and has reported, now. */
  connectedBrowsers(): ExtensionBrowser[]
  /** Whether every extension connected in `browser` opens a page in the background when asked. */
  opensInBackground(browser: ExtensionBrowser): boolean
  /** Every window the connected extensions report. */
  windows(): ReportedWindow[]
  /** The extension instances whose last report left out something it could not read. */
  incomplete(): Set<string>
  showTab(windowKey: string, tabId: number): void
  closeTab(windowKey: string, tabId: number): void
  /**
   * Opens a page through the extension; resolves to why not when it could not. An open given up on is taken back: the
   * extension closes what it opens late. With `background` the page is not selected and its window not brought forward.
   */
  open(url: string, place: OpenPlace, background?: boolean): Promise<OpenedTab | OpenFailure>
  updateGroup(groupKey: string, title: string, color: GroupColour): void
  collapseGroup(groupKey: string, collapsed: boolean): void
  /** Puts a tab in a group of its window; resolves to the group's key, or undefined when it could not. */
  groupTab(windowKey: string, tabId: number, place: GroupPlace): Promise<string | undefined>
  /** The open seshes, for the extension's Move to sesh menu. */
  setSeshes(seshes: MenuSesh[]): void
  /**
   * Brings a sesh's group back in a new window of `browser`, its tabs in order; resolves to where, or to undefined
   * when it could not. One given up on is closed by the extension.
   */
  restoreGroup(browser: ExtensionBrowser, request: GroupToRestore): Promise<RestoredGroup | undefined>
  /** Has the extension close the window a restore made. */
  takeBack(restored: RestoredGroup): void
  on(event: 'changed', listener: () => void): unknown
  on(event: 'move', listener: (...args: BrowserTabsEvents['move']) => void): unknown
}

/** A window's or group's key: the extension instance that reported it and the browser's id for it. */
export function keyOf(instance: string, id: number): string {
  return `${instance}:${id}`
}

/** The extension instance in a window's or group's key, and the browser's id for it. */
export function splitKey(key: string): { instance: string; id: number } {
  const at = key.lastIndexOf(':')
  return { instance: key.slice(0, at), id: Number(key.slice(at + 1)) }
}

/** How long the extension may take to answer, such as opening a page, before sesh gives up on it. */
const OPEN_TIMEOUT_MS = 15_000
/** Bringing a group back opens many tabs, so it may take longer than an open. */
const RESTORE_TIMEOUT_FACTOR = 4

/** An answer to a request sesh made. */
type Answer = Extract<ExtensionMessage, { requestId: number }>

/** One extension connection: a browser profile with sesh's extension, through the native host. */
interface Connection {
  socket: Socket
  browser?: ExtensionBrowser
  instance?: string
  /** The version of the messages it speaks, as it said. */
  version?: number
  /** Its windows as last reported; undefined until its first report. */
  windows?: ExtensionWindow[]
  /** How many windows, tabs and groups its last report held that could not be read. */
  skipped?: number
  /** The kinds of message from it that could not be read, each warned of once. */
  unread?: Set<string>
  /** The requests waiting for its answer, by request id; called with undefined when given up on, 'closed' on close. */
  waiting: Map<number, (answer: Answer | 'closed' | undefined) => void>
}

type ReadyConnection = Connection & { browser: ExtensionBrowser; instance: string; windows: ExtensionWindow[] }

/**
 * The pipe sesh's browser extension reaches sesh on, through its native host: one connection per browser profile.
 * Emits 'changed' whenever a connection's windows or tabs change, or a connection comes or goes.
 */
export class TabsServer extends EventEmitter<BrowserTabsEvents> implements BrowserTabs {
  private readonly server: Server
  private readonly connections = new Set<Connection>()
  private seshes: MenuSesh[] = []

  private stopping = false

  constructor(
    readonly pipe: string,
    private readonly openTimeoutMs = OPEN_TIMEOUT_MS,
    /** Says what went wrong with a connection, for sesh's warnings. */
    private readonly warn: (message: string) => void = () => undefined,
    /**
     * Where this run's request ids start: random, as the extension keeps the ids it saw across sesh restarts and must
     * not take a new run's cancel for an old run's page.
     */
    private nextRequestId = randomInt(1, 2 ** 47),
  ) {
    super()
    this.server = createServer((socket) => this.accept(socket))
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

  connectedBrowsers(): ExtensionBrowser[] {
    return [...new Set(this.ready().map(({ browser }) => browser))]
  }

  opensInBackground(browser: ExtensionBrowser): boolean {
    const connections = this.ready().filter((connection) => connection.browser === browser)
    return connections.length > 0 && connections.every(({ version }) => (version ?? 0) >= BACKGROUND_OPEN_VERSION)
  }

  incomplete(): Set<string> {
    return new Set(this.ready().flatMap(({ instance, skipped }) => (skipped ? [instance] : [])))
  }

  windows(): ReportedWindow[] {
    return this.ready().flatMap(({ browser, instance, windows }) =>
      windows.map((window) => ({ ...window, key: keyOf(instance, window.id), browser })),
    )
  }

  showTab(windowKey: string, tabId: number): void {
    const found = this.holding(windowKey)
    if (found?.window.tabs.some(({ id }) => id === tabId)) send(found.connection, { type: 'show-tab', tabId })
  }

  closeTab(windowKey: string, tabId: number): void {
    const found = this.holding(windowKey)
    if (found?.window.tabs.some(({ id }) => id === tabId)) send(found.connection, { type: 'close-tab', tabId })
  }

  async open(url: string, place: OpenPlace, background = false): Promise<OpenedTab | OpenFailure> {
    const target = 'groupKey' in place ? this.holdingGroup(place.groupKey) : this.newest(place.browser)
    if (!target?.instance) {
      return {
        failed: 'groupKey' in place ? 'no connected extension reports that group' : 'the extension is not connected',
      }
    }
    const { instance } = target
    const quietly = background ? { background: true as const } : {}
    const answer = await this.ask(
      target,
      (requestId) =>
        'groupKey' in place
          ? { type: 'open', requestId, url, groupId: splitKey(place.groupKey).id, ...quietly }
          : { type: 'open', requestId, url, group: place.group, ...quietly },
      // The page may still open; the extension then closes it, as sesh opens it another way instead.
      (requestId) => ({ type: 'cancel-open', requestId }),
    )
    if (answer === 'closed') return { failed: 'the extension disconnected before it answered' }
    if (answer === undefined) return { failed: `the extension did not answer within ${this.openTimeoutMs / 1000} s` }
    if (answer.type !== 'opened') return { failed: `the extension answered ${answer.type}` }
    return {
      windowKey: keyOf(instance, answer.windowId),
      tabId: answer.tabId,
      groupKey: keyOf(instance, answer.groupId),
    }
  }

  async groupTab(windowKey: string, tabId: number, place: GroupPlace): Promise<string | undefined> {
    const found = this.holding(windowKey)
    if (!found?.window.tabs.some(({ id }) => id === tabId)) return undefined
    const { instance } = splitKey(windowKey)
    let request: (requestId: number) => SeshMessage
    if ('groupKey' in place) {
      // Only a group of the tab's own window, so the tab never moves to another window.
      const group = found.window.groups.find(({ id }) => keyOf(instance, id) === place.groupKey)
      if (!group) return undefined
      request = (requestId) => ({ type: 'group-tab', requestId, tabId, groupId: group.id })
    } else request = (requestId) => ({ type: 'group-tab', requestId, tabId, group: place.group })
    const answer = await this.ask(found.connection, request)
    return typeof answer === 'object' && answer.type === 'grouped' ? keyOf(instance, answer.groupId) : undefined
  }

  collapseGroup(key: string, collapsed: boolean): void {
    const connection = this.holdingGroup(key)
    if (connection) send(connection, { type: 'collapse-group', groupId: splitKey(key).id, collapsed })
  }

  async restoreGroup(browser: ExtensionBrowser, request: GroupToRestore): Promise<RestoredGroup | undefined> {
    const target = this.newest(browser)
    if (!target?.instance || request.urls.length === 0) return undefined
    const { instance } = target
    const answer = await this.ask(
      target,
      (requestId) => ({ type: 'restore-group', requestId, ...request }),
      (requestId) => ({ type: 'cancel-open', requestId }),
      this.openTimeoutMs * RESTORE_TIMEOUT_FACTOR,
    )
    if (typeof answer !== 'object' || answer.type !== 'restored') return undefined
    return {
      windowKey: keyOf(instance, answer.windowId),
      groupKey: keyOf(instance, answer.groupId),
      requestId: answer.requestId,
    }
  }

  takeBack(restored: RestoredGroup): void {
    const { instance } = splitKey(restored.windowKey)
    const connection = this.ready().find((candidate) => candidate.instance === instance)
    if (connection) send(connection, { type: 'cancel-open', requestId: restored.requestId })
  }

  setSeshes(seshes: MenuSesh[]): void {
    if (JSON.stringify(seshes) === JSON.stringify(this.seshes)) return
    this.seshes = seshes
    for (const connection of this.connections) {
      if (connection.instance !== undefined) send(connection, { type: 'seshes', seshes })
    }
  }

  updateGroup(key: string, title: string, color: GroupColour): void {
    const connection = this.holdingGroup(key)
    if (connection) send(connection, { type: 'update-group', groupId: splitKey(key).id, title, color })
  }

  stop(): void {
    this.stopping = true
    for (const { socket } of this.connections) socket.destroy()
    this.server.close()
  }

  private accept(socket: Socket): void {
    const connection: Connection = { socket, waiting: new Map() }
    this.connections.add(connection)
    const reader = new FrameReader()
    socket.on('data', (chunk: Buffer) => {
      let messages: unknown[]
      try {
        messages = reader.push(chunk)
      } catch (error) {
        this.warn(`Dropped the extension's connection in ${nameOf(connection)}: ${String(error)}.`)
        socket.destroy()
        return
      }
      for (const message of messages) this.receive(connection, message)
    })
    socket.on('error', (error) => {
      this.warn(`The extension's connection in ${nameOf(connection)} failed: ${String(error)}.`)
      socket.destroy()
    })
    socket.on('close', () => {
      if (isReady(connection) && !this.stopping) this.warn(`The extension in ${nameOf(connection)} disconnected.`)
      this.connections.delete(connection)
      // The extension takes back what it opens while it is not connected.
      for (const finish of [...connection.waiting.values()]) finish('closed')
      if (isReady(connection)) this.emit('changed')
    })
    send(connection, { type: 'sync' })
  }

  private receive(connection: Connection, value: unknown): void {
    const message = parseExtensionMessage(value)
    if (!message) {
      // The extension's own text goes into the warnings file, so only plain characters of it.
      const type =
        isRecord(value) && typeof value.type === 'string' ? value.type.slice(0, 40).replace(/[^\w-]/g, '?') : 'unknown'
      connection.unread ??= new Set()
      if (!connection.unread.has(type)) {
        connection.unread.add(type)
        this.warn(`Ignored a message from the extension in ${nameOf(connection)} that could not be read (${type}).`)
      }
      return
    }
    switch (message.type) {
      case 'hello':
        connection.browser = message.browser
        connection.version = message.version
        connection.instance = message.instance
        send(connection, { type: 'seshes', seshes: this.seshes })
        break
      case 'tabs':
        connection.windows = message.windows
        if (message.skipped > 0 && message.skipped !== connection.skipped) {
          this.warn(
            `Left out ${message.skipped} windows, tabs or groups the extension in ${nameOf(connection)} reported that could not be read.`,
          )
        }
        connection.skipped = message.skipped
        break
      case 'move-tab':
        this.moveAsked(connection, message.tabId, message.seshId)
        return
      default:
        connection.waiting.get(message.requestId)?.(message)
        return
    }
    if (isReady(connection)) this.emit('changed')
  }

  /**
   * Sends a request with a new request id and resolves to its answer, to 'closed' when the connection closes first, or
   * to undefined when no answer comes in time, after sending `onTimeout`'s message where given.
   */
  private ask(
    connection: Connection,
    request: (requestId: number) => SeshMessage,
    onTimeout?: (requestId: number) => SeshMessage,
    timeoutMs = this.openTimeoutMs,
  ): Promise<Answer | 'closed' | undefined> {
    const requestId = this.nextRequestId++
    return new Promise((resolve) => {
      const finish = (answer: Answer | 'closed' | undefined): void => {
        clearTimeout(timer)
        connection.waiting.delete(requestId)
        resolve(answer)
      }
      const timer = setTimeout(() => {
        if (onTimeout) send(connection, onTimeout(requestId))
        finish(undefined)
      }, timeoutMs)
      connection.waiting.set(requestId, finish)
      send(connection, request(requestId))
    })
  }

  /** Passes on a move the user asked for, only for a web page's tab this connection last reported. */
  private moveAsked(connection: Connection, tabId: number, seshId: string): void {
    if (!isReady(connection)) return
    const window = connection.windows.find(({ tabs }) =>
      tabs.some(({ id, url }) => id === tabId && /^https?:\/\//i.test(url)),
    )
    if (window) this.emit('move', keyOf(connection.instance, window.id), tabId, seshId)
  }

  /** The connections that said who they are and reported their windows, newest first. */
  private ready(): ReadyConnection[] {
    return [...this.connections].filter(isReady).reverse()
  }

  private newest(browser: ExtensionBrowser): Connection | undefined {
    return this.ready().find((connection) => connection.browser === browser)
  }

  /** The connection that reported the window, and the window as it reported it. */
  private holding(windowKey: string): { connection: Connection; window: ExtensionWindow } | undefined {
    const { instance, id } = splitKey(windowKey)
    const connection = this.ready().find((candidate) => candidate.instance === instance)
    const window = connection?.windows.find((candidate) => candidate.id === id)
    return connection && window ? { connection, window } : undefined
  }

  private holdingGroup(key: string): Connection | undefined {
    const { instance, id } = splitKey(key)
    return this.ready().find(
      (connection) =>
        connection.instance === instance && connection.windows.some(({ groups }) => groups.some((g) => g.id === id)),
    )
  }
}

/** The connection's browser, for warnings. */
function nameOf(connection: Connection): string {
  return connection.browser ? BROWSERS[connection.browser].name : 'a browser'
}

function isReady(connection: Connection): connection is ReadyConnection {
  return connection.browser !== undefined && connection.instance !== undefined && connection.windows !== undefined
}

function send(connection: Connection, message: SeshMessage): void {
  if (!connection.socket.destroyed) connection.socket.write(frame(message))
}
