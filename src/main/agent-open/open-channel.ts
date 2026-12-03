import { randomBytes } from 'node:crypto'
import { existsSync, linkSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { localPipePath, makeHostDir } from '../host/host-files'
import type { ReportProblem } from '../app/notices'
import type { SeshOpenChannel } from '../seshes/sesh-manager'
import { buildLauncher, findCsc, launcherFile, launcherSource } from './browser-launcher'
import { withOpenCommand, writeCommandFiles, type CommandRuntime, type OpenCommand } from './command-files'
import { OpenServer, type OpenHandler } from './open-server'
import type { OpenKind } from './protocol'

export interface OpenChannelOptions {
  /** sesh's data folder: the channel's address and tokens stay the same for it across restarts. */
  userData: string
  binDir: string
  runtime: CommandRuntime
  handlers: Partial<Record<OpenKind, OpenHandler>>
  report: ReportProblem
}

/**
 * Starts the channel programs in a sesh use to open pages, Markdown files and bookmarks in it, and to ask which page
 * is in view: the `sesh-open` command and the pipe it talks to.
 * Undefined when the command cannot be written, in which case seshes run without it.
 */
export function openChannel(options: OpenChannelOptions): (SeshOpenChannel & { stop(): void }) | undefined {
  let server: OpenServer
  try {
    makeHostDir(options.userData)
    server = new OpenServer(localPipePath('sesh-open', options.userData), options.handlers, {
      secret: tokenSecret(path.join(options.userData, 'open-secret')),
    })
  } catch (error) {
    options.report(`The agent cannot open pages in sesh: its secret could not be kept (${String(error)}).`)
    return undefined
  }
  const command: OpenCommand = { binDir: options.binDir, pipe: server.pipe }
  try {
    const shellScript = writeCommandFiles(options.binDir, options.runtime)
    if (process.platform === 'win32') useWindowsLauncher(command, options.runtime)
    else command.browser = shellScript
  } catch (error) {
    options.report(`The agent cannot open pages in sesh: sesh-open could not be written (${String(error)}).`)
    return undefined
  }
  // Until it listens, or if it cannot, sesh-open opens pages outside sesh.
  server.listen().catch((error: unknown) => {
    options.report(`The agent cannot open pages in sesh: ${String(error)}. They open in the browser instead.`)
  })
  return {
    envFor: (seshId, env) => withOpenCommand(env, command, server.tokenFor(seshId)),
    admit: (seshId) => void server.tokenFor(seshId),
    release: (seshId) => server.drop(seshId),
    stop: () => server.stop(),
  }
}

/** The secret seshes' tokens are made from, made once and kept readable by the user only. */
export function tokenSecret(file: string): Buffer {
  const kept = readSecret(file)
  if (kept) return kept
  const temp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`
  writeFileSync(temp, randomBytes(32).toString('hex'), { encoding: 'utf8', mode: 0o600 })
  try {
    // Linking fails when the file exists, so of two starts at once both take the secret that landed first.
    linkSync(temp, file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
    // A file there that holds no secret is replaced.
    if (!readSecret(file)) renameSync(temp, file)
  } finally {
    rmSync(temp, { force: true })
  }
  const landed = readSecret(file)
  if (!landed) throw new Error(`${file} could not be read back`)
  return landed
}

function readSecret(file: string): Buffer | undefined {
  try {
    const kept = Buffer.from(readFileSync(file, 'utf8').trim(), 'hex')
    return kept.length >= 32 ? kept : undefined
  } catch {
    return undefined
  }
}

/**
 * Has `BROWSER` name `sesh-open`'s executable on Windows, building it when this sesh has not yet. Seshes started while
 * it builds are given its name already; when it cannot be built, later seshes are given none.
 */
function useWindowsLauncher(command: OpenCommand, runtime: CommandRuntime): void {
  const source = launcherSource(runtime)
  const file = launcherFile(path.join(command.binDir, 'browser'), source)
  if (existsSync(file)) {
    command.browser = file
    return
  }
  const csc = findCsc()
  if (!csc) {
    console.warn('BROWSER is left as it is in seshes: the C# compiler that builds sesh-open.exe was not found.')
    return
  }
  command.browser = file
  buildLauncher(csc, source, file).catch((error: unknown) => {
    delete command.browser
    console.warn(`BROWSER is left as it is in seshes: sesh-open.exe could not be built (${String(error)}).`)
  })
}
