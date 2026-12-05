import { createHash } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { isRecord } from '../persistence/json-file'

/** Tells sesh's executable to run as the sesh host. */
export const HOST_FLAG = '--sesh-host'

/** What a host writes about itself for apps (and tests) to find it. */
export interface HostInfo {
  pid: number
  protocol: number
  build: string
  /** Every connection must present it first. */
  token: string
}

/** A short name for a user data folder, the same for every spelling of it on this system. */
export function userDataKey(userData: string, platform: NodeJS.Platform = process.platform): string {
  const full = path.resolve(userData)
  const normalised = platform === 'win32' ? full.toLowerCase() : full
  return createHash('sha256').update(normalised).digest('hex').slice(0, 16)
}

/**
 * A local pipe named after the user data folder, so each folder has its own. Outside Windows it is a socket file in
 * the host's private folder, where no other user can make one first.
 */
export function localPipePath(name: string, userData: string, platform: NodeJS.Platform = process.platform): string {
  const key = `${name}-${userDataKey(userData, platform)}`
  return platform === 'win32' ? `\\\\.\\pipe\\${key}` : path.join(hostDir(userData), `${key}.sock`)
}

/** Makes the host's folder, readable by the user only outside Windows (there the user's profile keeps it private). */
export function makeHostDir(userData: string): string {
  const dir = hostDir(userData)
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (process.platform !== 'win32') chmodSync(dir, 0o700)
  return dir
}

/** Whether the user data folder is outside the user's profile on Windows, where its files may not be private. */
export function outsideProfile(userData: string, home: string = homedir(), fullPath = fullPathOf): boolean {
  if (process.platform !== 'win32') return false
  const relative = path.relative(fullPath(home).toLowerCase(), fullPath(path.resolve(userData)).toLowerCase())
  return relative.startsWith('..') || path.isAbsolute(relative)
}

/** A folder's path with short 8.3 names, such as `RUNNER~1`, spelled out; the path as given when it cannot be read. */
function fullPathOf(folder: string): string {
  try {
    return realpathSync.native(folder)
  } catch {
    return folder
  }
}

export function hostPipePath(userData: string, platform: NodeJS.Platform = process.platform): string {
  return localPipePath('sesh-host', userData, platform)
}

export function hostDir(userData: string): string {
  return path.join(userData, 'host')
}

export function hostInfoFile(userData: string): string {
  return path.join(hostDir(userData), 'host.json')
}

export function hostLogFile(userData: string): string {
  return path.join(hostDir(userData), 'host.log')
}

/** Writes the file whole, readable only by the user. */
export function writeHostInfo(userData: string, info: HostInfo): void {
  const file = hostInfoFile(userData)
  const temp = `${file}.${process.pid}.tmp`
  writeFileSync(temp, JSON.stringify(info), { encoding: 'utf8', mode: 0o600 })
  renameSync(temp, file)
}

/** The host's file, or undefined when it is missing or not one. */
export function readHostInfo(userData: string): HostInfo | undefined {
  let value: unknown
  try {
    value = JSON.parse(readFileSync(hostInfoFile(userData), 'utf8'))
  } catch {
    return undefined
  }
  if (!isRecord(value)) return undefined
  const { pid, protocol, build, token } = value
  if (!Number.isSafeInteger(pid) || !Number.isSafeInteger(protocol)) return undefined
  if (typeof build !== 'string' || typeof token !== 'string' || token === '') return undefined
  return { pid: pid as number, protocol: protocol as number, build, token }
}

/** The build of a host script: its content's hash, so any change to it counts. */
export function buildOf(scriptFile: string): string {
  try {
    return createHash('sha256').update(readFileSync(scriptFile)).digest('hex').slice(0, 32)
  } catch {
    return 'unknown'
  }
}
