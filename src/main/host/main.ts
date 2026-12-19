// The sesh host: runs every open sesh's terminals in a process of its own, so they outlive the sesh app, and shows the
// tray and notifications while the app is closed. The app starts sesh's executable with `--sesh-host --user-data
// <folder>`, and its entry hands over to this file. Run in Node mode (ELECTRON_RUN_AS_NODE), it has no tray.
import { randomBytes } from 'node:crypto'
import { appendFileSync, rmSync, statSync, truncateSync } from 'node:fs'
import { format } from 'node:util'
import { isConversationTab, seshIdOfTab } from '../../shared/tabs'
import type { Notifier } from '../notifications/notifier'
import {
  buildOf,
  hostInfoFile,
  hostLogFile,
  hostPipePath,
  makeHostDir,
  readHostInfo,
  writeHostInfo,
} from './host-files'
import { endHost } from './end-host'
import { HostSeshes, MissedNotifications } from './host-seshes'
import { HostServer } from './host-server'
import { HostTerminals } from './host-terminals'
import { HOST_PROTOCOL } from './protocol'
import type { KeepAwake } from './keep-awake'
import { exitAppMode, prepareAppMode, startHostUi } from './tray/host-ui'
import type { TrayController } from './tray/tray-controller'

const appMode = Boolean(process.versions.electron) && !process.env.ELECTRON_RUN_AS_NODE

function userDataArg(): string | undefined {
  const index = process.argv.indexOf('--user-data')
  return index === -1 ? undefined : process.argv[index + 1]
}

/** Lets the end-to-end tests start a host that claims another protocol, as an older sesh's would. */
function protocol(): number {
  const override = Number(process.env.SESH_HOST_PROTOCOL)
  return Number.isSafeInteger(override) && process.env.SESH_HOST_PROTOCOL ? override : HOST_PROTOCOL
}

/** The log is started afresh once it is this large. */
const MAX_LOG_BYTES = 1024 * 1024

/** Sends what the host logs to its log file, as it has no terminal of its own. */
function logTo(file: string): void {
  try {
    if (statSync(file).size > MAX_LOG_BYTES) truncateSync(file)
  } catch {
    // No log yet.
  }
  const write = (...args: unknown[]): void => {
    try {
      appendFileSync(file, `${new Date().toISOString()} ${format(...args)}\n`)
    } catch {
      // Logging must never stop the host.
    }
  }
  console.log = write
  console.warn = write
  console.error = write
}

function quit(): never {
  return endHost({
    appMode,
    // Not the signal that asks a program to close, which Electron answers with its own exit.
    terminate: () => process.kill(process.pid, 'SIGKILL'),
    exitApp: exitAppMode,
    exit: () => process.exit(0),
  })
}

async function main(userData: string): Promise<void> {
  const token = randomBytes(32).toString('hex')
  const build = buildOf(__filename)
  const terminals = new HostTerminals()
  const missed = new MissedNotifications()
  let notifier: Notifier | undefined
  let tray: TrayController | undefined
  let keepAwake: KeepAwake | undefined
  const seshes = new HostSeshes({ notify: (seshId, attention) => void notifier?.notify(seshId, attention) })
  const exit = (): void => {
    tray?.stop()
    keepAwake?.stop()
    seshes.stop()
    if (readHostInfo(userData)?.pid === process.pid) rmSync(hostInfoFile(userData), { force: true })
    quit()
  }
  const server = new HostServer({
    pipe: hostPipePath(userData),
    token,
    protocol: protocol(),
    build,
    terminals,
    onIdle: exit,
    onStop: exit,
    onSeshes: (frame) => seshes.update(frame),
    takeMissed: () => missed.take(),
    onAppsChanged: (count) => {
      if (count > 0) seshes.appArrived()
      else seshes.appLeft()
      tray?.refresh()
    },
    ...(process.env.SESH_FAKE_TRAY === '1' ? { onTrayItem: (item, seshId) => void tray?.choose(item, seshId) } : {}),
  })
  terminals.on('exit', (tabId, exitInfo) => {
    const seshId = seshIdOfTab(tabId)
    if (isConversationTab(tabId)) {
      seshes.stopped(seshId)
      const unexpected = exitInfo.exitCode !== 0 || exitInfo.signal !== undefined
      // While an app is connected, it tells the user itself.
      if (unexpected && !exitInfo.stopped && server.appCount() === 0) {
        void notifier?.notify(seshId, { kind: 'ended', exitCode: exitInfo.exitCode })
      }
    }
    tray?.refresh()
  })
  try {
    await server.listen()
  } catch (error) {
    // Another host serves this user data folder; apps reach that one.
    console.error(`sesh host ${process.pid}: not started: ${String(error)}`)
    quit()
  }
  writeHostInfo(userData, { pid: process.pid, protocol: protocol(), build, token })
  console.log(`sesh host ${process.pid} started for ${userData}${appMode ? '' : ' in Node mode'}`)
  if (appMode) ({ tray, notifier, keepAwake } = await startHostUi({ userData, terminals, seshes, server, missed }))
}

// One broken request or terminal must not stop every sesh, so the host logs it and carries on.
process.on('uncaughtException', (error) => console.error('sesh host: uncaught', error))
process.on('unhandledRejection', (error) => console.error('sesh host: unhandled', error))

const userData = userDataArg()
if (!userData) {
  console.error('sesh host: --user-data is missing')
  process.exit(2)
}
makeHostDir(userData)
logTo(hostLogFile(userData))
if (appMode) prepareAppMode(userData)
void main(userData)
