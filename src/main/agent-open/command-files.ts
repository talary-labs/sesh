import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { PIPE_VARIABLE, TOKEN_VARIABLE } from './client'

/** Where `sesh-open` is and how a sesh's programs reach sesh. */
export interface OpenCommand {
  /** The folder put first on PATH. */
  binDir: string
  /** The command `BROWSER` names. Unset, `BROWSER` is left as it is. */
  browser?: string
  pipe: string
}

/** sesh's own executable and the client script it runs in Node mode. */
export interface CommandRuntime {
  execPath: string
  script: string
}

/** The commands written for a sesh's programs, each with the arguments it puts before the caller's. */
const COMMANDS: readonly { name: string; args: string }[] = [
  { name: 'sesh-open', args: '' },
  { name: 'sesh-page', args: '--this-page' },
  { name: 'sesh-wait', args: '--wait' },
]

/**
 * Writes `sesh-open`, `sesh-page` and `sesh-wait` into `binDir`: a shell script on every system for bash, which Claude Code runs its
 * commands in (Git Bash on Windows), and a batch file on Windows for cmd and PowerShell. Returns `sesh-open`'s shell
 * script.
 */
export function writeCommandFiles(
  binDir: string,
  runtime: CommandRuntime,
  platform: NodeJS.Platform = process.platform,
): string {
  mkdirSync(binDir, { recursive: true })
  for (const { name, args } of COMMANDS) {
    const shellScript = path.join(binDir, name)
    writeFileSync(shellScript, shellScriptText(runtime, platform, args))
    if (platform === 'win32') writeFileSync(path.join(binDir, `${name}.cmd`), batchFileText(runtime, args))
    else chmodSync(shellScript, 0o755)
  }
  return path.join(binDir, 'sesh-open')
}

/** A word for a POSIX shell, in double quotes: the same text whatever it holds. */
export function shellQuote(text: string): string {
  return `"${text.replace(/["$`\\]/g, '\\$&')}"`
}

export function shellScriptText({ execPath, script }: CommandRuntime, platform: NodeJS.Platform, args = ''): string {
  // Git Bash takes Windows paths with forward slashes.
  const quote = (file: string): string => shellQuote(platform === 'win32' ? file.replaceAll('\\', '/') : file)
  return `#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec ${quote(execPath)} ${quote(script)} ${args ? `${args} ` : ''}"$@"\n`
}

/** Never what `BROWSER` names: cmd.exe would run what follows an unquoted `&` in the address. */
export function batchFileText({ execPath, script }: CommandRuntime, args = ''): string {
  const run = `"${execPath}" "${script}" ${args ? `${args} ` : ''}%*`
  // setlocal keeps ELECTRON_RUN_AS_NODE out of a cmd.exe the user runs this from.
  return ['@echo off', 'setlocal', 'set ELECTRON_RUN_AS_NODE=1', run, 'exit /b %ERRORLEVEL%']
    .map((line) => line + '\r\n')
    .join('')
}

/** A sesh's environment with `sesh-open` first on PATH, named by any `BROWSER`, reaching sesh with `token`. */
export function withOpenCommand(
  env: NodeJS.ProcessEnv,
  command: OpenCommand,
  token: string,
  platform: NodeJS.Platform = process.platform,
): NodeJS.ProcessEnv {
  // Windows names it "Path"; the existing name is kept so the copy does not hold two of them.
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === 'PATH') ?? 'PATH'
  const current = env[pathKey]
  const delimiter = platform === 'win32' ? ';' : ':'
  return {
    ...env,
    [pathKey]: current ? `${command.binDir}${delimiter}${current}` : command.binDir,
    ...(command.browser ? { BROWSER: command.browser } : {}),
    [PIPE_VARIABLE]: command.pipe,
    [TOKEN_VARIABLE]: token,
  }
}
