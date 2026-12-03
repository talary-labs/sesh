import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { envVar } from './env'

export interface LocateOptions {
  /** The `agentPath` setting; empty means not set. */
  agentPath: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  homeDir?: string
  isExecutable?: (file: string) => boolean
}

export type LocateResult = { found: true; path: string } | { found: false; message: string }

const INSTALL_HELP =
  'Install Claude Code (see https://docs.claude.com/en/docs/claude-code/setup) and sign in once from a terminal, ' +
  'or set the path to the claude program in Settings.'

/**
 * Finds the `claude` executable. Order: the SESH_CLAUDE_PATH environment variable, the agentPath setting, PATH, then
 * known install locations. A path given explicitly (environment or setting) is never silently replaced by another.
 */
export function locateAgent(options: LocateOptions): LocateResult {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const homeDir = options.homeDir ?? homedir()
  const isExecutable = options.isExecutable ?? isExecutableFile

  const explicit = [
    { source: 'SESH_CLAUDE_PATH', value: envVar(env, 'SESH_CLAUDE_PATH') ?? '' },
    { source: 'the agent path in Settings', value: options.agentPath },
  ].find(({ value }) => value.trim() !== '')
  if (explicit) {
    const file = explicit.value.trim()
    return isExecutable(file)
      ? { found: true, path: file }
      : { found: false, message: `Claude Code was not found at ${file} (from ${explicit.source}). ${INSTALL_HELP}` }
  }

  const found = candidatePaths(env, platform, homeDir).find(isExecutable)
  return found
    ? { found: true, path: found }
    : { found: false, message: `Claude Code was not found on this computer. ${INSTALL_HELP}` }
}

function candidatePaths(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, homeDir: string): string[] {
  const p = platform === 'win32' ? path.win32 : path.posix
  const pathValue = envVar(env, 'PATH') ?? ''
  const pathDirs = pathValue.split(platform === 'win32' ? ';' : ':').filter((dir) => dir !== '')

  if (platform === 'win32') {
    const names = ['claude.exe', 'claude.cmd']
    const userProfile = envVar(env, 'USERPROFILE') ?? homeDir
    const appData = envVar(env, 'APPDATA')
    const knownDirs = [p.join(userProfile, '.local', 'bin'), ...(appData ? [p.join(appData, 'npm')] : [])]
    return [...pathDirs, ...knownDirs].flatMap((dir) => names.map((name) => p.join(dir, name)))
  }

  const knownDirs = [
    p.join(homeDir, '.local', 'bin'),
    p.join(homeDir, '.claude', 'local'),
    p.join(homeDir, '.npm-global', 'bin'),
    '/usr/local/bin',
    '/opt/homebrew/bin',
  ]
  return [...pathDirs, ...knownDirs].map((dir) => p.join(dir, 'claude'))
}

function isExecutableFile(file: string): boolean {
  try {
    if (!statSync(file).isFile()) return false
    accessSync(file, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}
