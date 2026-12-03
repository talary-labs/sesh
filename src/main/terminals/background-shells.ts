import path from 'node:path'
import { listProcesses, type ProcessInfo } from './child-processes'

/** Programs the agent runs its shell commands in, on any system. */
const SHELLS = new Set(['bash', 'sh', 'zsh', 'fish', 'dash', 'pwsh', 'powershell'])

function isShell(process: ProcessInfo): boolean {
  const name = path.win32
    .basename(process.name)
    .toLowerCase()
    .replace(/\.exe$/, '')
  return SHELLS.has(name)
}

/**
 * How many shells run under `root`, counting a shell started by another shell once. Long-lived helpers the agent keeps,
 * such as tool servers, are other programs, so they are not counted.
 */
export function shellsUnder(root: number, processes: ProcessInfo[]): number {
  const byPid = new Map(processes.map((process) => [process.pid, process]))
  return processes.filter((process) => {
    if (process.pid === root || !isShell(process) || !isUnder(root, process, byPid)) return false
    const parent = byPid.get(process.parentPid)
    return !(parent && parent.pid !== root && isShell(parent))
  }).length
}

/** Whether `root` is among the ancestors of `process`. Process lists can hold loops, so each pid is visited once. */
function isUnder(root: number, process: ProcessInfo, byPid: Map<number, ProcessInfo>): boolean {
  const seen = new Set<number>()
  for (let pid = process.parentPid; !seen.has(pid);) {
    if (pid === root) return true
    seen.add(pid)
    const parent = byPid.get(pid)
    if (!parent) return false
    pid = parent.parentPid
  }
  return false
}

/** How many shells run under the process `pid`; undefined when the processes cannot be listed. */
export async function countShellsUnder(pid: number): Promise<number | undefined> {
  try {
    return shellsUnder(pid, await listProcesses())
  } catch {
    return undefined
  }
}
