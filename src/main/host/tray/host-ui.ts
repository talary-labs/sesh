import { app, dialog, powerSaveBlocker } from 'electron'
import { spawn } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import path from 'node:path'
import { Notifier, transcriptTail, type Toast, type Toaster } from '../../notifications/notifier'
import { APP_USER_MODEL_ID, ElectronToasts } from '../../notifications/toasts'
import { hostDir } from '../host-files'
import { seshFor, type HostSeshes, type MissedNotifications } from '../host-seshes'
import type { HostServer } from '../host-server'
import type { HostTerminals } from '../host-terminals'
import {
  blockerKind,
  FileSleepBlocker,
  hasModernStandby,
  KeepAwake,
  lastSignOf,
  type BlockerKind,
  type SleepBlocker,
} from '../keep-awake'
import { measureTrees } from '../process-memory'
import { hostDoNotDisturb, type AppLaunch } from '../protocol'
import { ElectronTray } from './electron-tray'
import { TrayController } from './tray-controller'
import { FakeTrayView } from './tray-view'

/**
 * Sets up the host as an Electron app with no windows, before Electron is ready: no GPU (it draws nothing), its own
 * Chromium data folder, and sesh's application id so its notifications show as sesh.
 */
export function prepareAppMode(userData: string): void {
  app.disableHardwareAcceleration()
  app.commandLine.appendSwitch('disable-gpu')
  app.setPath('userData', path.join(hostDir(userData), 'chromium'))
  if (process.platform === 'win32') app.setAppUserModelId(APP_USER_MODEL_ID)
  // The host has no windows; it must not quit when none are open.
  app.on('window-all-closed', () => undefined)
}

export interface HostUiOptions {
  userData: string
  terminals: HostTerminals
  seshes: HostSeshes
  server: HostServer
  missed: MissedNotifications
}

/** Shows the tray, and notifies and keeps the PC awake while no app is connected, once Electron is ready. */
export async function startHostUi({ userData, terminals, seshes, server, missed }: HostUiOptions): Promise<{
  tray: TrayController
  notifier: Notifier
  keepAwake: KeepAwake
}> {
  await app.whenReady()
  const iconFile = path.join(__dirname, '../../resources/icon.png')
  const fake = process.env.SESH_FAKE_TRAY === '1'
  const launchApp = (args: string[]): void => {
    const launch = seshes.state?.launch
    if (launch) startApp(launch, args)
    else console.warn('sesh cannot be started from the host: no app has told it how yet')
  }
  // The tray's menu and click reach the controller only once both exist.
  const view = fake
    ? new FakeTrayView(path.join(hostDir(userData), 'fake-tray.json'))
    : new ElectronTray(
        iconFile,
        (item, seshId) => void tray.choose(item, seshId),
        () => tray.openApp(),
      )
  const tray: TrayController = new TrayController({
    terminals,
    seshes,
    apps: server,
    view,
    launchApp,
    measure: measureTrees,
    // The end-to-end tests read memory more often, so they need not wait long for it.
    ...(Number(process.env.SESH_HOST_POLL_MS) > 0 ? { pollMs: Number(process.env.SESH_HOST_POLL_MS) } : {}),
    confirmStop: async (working) => {
      const { response } = await dialog.showMessageBox({
        type: 'warning',
        title: 'sesh',
        message: working === 1 ? 'An agent is still working' : `${working} agents are still working`,
        detail:
          'Quitting sesh stops every sesh now, so their work is cut off. Each sesh is resumed with its history the next time sesh starts.',
        buttons: ['Stop and quit', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      })
      return response === 0
    },
  })
  const toaster: Toaster =
    process.env.SESH_FAKE_NOTIFICATIONS === '1'
      ? new FileToasts(path.join(hostDir(userData), 'fake-toasts.jsonl'))
      : new ElectronToasts(iconFile)
  const notifier = new Notifier({
    history: missed,
    toaster,
    seshOf: (seshId) => {
      const sesh = seshes.get(seshId)
      return sesh ? seshFor(sesh) : undefined
    },
    // No one looks at a sesh while sesh is closed, and the host notifies only then.
    isLookingAt: () => false,
    doNotDisturb: (seshId) => {
      const sesh = seshes.get(seshId)
      return sesh !== undefined && hostDoNotDisturb(seshes.state, sesh, Date.now())
    },
    transcriptTail: (conversationId) =>
      seshes.state ? transcriptTail(seshes.state.claudeHome, conversationId) : Promise.resolve([]),
    goTo: (seshId) => tray.openApp(seshId),
  })
  tray.start()
  const keepAwake = new KeepAwake(
    seshes,
    process.env.SESH_FAKE_KEEP_AWAKE === '1'
      ? new FileSleepBlocker(path.join(hostDir(userData), 'fake-keep-awake.json'))
      : new ElectronSleepBlocker(blockerKind(process.platform, hasModernStandby())),
    (sesh) => lastSignOf(sesh.eventsFile, terminals.lastOutputAt(sesh.id)),
  )
  return { tray, notifier, keepAwake }
}

/** Holds off sleep with Electron, in the way `kind` says. */
class ElectronSleepBlocker implements SleepBlocker {
  private id: number | undefined

  constructor(private readonly kind: BlockerKind) {}

  hold(): void {
    this.id ??= powerSaveBlocker.start(this.kind)
  }

  release(): void {
    if (this.id !== undefined) powerSaveBlocker.stop(this.id)
    this.id = undefined
  }
}

/** Ends the host as an Electron app. */
export function exitAppMode(): void {
  app.exit(0)
}

/** Starts the app as it said it is started, without what made this process a Node-mode or test host. */
function startApp(launch: AppLaunch, args: string[]): void {
  const { ELECTRON_RUN_AS_NODE: _node, ELECTRON_RENDERER_URL: _dev, ...env } = launch.env
  spawn(launch.file, [...launch.args, ...args], { cwd: launch.cwd, env, detached: true, stdio: 'ignore' }).unref()
}

/** Notifications written to a file instead of shown, for the end-to-end tests (`SESH_FAKE_NOTIFICATIONS=1`). */
class FileToasts implements Toaster {
  constructor(private readonly file: string) {}

  show(toast: Toast): void {
    appendFileSync(this.file, JSON.stringify(toast) + '\n')
  }
}
