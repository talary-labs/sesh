import { EventEmitter } from 'node:events'
import type { FloatingWindow } from '../windows/floating-windows'
import type { Rect } from '../windows/placement'

/** Stands in for a window's web contents: records the events sent to it. */
export class FakeContents {
  readonly sent: [channel: string, ...args: unknown[]][] = []
  destroyed = false

  send(channel: string, ...args: unknown[]): void {
    this.sent.push([channel, ...args])
  }

  isDestroyed(): boolean {
    return this.destroyed
  }
}

let nextHandle = 1000

type WindowEvents = Record<'close' | 'closed' | 'move' | 'resize' | 'maximize' | 'unmaximize', []>

/** Stands in for a window: keeps its bounds, title and state, and closes like a real one. */
export class FakeWindow extends EventEmitter<WindowEvents> implements FloatingWindow {
  readonly webContents = new FakeContents()
  minimised = false
  maximised = false
  /** How often the window was made the active one, rather than only brought to the front. */
  focused = 0
  /** Whether the window has the keyboard now. */
  hasKeyboard = false
  movedToTop = 0
  closing = false
  closed = false
  readonly handle = nextHandle++

  constructor(
    readonly seshId: string,
    public bounds: Rect,
    public title: string,
  ) {
    super()
  }

  getNativeWindowHandle(): Buffer {
    const handle = Buffer.alloc(8)
    handle.writeBigUInt64LE(BigInt(this.handle))
    return handle
  }

  getNormalBounds(): Rect {
    return this.bounds
  }

  setBounds(bounds: Rect): void {
    this.bounds = bounds
    this.emit('move')
  }

  setTitle(title: string): void {
    this.title = title
  }

  isFocused(): boolean {
    return this.hasKeyboard
  }

  isMinimized(): boolean {
    return this.minimised
  }

  isMaximized(): boolean {
    return this.maximised
  }

  isDestroyed(): boolean {
    return this.closed
  }

  maximize(): void {
    this.maximised = true
    this.emit('maximize')
  }

  restore(): void {
    this.minimised = false
  }

  showInactive(): void {
    this.minimised = false
  }

  focus(): void {
    this.focused++
  }

  moveTop(): void {
    this.movedToTop++
  }

  /** Starts closing: the 'close' event, without 'closed' yet, as a real window does while it closes. */
  beginClose(): void {
    if (this.closing) return
    this.closing = true
    this.emit('close')
  }

  /** Closes the window, as its close button or a call to close does. */
  close(): void {
    if (this.closed) return
    this.beginClose()
    this.closed = true
    this.emit('closed')
  }
}
