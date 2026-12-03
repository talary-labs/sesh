import { EventEmitter } from 'node:events'
import type { ExtensionStatus } from '../../../shared/extension'
import type { CommandRuntime } from '../../agent-open/command-files'
import { localPipePath, makeHostDir } from '../../host/host-files'
import { registerNativeHost, type HostProblem } from './native-host'
import { TabsServer } from './tabs-server'

export interface BrowserExtensionOptions {
  userData: string
  /** The extension's folder, which the user loads unpacked. */
  extensionDir: string
  /** Whether to build and register the native host; off when the browsers are stood in for. */
  register: boolean
  /** sesh's executable and the relay script, the native host outside Windows. */
  hostRuntime: CommandRuntime
  platform?: NodeJS.Platform
  /** Sets up the native host; resolves to why it could not. */
  registerHost?: typeof registerNativeHost
  /** Says what went wrong with the extension's connection. */
  warn?: (message: string) => void
}

/** sesh's side of its browser extension: the pipe the extension reaches sesh on, and the host that carries it there. */
export class BrowserExtension extends EventEmitter<{ changed: [status: ExtensionStatus] }> {
  readonly tabs: TabsServer
  private problem: HostProblem
  private lastStatus = ''

  constructor(private readonly options: BrowserExtensionOptions) {
    super()
    this.tabs = new TabsServer(localPipePath('sesh-tabs', options.userData, options.platform), undefined, options.warn)
    this.tabs.on('changed', () => this.emitIfChanged())
  }

  /** Listens for the extension and, on Windows and Linux, registers its native host for the current user. */
  async start(): Promise<void> {
    const platform = this.options.platform ?? process.platform
    try {
      // The socket outside Windows is made in sesh's private host folder.
      if (platform !== 'win32') makeHostDir(this.options.userData)
      await this.tabs.listen()
    } catch (error) {
      this.problem = `sesh could not listen for it (${String(error)})`
    }
    if (platform !== 'win32' && platform !== 'linux') this.problem ??= 'it works on Windows and Linux only for now'
    else if (this.options.register && !this.problem) {
      const register = this.options.registerHost ?? registerNativeHost
      this.problem = await register({
        userData: this.options.userData,
        extensionDir: this.options.extensionDir,
        pipe: this.tabs.pipe,
        runtime: this.options.hostRuntime,
        platform,
      })
    }
    this.emitIfChanged()
  }

  status(): ExtensionStatus {
    return {
      connected: this.tabs.connectedBrowsers(),
      folder: this.options.extensionDir,
      ...(this.problem ? { problem: this.problem } : {}),
    }
  }

  stop(): void {
    this.tabs.stop()
  }

  private emitIfChanged(): void {
    const status = this.status()
    const serialised = JSON.stringify(status)
    if (serialised === this.lastStatus) return
    this.lastStatus = serialised
    this.emit('changed', status)
  }
}
