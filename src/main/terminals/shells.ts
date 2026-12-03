import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { ShellChoice, ShellList } from '../../shared/shells'
import { envVar } from '../agent/env'
import type { LaunchCommand } from '../agent/launch'

/** How to start a shell in a folder, with what it adds to the environment. */
export interface ShellLaunch {
  command: LaunchCommand
  env?: NodeJS.ProcessEnv
  /** Whether its commands are out of sight of the busy check, so it always counts as busy. */
  busyUnknown?: boolean
}

/** An installed shell and how to start it. */
export interface Shell extends ShellChoice {
  launch(folder: string): ShellLaunch
}

export interface FindShellsOptions {
  env: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  exists?: (file: string) => boolean
  /** Reads a text file, or throws when it cannot. */
  readText?: (file: string) => string
}

/** The names of the Windows shells, also for a chosen shell that is gone. */
const WINDOWS_NAMES: Record<string, string> = {
  pwsh: 'PowerShell 7',
  powershell: 'Windows PowerShell',
  cmd: 'Command Prompt',
  'git-bash': 'Git Bash',
  wsl: 'WSL',
}

/** The shells installed now: on Windows in a fixed order, elsewhere `$SHELL` first. */
export function findShells(options: FindShellsOptions): Shell[] {
  const platform = options.platform ?? process.platform
  const exists = options.exists ?? existsSync
  return platform === 'win32'
    ? windowsShells(options.env, exists)
    : posixShells(options.env, exists, options.readText ?? ((file) => readFileSync(file, 'utf8')))
}

/**
 * The shell for a new terminal: `shellId` when given and installed, else the default. The default is the shell chosen
 * in Settings (`chosenId`) when installed, else PowerShell 7, Windows PowerShell or the first found on Windows, and
 * `$SHELL` or the first found elsewhere.
 */
export function pickShell(shells: Shell[], chosenId: string, shellId?: string): Shell | undefined {
  const byId = (id: string): Shell | undefined => shells.find((shell) => shell.id === id)
  return (shellId ? byId(shellId) : undefined) ?? defaultShell(shells, chosenId)
}

function defaultShell(shells: Shell[], chosenId: string): Shell | undefined {
  const byId = (id: string): Shell | undefined => shells.find((shell) => shell.id === id)
  return (chosenId ? byId(chosenId) : undefined) ?? byId('pwsh') ?? byId('powershell') ?? shells[0]
}

/** What the renderer needs to offer the shells. */
export function shellList(shells: Shell[], chosenId: string): ShellList {
  const fallback = defaultShell(shells, chosenId)
  const missing = chosenId !== '' && !shells.some((shell) => shell.id === chosenId)
  return {
    shells: shells.map(({ id, name }) => ({ id, name })),
    defaultId: fallback?.id ?? '',
    automaticId: defaultShell(shells, '')?.id ?? '',
    ...(missing ? { missingChoice: shellName(chosenId) } : {}),
  }
}

/** A shell's name from its id, also for a shell that is not installed. */
function shellName(id: string): string {
  return WINDOWS_NAMES[id] ?? path.posix.basename(id)
}

/** Used when no shell is found at all. */
export function lastResortShell(platform: NodeJS.Platform = process.platform): Shell {
  return platform === 'win32'
    ? powershellShell('powershell', 'powershell.exe')
    : { id: '/bin/sh', name: 'sh', launch: () => ({ command: { file: '/bin/sh', args: [] } }) }
}

function windowsShells(env: NodeJS.ProcessEnv, exists: (file: string) => boolean): Shell[] {
  const p = path.win32
  const systemRoot = envVar(env, 'SystemRoot') ?? 'C:\\Windows'
  const system32 = p.join(systemRoot, 'System32')
  const programFiles = [envVar(env, 'ProgramFiles'), envVar(env, 'ProgramFiles(x86)')].filter(
    (dir): dir is string => !!dir,
  )
  const localAppData = envVar(env, 'LOCALAPPDATA')
  const pathDirs = (envVar(env, 'PATH') ?? '').split(';').filter((dir) => dir !== '')
  const first = (candidates: string[]): string | undefined => candidates.find(exists)

  const pwsh = first([
    ...pathDirs.map((dir) => p.join(dir, 'pwsh.exe')),
    ...programFiles.map((dir) => p.join(dir, 'PowerShell', '7', 'pwsh.exe')),
  ])
  const powershell = first([p.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe')])
  const cmd = first([envVar(env, 'ComSpec') ?? '', p.join(system32, 'cmd.exe')].filter(Boolean))
  const gitRoots = [
    ...programFiles.map((dir) => p.join(dir, 'Git')),
    ...(localAppData ? [p.join(localAppData, 'Programs', 'Git')] : []),
    // Git for Windows puts `<root>\cmd` on the PATH.
    ...pathDirs.filter((dir) => exists(p.join(dir, 'git.exe'))).map((dir) => p.dirname(dir)),
  ]
  // The inner bash, not `bin\bash.exe`: that is a launcher whose child bash would always count as busy.
  const gitBash = first(gitRoots.map((root) => p.join(root, 'usr', 'bin', 'bash.exe')))
  const wsl = first([p.join(system32, 'wsl.exe')])

  const shells: Shell[] = []
  if (pwsh) shells.push(powershellShell('pwsh', pwsh))
  if (powershell) shells.push(powershellShell('powershell', powershell))
  if (cmd)
    shells.push({ id: 'cmd', name: WINDOWS_NAMES.cmd ?? 'cmd', launch: () => ({ command: { file: cmd, args: [] } }) })
  if (gitBash) {
    shells.push({
      id: 'git-bash',
      name: WINDOWS_NAMES['git-bash'] ?? 'bash',
      // MSYSTEM is what the launcher would set; without CHERE_INVOKING the login profile goes to the home folder.
      launch: () => ({
        command: { file: gitBash, args: ['--login', '-i'] },
        env: { MSYSTEM: 'MINGW64', CHERE_INVOKING: '1' },
      }),
    })
  }
  if (wsl) {
    shells.push({
      id: 'wsl',
      name: WINDOWS_NAMES.wsl ?? 'wsl',
      // Linux processes are not in the Windows process list.
      launch: (folder) => ({ command: { file: wsl, args: ['--cd', folder] }, busyUnknown: true }),
    })
  }
  return shells
}

/**
 * PowerShell goes to the folder after the user's profile has run, since a profile can change the folder. The folder
 * comes in an environment variable: put into the command, quote characters in its name could end the string.
 */
function powershellShell(id: 'pwsh' | 'powershell', file: string): Shell {
  return {
    id,
    name: WINDOWS_NAMES[id] ?? id,
    launch: (folder) => ({
      command: { file, args: ['-NoLogo', '-NoExit', '-Command', `Set-Location -LiteralPath $env:${FOLDER_VARIABLE}`] },
      env: { [FOLDER_VARIABLE]: folder },
    }),
  }
}

/** The environment variable that gives PowerShell the folder to go to. */
const FOLDER_VARIABLE = 'SESH_FOLDER'

function posixShells(
  env: NodeJS.ProcessEnv,
  exists: (file: string) => boolean,
  readText: (file: string) => string,
): Shell[] {
  let listed: string[] = []
  try {
    listed = readText('/etc/shells')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('/'))
  } catch {
    // No list: only $SHELL is offered.
  }
  const own = envVar(env, 'SHELL')
  const names = new Set<string>()
  const shells: Shell[] = []
  for (const file of [...(own ? [own] : []), ...listed]) {
    const name = path.posix.basename(file)
    if (names.has(name) || !exists(file)) continue
    names.add(name)
    shells.push({ id: file, name, launch: () => ({ command: { file, args: [] } }) })
  }
  return shells
}
