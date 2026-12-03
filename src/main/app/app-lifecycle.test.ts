import { beforeEach, describe, expect, it, vi } from 'vitest'

/** Electron's app, power monitor and windows, as far as the lifecycle uses them. */
const electron = vi.hoisted(() => {
  // vi.hoisted runs before the imports of this file, so it requires what it needs itself.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { EventEmitter: Emitter } = require('node:events') as typeof import('node:events')
  class FakeBrowserWindow extends Emitter {
    static all: FakeBrowserWindow[] = []
    readonly webContents = { send: vi.fn(), isDestroyed: () => false }
    static getAllWindows(): FakeBrowserWindow[] {
      return FakeBrowserWindow.all.filter((window) => !window.closed)
    }
    closed = false
    constructor() {
      super()
      FakeBrowserWindow.all.push(this)
    }
    /** Closes unless a 'close' listener prevents it. */
    close(): void {
      if (this.closed) return
      const event = { prevented: false, preventDefault: () => (event.prevented = true) }
      this.emit('close', event)
      if (event.prevented) return
      this.closed = true
      this.emit('closed')
    }
  }
  const app = Object.assign(new Emitter(), { quit: vi.fn() })
  return { app, powerMonitor: new Emitter(), BrowserWindow: FakeBrowserWindow }
})
vi.mock('electron', () => electron)

const { AppLifecycle } = await import('./app-lifecycle')

type FakeBrowserWindow = InstanceType<typeof electron.BrowserWindow>

describe('AppLifecycle', () => {
  let main: FakeBrowserWindow
  let floatingWindow: FakeBrowserWindow
  let quittingEvents: number

  beforeEach(() => {
    electron.BrowserWindow.all = []
    electron.app.removeAllListeners()
    electron.app.quit.mockClear()
    quittingEvents = 0
    const lifecycle = new AppLifecycle()
    lifecycle.on('quitting', () => quittingEvents++)
    main = new electron.BrowserWindow()
    floatingWindow = new electron.BrowserWindow()
    lifecycle.guard(main as never)
  })

  it('closes the main window without asking, as the seshes keep running', () => {
    main.close()
    expect(main.closed).toBe(true)
    expect(main.webContents.send).not.toHaveBeenCalled()
  })

  it('quits once the main window has closed, closing floating windows first and only once', () => {
    main.close()
    expect(floatingWindow.closed).toBe(true)
    expect(quittingEvents).toBe(1)
    expect(electron.app.quit).toHaveBeenCalledTimes(1)
  })

  it('tells it is quitting before any window closes when quitting comes from outside', () => {
    let floatingOpenAtQuitting = false
    const lifecycle = new AppLifecycle()
    lifecycle.on('quitting', () => (floatingOpenAtQuitting = !floatingWindow.closed))
    electron.app.emit('before-quit')
    expect(floatingOpenAtQuitting).toBe(true)
    expect(lifecycle.isQuitting).toBe(true)
  })
})
