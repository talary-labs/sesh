import { EventEmitter } from 'node:events'
import { BrowserWindow, app, powerMonitor } from 'electron'

/**
 * Quits sesh when its main window closes or the system asks (shutdown, a signal, `app.quit()`). Whoever guards the main
 * window may ask first. Emits 'quitting' once, before any window closes.
 */
export class AppLifecycle extends EventEmitter<{ quitting: [] }> {
  private quitting = false

  constructor() {
    super()
    app.on('before-quit', () => this.beginQuitting())
    powerMonitor.on('shutdown', () => this.quit())
    for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => this.quit())
    app.on('window-all-closed', () => app.quit())
  }

  /** Whether sesh is closing: windows closing now are not closed by the user one by one. */
  get isQuitting(): boolean {
    return this.quitting
  }

  /**
   * Once sesh's main window has closed, sesh quits, closing every floating window with it. `holdClose` runs when the
   * user closes it, unless sesh is quitting; returning true keeps the window open, as when sesh asks first.
   */
  guard(window: BrowserWindow, holdClose: () => boolean = () => false): void {
    window.on('close', (event) => {
      if (!this.quitting && holdClose()) event.preventDefault()
    })
    window.on('closed', () => this.quit())
    // Windows logging off or shutting down: there is no one to ask.
    window.on('session-end', () => this.quit())
  }

  /** Closes every window and quits, without asking. Does nothing once quitting has begun. */
  quit(): void {
    if (!this.beginQuitting()) return
    for (const window of BrowserWindow.getAllWindows()) window.close()
    app.quit()
  }

  /** Returns false when quitting had begun already. */
  private beginQuitting(): boolean {
    if (this.quitting) return false
    this.quitting = true
    this.emit('quitting')
    return true
  }
}
