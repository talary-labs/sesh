import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { BROWSER_IDS, type BrowserId } from '../../shared/browsers'
import { isRecord } from '../persistence/json-file'

/** Where each browser lives on a computer. */
interface BrowserPlaces {
  /** The program its windows belong to, which App Paths also lists it under. */
  exe: string
  /** Install folders under Program Files (x86), Program Files and LocalAppData, ending in the program to start. */
  windowsInstalls: readonly string[][]
  /**
   * Its user data folder, holding `Local State` and the profiles: under LocalAppData or AppData on Windows, under
   * `~/.config` on Linux. Opera keeps its one profile in that folder itself.
   */
  userData: {
    root: 'LOCALAPPDATA' | 'APPDATA'
    folder: readonly string[]
    linux: readonly string[]
    singleProfile?: true
  }
  /** Its program names on PATH on Linux. */
  linuxNames: readonly string[]
}

const PLACES: Readonly<Record<BrowserId, BrowserPlaces>> = {
  edge: {
    exe: 'msedge.exe',
    windowsInstalls: [['Microsoft', 'Edge', 'Application', 'msedge.exe']],
    userData: { root: 'LOCALAPPDATA', folder: ['Microsoft', 'Edge', 'User Data'], linux: ['microsoft-edge'] },
    linuxNames: ['microsoft-edge-stable', 'microsoft-edge'],
  },
  chrome: {
    exe: 'chrome.exe',
    windowsInstalls: [['Google', 'Chrome', 'Application', 'chrome.exe']],
    userData: { root: 'LOCALAPPDATA', folder: ['Google', 'Chrome', 'User Data'], linux: ['google-chrome'] },
    linuxNames: ['google-chrome-stable', 'google-chrome'],
  },
  brave: {
    exe: 'brave.exe',
    windowsInstalls: [['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe']],
    userData: {
      root: 'LOCALAPPDATA',
      folder: ['BraveSoftware', 'Brave-Browser', 'User Data'],
      linux: ['BraveSoftware', 'Brave-Browser'],
    },
    linuxNames: ['brave-browser', 'brave'],
  },
  vivaldi: {
    exe: 'vivaldi.exe',
    windowsInstalls: [['Vivaldi', 'Application', 'vivaldi.exe']],
    userData: { root: 'LOCALAPPDATA', folder: ['Vivaldi', 'User Data'], linux: ['vivaldi'] },
    linuxNames: ['vivaldi-stable', 'vivaldi'],
  },
  opera: {
    exe: 'opera.exe',
    // Opera's launcher starts the right version of opera.exe.
    windowsInstalls: [
      ['Programs', 'Opera', 'launcher.exe'],
      ['Opera', 'launcher.exe'],
      ['Programs', 'Opera', 'opera.exe'],
    ],
    userData: { root: 'APPDATA', folder: ['Opera Software', 'Opera Stable'], linux: ['opera'], singleProfile: true },
    linuxNames: ['opera'],
  },
}

/** How `findBrowser` looks at the computer, so its search order can be tested. */
export interface FindBrowserOptions {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  isFile?: (file: string) => boolean
  /** The program Windows' App Paths list names for an exe, if any. */
  appPath?: (exe: string) => string | undefined
}

/**
 * Where a browser's program is, or undefined when it is not installed. `SESH_EDGE_PATH` (Edge) and `SESH_BROWSER_PATHS`
 * (`chrome=C:\x\chrome.exe;brave=...`) override the search; a path to a missing file means not installed.
 */
export function findBrowser(
  id: BrowserId,
  { platform, env, isFile = existsSync, appPath }: FindBrowserOptions,
): string | undefined {
  const override = browserPathOverride(id, env)
  if (override !== undefined) return isFile(override) ? override : undefined
  const places = PLACES[id]
  if (platform === 'win32') {
    const listed = appPath?.(places.exe)
    if (listed && isFile(listed)) return listed
    const roots = [env['ProgramFiles(x86)'], env.ProgramFiles, env.LOCALAPPDATA].filter((root): root is string =>
      Boolean(root),
    )
    for (const install of places.windowsInstalls) {
      const found = roots.map((root) => path.win32.join(root, ...install)).find(isFile)
      if (found) return found
    }
    return undefined
  }
  if (platform === 'linux') {
    const dirs = (env.PATH ?? '').split(path.posix.delimiter).filter(Boolean)
    for (const name of places.linuxNames) {
      const found = dirs.map((dir) => path.posix.join(dir, name)).find(isFile)
      if (found) return found
    }
  }
  return undefined
}

/** The browser whose windows a process with this program belongs to, or undefined for any other program. */
export function browserOfProgram(image: string): BrowserId | undefined {
  const exe = path.win32.basename(image).toLowerCase()
  return BROWSER_IDS.find((id) => PLACES[id].exe === exe)
}

function browserPathOverride(id: BrowserId, env: NodeJS.ProcessEnv): string | undefined {
  if (id === 'edge' && env.SESH_EDGE_PATH) return env.SESH_EDGE_PATH
  return envListEntry(env.SESH_BROWSER_PATHS, id)
}

/** The value for `id` in a list such as `chrome=C:\x;brave=C:\y`, or undefined when it has none. */
function envListEntry(list: string | undefined, id: string): string | undefined {
  for (const entry of (list ?? '').split(';')) {
    const at = entry.indexOf('=')
    if (at > 0 && entry.slice(0, at).trim() === id) return entry.slice(at + 1).trim()
  }
  return undefined
}

/** Where to look for a browser's user data. */
export interface BrowserDataOptions {
  platform: NodeJS.Platform
  env: NodeJS.ProcessEnv
  /** The home folder, for Linux. */
  home?: string
}

/**
 * A browser's user data folder, or undefined when it cannot be known here. `SESH_BROWSER_DATA`
 * (`edge=C:\x;chrome=...`) overrides it.
 */
export function browserUserDataDir(id: BrowserId, { platform, env, home }: BrowserDataOptions): string | undefined {
  const override = envListEntry(env.SESH_BROWSER_DATA, id)
  if (override !== undefined) return override
  const { root, folder, linux } = PLACES[id].userData
  if (platform === 'win32') {
    const base = env[root]
    return base ? path.win32.join(base, ...folder) : undefined
  }
  if (platform === 'linux' && home) return path.posix.join(home, '.config', ...linux)
  return undefined
}

/** Whether a browser keeps its one profile in its user data folder itself, instead of a folder per profile. */
export function hasSingleProfile(id: BrowserId): boolean {
  return PLACES[id].userData.singleProfile === true
}

/** A browser's `Local State` settings, or undefined when they cannot be read. */
export function readLocalState(
  dataDir: string,
  readFile: (file: string) => string = (file) => readFileSync(file, 'utf8'),
): Record<string, unknown> | undefined {
  try {
    const join = /^[a-zA-Z]:|\\/.test(dataDir) ? path.win32.join : path.join
    const state: unknown = JSON.parse(readFile(join(dataDir, 'Local State')))
    return isRecord(state) ? state : undefined
  } catch {
    return undefined
  }
}

/**
 * The names a browser may write for the user's profiles in its window titles, read from its own settings on Windows.
 * Empty when they cannot be read.
 */
export function browserProfileNames(
  id: BrowserId,
  env: NodeJS.ProcessEnv,
  readFile: (file: string) => string = (file) => readFileSync(file, 'utf8'),
): string[] {
  const dataDir = browserUserDataDir(id, { platform: 'win32', env })
  const state = dataDir === undefined ? undefined : readLocalState(dataDir, readFile)
  const cache = state && isRecord(state.profile) ? state.profile.info_cache : undefined
  if (!isRecord(cache)) return []
  return Object.values(cache).flatMap((profile) =>
    isRecord(profile)
      ? [profile.shortcut_name, profile.name].filter((name): name is string => typeof name === 'string' && name !== '')
      : [],
  )
}
