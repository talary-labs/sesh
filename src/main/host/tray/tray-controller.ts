import { seshIdOfTab, isConversationTab } from '../../../shared/tabs'
import type { HostTerminals } from '../host-terminals'
import {
  RESTART_HOST_FLAG,
  SHOW_SESH_FLAG,
  type HostFrame,
  type HostSesh,
  type SeshesFrame,
  type TrayItem,
} from '../protocol'
import { trayModel, type TraySesh } from './tray-model'
import type { TrayView } from './tray-view'

export interface TrayControllerOptions {
  terminals: Pick<HostTerminals, 'list' | 'pids' | 'stop'>
  seshes: {
    list(): HostSesh[]
    readonly state: SeshesFrame | undefined
    stopped(seshId: string): void
    on(event: 'changed', listener: () => void): unknown
  }
  apps: { appCount(): number; sendToApps(frame: HostFrame): void }
  view: TrayView
  /** Starts the app with these extra arguments, when none is connected. */
  launchApp: (args: string[]) => void
  /** Asks whether to stop seshes whose agents work; resolves true to go ahead. */
  confirmStop: (working: number) => Promise<boolean>
  /** The memory of each process tree under `roots`, by root. */
  measure: (roots: number[]) => Promise<Map<number, number>>
  platform?: NodeJS.Platform
  pollMs?: number
}

const POLL_MS = 5000

/**
 * Keeps the tray in step with the running seshes and their memory, and does what its menu asks. The tray shows while
 * a sesh runs or an app is connected. Memory is read only while it shows, and sent to connected apps.
 */
export class TrayController {
  private bytes = new Map<string, number>()
  private timer?: NodeJS.Timeout
  private shown = false
  /** What the tray shows now, so an unchanged look is not shown again. */
  private lastLook?: string

  constructor(private readonly options: TrayControllerOptions) {
    options.seshes.on('changed', () => this.refresh())
  }

  start(): void {
    this.refresh()
    this.timer = setInterval(() => void this.poll(), this.options.pollMs ?? POLL_MS)
  }

  stop(): void {
    clearInterval(this.timer)
    this.options.view.hide()
  }

  /** Shows the tray as things are now, or hides it when nothing needs it. */
  refresh(): void {
    const seshes = this.runningSeshes()
    if (seshes.length === 0 && this.options.apps.appCount() === 0) {
      if (this.shown) this.options.view.hide()
      this.shown = false
      this.lastLook = undefined
      return
    }
    this.shown = true
    const state = this.options.seshes.state
    const look = trayModel({
      seshes,
      updateWaiting: state?.updateWaiting ?? false,
      platform: this.options.platform ?? process.platform,
    })
    // A menu built again closes it while open on some desktops, so it is only built again when it changed.
    const lookKey = JSON.stringify(look)
    if (lookKey === this.lastLook) return
    this.lastLook = lookKey
    this.options.view.show(look)
  }

  /** Reads the memory of every running terminal, tells the apps and shows it. */
  async poll(): Promise<void> {
    if (!this.shown) return
    const pids = this.options.terminals.pids()
    const measured = await this.options.measure([...new Set(pids.values())])
    const bytes = new Map<string, number>()
    for (const [tabId, pid] of pids) {
      const size = measured.get(pid)
      if (size !== undefined) bytes.set(tabId, size)
    }
    this.bytes = bytes
    if (this.options.apps.appCount() > 0) this.options.apps.sendToApps({ t: 'usage', bytes: Object.fromEntries(bytes) })
    this.refresh()
  }

  /** Does what a tray item asks. */
  async choose(item: TrayItem, seshId?: string): Promise<void> {
    switch (item) {
      case 'open':
        this.openApp()
        return
      case 'open-sesh':
        this.openApp(seshId)
        return
      case 'stop-sesh':
        if (seshId !== undefined) this.stopSeshes([seshId])
        return
      case 'stop-all':
        this.stopSeshes(this.runningSeshes().map(({ id }) => id))
        return
      case 'quit': {
        const working = this.runningSeshes().filter(({ activity }) => activity === 'working').length
        if (working > 0 && !(await this.options.confirmStop(working))) return
        this.stopSeshes(this.runningSeshes().map(({ id }) => id))
        this.options.apps.sendToApps({ t: 'command', name: 'quit' })
        return
      }
      case 'restart-host':
        if (this.options.apps.appCount() > 0) this.options.apps.sendToApps({ t: 'command', name: 'restart-host' })
        else this.options.launchApp([RESTART_HOST_FLAG])
        return
    }
  }

  /** Shows sesh, on one sesh when given: in a connected app, else in one started for it. */
  openApp(seshId?: string): void {
    if (this.options.apps.appCount() > 0) {
      this.options.apps.sendToApps({ t: 'command', name: 'show', ...(seshId !== undefined ? { seshId } : {}) })
    } else {
      this.options.launchApp(seshId !== undefined ? [`${SHOW_SESH_FLAG}${seshId}`] : [])
    }
  }

  private stopSeshes(seshIds: string[]): void {
    const stopping = new Set(seshIds)
    for (const { tabId, exit } of this.options.terminals.list()) {
      if (!exit && stopping.has(seshIdOfTab(tabId))) this.options.terminals.stop(tabId)
    }
    for (const seshId of seshIds) this.options.seshes.stopped(seshId)
  }

  /** The seshes whose conversation runs, with their memory; a sesh the app has not described shows by its id. */
  private runningSeshes(): TraySesh[] {
    const running = this.options.terminals
      .list()
      .filter(({ tabId, exit }) => !exit && isConversationTab(tabId))
      .map(({ tabId }) => tabId)
    const known = new Map(this.options.seshes.list().map((sesh) => [sesh.id, sesh]))
    return running.map((seshId) => {
      const sesh = known.get(seshId) ?? {
        id: seshId,
        title: 'sesh',
        folder: '',
        conversationId: seshId,
        eventsFile: '',
        muted: false,
        activity: 'idle' as const,
      }
      const tabs = [...this.bytes].filter(([tabId]) => seshIdOfTab(tabId) === seshId)
      return tabs.length === 0 ? sesh : { ...sesh, bytes: tabs.reduce((sum, [, size]) => sum + size, 0) }
    })
  }
}
