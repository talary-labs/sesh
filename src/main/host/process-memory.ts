import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type * as Koffi from 'koffi'
import { listProcesses, treesOf, type ProcessInfo } from '../terminals/child-processes'

/** The memory a process uses, in bytes; undefined when it cannot be read, such as for one that just ended. */
export type MemoryOf = (pid: number) => number | undefined

/** The memory of each root's process tree: the root and every process under it. */
export function processTreeBytes(roots: number[], processes: ProcessInfo[], memoryOf: MemoryOf): Map<number, number> {
  const bytes = new Map<number, number>()
  for (const root of roots) {
    let total = 0
    for (const pid of treesOf([root], processes)) total += memoryOf(pid) ?? 0
    bytes.set(root, total)
  }
  return bytes
}

/** Reads the memory of the trees under `roots` now. Resolves to an empty map when it cannot be read. */
export async function measureTrees(roots: number[]): Promise<Map<number, number>> {
  if (roots.length === 0) return new Map()
  try {
    const processes = await listProcesses()
    return processTreeBytes(roots, processes, process.platform === 'win32' ? windowsMemoryOf() : linuxMemoryOf)
  } catch (error) {
    console.warn('The memory of the seshes could not be read:', error)
    return new Map()
  }
}

/** Resident memory not shared with other processes, from `/proc/<pid>/statm`, whose numbers count pages. */
export function statmBytes(statm: string, pageSize: number): number | undefined {
  const [, resident, shared] = statm.trim().split(/\s+/).map(Number)
  if (resident === undefined || shared === undefined || Number.isNaN(resident) || Number.isNaN(shared)) return undefined
  return Math.max(0, resident - shared) * pageSize
}

let pageSize: number | undefined

/** The size of a memory page, read once: 4 KB on most systems, 16 or 64 KB on some ARM kernels. */
function systemPageSize(): number {
  if (pageSize === undefined) {
    try {
      pageSize = Number(execFileSync('getconf', ['PAGESIZE'], { encoding: 'utf8', timeout: 2000 }).trim()) || 4096
    } catch {
      pageSize = 4096
    }
  }
  return pageSize
}

function linuxMemoryOf(pid: number): number | undefined {
  try {
    return statmBytes(readFileSync(`/proc/${pid}/statm`, 'utf8'), systemPageSize())
  } catch {
    return undefined
  }
}

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000

let windowsReader: MemoryOf | undefined

/** Each process's private bytes (its commit charge), so system libraries shared by all are not counted again each time. */
function windowsMemoryOf(): MemoryOf {
  windowsReader ??= loadWindowsReader()
  return windowsReader
}

function loadWindowsReader(): MemoryOf {
  const koffi = createRequire(__filename)('koffi') as typeof Koffi
  const kernel32 = koffi.load('kernel32.dll')
  const countersType = koffi.struct('SESH_PROCESS_MEMORY_COUNTERS_EX', {
    cb: 'uint32_t',
    PageFaultCount: 'uint32_t',
    PeakWorkingSetSize: 'size_t',
    WorkingSetSize: 'size_t',
    QuotaPeakPagedPoolUsage: 'size_t',
    QuotaPagedPoolUsage: 'size_t',
    QuotaPeakNonPagedPoolUsage: 'size_t',
    QuotaNonPagedPoolUsage: 'size_t',
    PagefileUsage: 'size_t',
    PeakPagefileUsage: 'size_t',
    PrivateUsage: 'size_t',
  })
  const OpenProcess = kernel32.func('void * __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)')
  const GetProcessMemoryInfo = kernel32.func(
    'bool __stdcall K32GetProcessMemoryInfo(void *process, _Out_ SESH_PROCESS_MEMORY_COUNTERS_EX *counters, uint32_t cb)',
  )
  const CloseHandle = kernel32.func('bool __stdcall CloseHandle(void *handle)')
  const size = koffi.sizeof(countersType)
  return (pid) => {
    const handle: unknown = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
    if (!handle) return undefined
    try {
      const counters = {} as { PrivateUsage: number | bigint }
      if (!(GetProcessMemoryInfo(handle, counters, size) as boolean)) return undefined
      return Number(counters.PrivateUsage)
    } finally {
      CloseHandle(handle)
    }
  }
}
