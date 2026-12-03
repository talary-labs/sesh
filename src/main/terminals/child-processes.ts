import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import path from 'node:path'
import type * as Koffi from 'koffi'

/** One running process, as far as the busy check needs it. */
export interface ProcessInfo {
  pid: number
  parentPid: number
  /** The program's file name, such as `ping.exe`. */
  name: string
}

/** How long `ps` may take before the check gives up. */
const PS_TIMEOUT_MS = 2000

/**
 * Programs Windows starts under a console process by itself. They are part of the shell's console, not a command the
 * user runs.
 */
const CONSOLE_HOSTS = new Set(['conhost.exe', 'openconsole.exe'])

/** Whether `pid` has a child process in `processes` that is a command the user runs. */
export function hasChildIn(pid: number, processes: ProcessInfo[]): boolean {
  return processes.some(
    (process) =>
      process.parentPid === pid &&
      process.pid !== pid &&
      !CONSOLE_HOSTS.has(path.win32.basename(process.name).toLowerCase()),
  )
}

/** Whether the process has a child process. True when the process list cannot be read, so the caller asks. */
export async function hasChildProcess(pid: number): Promise<boolean> {
  try {
    return hasChildIn(pid, await listProcesses())
  } catch {
    return true
  }
}

/** The processes under each root in `processes`, children before their parents, then the roots. */
export function treesOf(roots: number[], processes: ProcessInfo[]): number[] {
  const children = new Map<number, number[]>()
  for (const { pid, parentPid } of processes) {
    if (pid !== parentPid) children.set(parentPid, [...(children.get(parentPid) ?? []), pid])
  }
  const ordered: number[] = []
  const seen = new Set<number>()
  const visit = (pid: number): void => {
    if (seen.has(pid)) return
    seen.add(pid)
    for (const child of children.get(pid) ?? []) visit(child)
    ordered.push(pid)
  }
  for (const root of roots) visit(root)
  return ordered
}

/**
 * Ends each process and every process under it, without waiting for them to exit. Returns false, having ended nothing,
 * when it cannot: on other systems than Windows, or when the processes cannot be listed.
 */
export function killTrees(roots: number[]): boolean {
  if (process.platform !== 'win32') return false
  let processes: ProcessInfo[]
  try {
    processes = windowsProcessList()
  } catch (error) {
    console.warn('Could not list processes to end them:', error)
    return false
  }
  for (const pid of treesOf(roots, processes)) {
    try {
      process.kill(pid)
    } catch {
      // Already gone.
    }
  }
  return true
}

/** Every process running now. */
export function listProcesses(): Promise<ProcessInfo[]> {
  return process.platform === 'win32' ? Promise.resolve(windowsProcessList()) : psProcessList()
}

function psProcessList(): Promise<ProcessInfo[]> {
  return new Promise((resolve, reject) => {
    execFile('ps', ['-A', '-o', 'pid=,ppid=,comm='], { timeout: PS_TIMEOUT_MS }, (error, stdout) => {
      if (error) reject(new Error(`ps failed: ${error.message}`))
      else resolve(parsePs(stdout))
    })
  })
}

/** Reads the lines of `ps -o pid=,ppid=,comm=`. */
export function parsePs(output: string): ProcessInfo[] {
  return output.split('\n').flatMap((line) => {
    const match = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line)
    return match ? [{ pid: Number(match[1]), parentPid: Number(match[2]), name: (match[3] ?? '').trim() }] : []
  })
}

interface Toolhelp {
  snapshot(): ProcessInfo[]
}

let toolhelp: Toolhelp | undefined

/** Every process, from a Windows process snapshot. */
function windowsProcessList(): ProcessInfo[] {
  toolhelp ??= loadToolhelp()
  return toolhelp.snapshot()
}

const TH32CS_SNAPPROCESS = 0x2
const MAX_PATH = 260

function loadToolhelp(): Toolhelp {
  const koffi = createRequire(__filename)('koffi') as typeof Koffi
  const kernel32 = koffi.load('kernel32.dll')
  // Named apart from the types `src/main/web/win32.ts` registers, since koffi type names are global.
  const entryType = koffi.struct('SESH_PROCESSENTRY32W', {
    dwSize: 'uint32_t',
    cntUsage: 'uint32_t',
    th32ProcessID: 'uint32_t',
    th32DefaultHeapID: 'uintptr_t',
    th32ModuleID: 'uint32_t',
    cntThreads: 'uint32_t',
    th32ParentProcessID: 'uint32_t',
    pcPriClassBase: 'int32_t',
    dwFlags: 'uint32_t',
    szExeFile: koffi.array('char16_t', MAX_PATH, 'String'),
  })
  const CreateToolhelp32Snapshot = kernel32.func(
    'intptr_t __stdcall CreateToolhelp32Snapshot(uint32_t flags, uint32_t pid)',
  )
  const Process32FirstW = kernel32.func(
    'bool __stdcall Process32FirstW(intptr_t snapshot, _Inout_ SESH_PROCESSENTRY32W *entry)',
  )
  const Process32NextW = kernel32.func(
    'bool __stdcall Process32NextW(intptr_t snapshot, _Inout_ SESH_PROCESSENTRY32W *entry)',
  )
  const CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t handle)')
  const entrySize = koffi.sizeof(entryType)

  return {
    snapshot: () => {
      const handle = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) as number | bigint
      if (Number(handle) === -1 || Number(handle) === 0) throw new Error('no process snapshot')
      try {
        const found: ProcessInfo[] = []
        const entry = { dwSize: entrySize } as {
          dwSize: number
          th32ProcessID: number
          th32ParentProcessID: number
          szExeFile: string
        }
        let more = Process32FirstW(handle, entry) as boolean
        while (more) {
          found.push({ pid: entry.th32ProcessID, parentPid: entry.th32ParentProcessID, name: entry.szExeFile })
          entry.dwSize = entrySize
          more = Process32NextW(handle, entry) as boolean
        }
        return found
      } finally {
        CloseHandle(handle)
      }
    },
  }
}
