import path from 'node:path'
import { isDoNotDisturbOn, type DoNotDisturb } from '../../shared/do-not-disturb'
import { seshIdOfTab } from '../../shared/tabs'
import { shownActivity, type OpenSesh } from '../../shared/sesh'
import { seshAgentFiles } from '../agent/launch'
import { isSeshIdArg, RESTART_HOST_FLAG, SHOW_SESH_FLAG, type AppLaunch, type SeshesFrame } from './protocol'

/** What the app tells the host about its open seshes and itself. */
export function hostSeshesFrame(options: {
  open: OpenSesh[]
  seshesDir: string
  /** Do not disturb for all seshes, when there is one. */
  doNotDisturb?: DoNotDisturb | undefined
  /** The time in milliseconds since 1970. */
  now: number
  /** Whether the setting keeps the PC awake while any sesh works. */
  keepAwake: boolean
  claudeHome: string
  launch: AppLaunch
  updateWaiting: boolean
  /** How far each sesh's events file has been read. */
  eventsOffsetOf?: (seshId: string) => number | undefined
}): SeshesFrame {
  const { open, seshesDir, doNotDisturb, now, keepAwake, claudeHome, launch, updateWaiting, eventsOffsetOf } = options
  return {
    t: 'seshes',
    seshes: open.map(({ sesh, status, activity, background }) => {
      const eventsOffset = eventsOffsetOf?.(sesh.id)
      // The host follows the agent's activity itself while sesh is closed, so the wait goes apart from it.
      const { wait, ...work } = background
      return {
        id: sesh.id,
        title: sesh.title ?? (path.basename(sesh.folder) || sesh.folder),
        folder: sesh.folder,
        ...(sesh.colour !== undefined ? { colour: sesh.colour } : {}),
        conversationId: sesh.conversationId,
        eventsFile: seshAgentFiles(seshesDir, sesh.id).eventsFile,
        ...(eventsOffset !== undefined ? { eventsOffset } : {}),
        muted: isDoNotDisturbOn(sesh.doNotDisturb, now),
        ...(sesh.doNotDisturb?.until !== undefined ? { mutedUntil: sesh.doNotDisturb.until } : {}),
        activity: shownActivity(status, activity, work) ?? 'idle',
        ...(keepAwake || sesh.keepAwake ? { keepAwake: true } : {}),
        ...(wait ? { waitUntil: wait.until } : {}),
      }
    }),
    quiet: isDoNotDisturbOn(doNotDisturb, now),
    ...(doNotDisturb?.until !== undefined ? { quietUntil: doNotDisturb.until } : {}),
    claudeHome,
    launch,
    updateWaiting,
  }
}

/** What the app asks of itself through its command line: a sesh to show, or the host to restart. */
export interface AppRequest {
  showSesh?: string
  restartHost: boolean
}

/** What the command line asks for. Switches may come in any order, as Chromium may reorder them. */
export function appRequest(argv: readonly string[]): AppRequest {
  const showSesh = argv.find((arg) => arg.startsWith(SHOW_SESH_FLAG))?.slice(SHOW_SESH_FLAG.length)
  return {
    ...(showSesh !== undefined && isSeshIdArg(showSesh) ? { showSesh } : {}),
    restartHost: argv.includes(RESTART_HOST_FLAG),
  }
}

/**
 * The executable that starts sesh after this process ends: the AppImage when sesh runs from one, as its mount goes when
 * sesh quits, else `execPath`.
 */
export function lastingExecutable(execPath: string, env: NodeJS.ProcessEnv): string {
  const appImage = env.APPIMAGE
  return appImage && path.isAbsolute(appImage) ? appImage : execPath
}

/**
 * How to start the app again as it was started now, without one-off requests or a test's debugging switches, which
 * would claim a port or repeat the request.
 */
export function appLaunch(execPath: string, argv: readonly string[], cwd: string, env: NodeJS.ProcessEnv): AppLaunch {
  const oneOff = (arg: string): boolean =>
    arg.startsWith(SHOW_SESH_FLAG) || arg === RESTART_HOST_FLAG || /^--(inspect|remote-debugging-port)/.test(arg)
  const args = argv.slice(1).filter((arg) => !oneOff(arg))
  const definedEnv = Object.fromEntries(
    Object.entries(env).filter((entry): entry is [string, string] => entry[1] !== undefined),
  )
  return { file: execPath, args, cwd, env: definedEnv }
}

/** The memory of each sesh: the sum over its terminals. */
export function seshMemory(bytesByTab: Record<string, number>): Record<string, number> {
  const bySesh: Record<string, number> = {}
  for (const [tabId, bytes] of Object.entries(bytesByTab)) {
    const seshId = seshIdOfTab(tabId)
    bySesh[seshId] = (bySesh[seshId] ?? 0) + bytes
  }
  return bySesh
}
