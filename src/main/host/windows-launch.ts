import { createRequire } from 'node:module'
import type * as Koffi from 'koffi'

const DETACHED_PROCESS = 0x8
const CREATE_NEW_PROCESS_GROUP = 0x200
const CREATE_UNICODE_ENVIRONMENT = 0x400
const CREATE_BREAKAWAY_FROM_JOB = 0x0100_0000

interface Kernel32 {
  createProcess(
    commandLine: Buffer,
    flags: number,
    environment: Buffer,
    cwd: Buffer,
  ): { pid: number } | { error: number }
}

let kernel32: Kernel32 | undefined

/**
 * Starts a program that passes on none of this process's handles and leaves its job, so it outlives this process and
 * holds open nothing of it, such as the pipes of whoever started it. Returns its process id.
 */
export function startDetached(file: string, args: string[], env: NodeJS.ProcessEnv, cwd: string): number {
  kernel32 ??= loadKernel32()
  const commandLine = Buffer.from(`${windowsCommandLine([file, ...args])}\0`, 'utf16le')
  const environment = Buffer.from(environmentBlock(env), 'utf16le')
  const folder = Buffer.from(`${cwd}\0`, 'utf16le')
  const flags = DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP | CREATE_UNICODE_ENVIRONMENT
  let started = kernel32.createProcess(commandLine, flags | CREATE_BREAKAWAY_FROM_JOB, environment, folder)
  // A job that does not allow leaving it refuses the whole start; the program then stays in that job.
  if ('error' in started) started = kernel32.createProcess(commandLine, flags, environment, folder)
  if ('error' in started) throw new Error(`CreateProcess failed with error ${started.error}`)
  return started.pid
}

/** A command line that Windows programs split back into exactly `args`. */
export function windowsCommandLine(args: string[]): string {
  return args.map(quoteArg).join(' ')
}

/** Variables as Windows takes them: `name=value` each ending in a null, sorted by name, then one more null. */
export function environmentBlock(env: NodeJS.ProcessEnv): string {
  const entries = Object.entries(env)
    .filter((entry): entry is [string, string] => entry[1] !== undefined && entry[0] !== '' && !entry[0].includes('='))
    .sort(([a], [b]) => (a.toUpperCase() < b.toUpperCase() ? -1 : a.toUpperCase() > b.toUpperCase() ? 1 : 0))
  return entries.map(([name, value]) => `${name}=${value}\0`).join('') + '\0'
}

function quoteArg(arg: string): string {
  if (arg !== '' && !/[\s"]/.test(arg)) return arg
  let quoted = '"'
  let backslashes = 0
  for (const char of arg) {
    if (char === '\\') {
      backslashes++
      continue
    }
    // Backslashes are literal unless a quote follows them, so only then are they doubled.
    quoted += '\\'.repeat(char === '"' ? backslashes * 2 + 1 : backslashes) + char
    backslashes = 0
  }
  return `${quoted}${'\\'.repeat(backslashes * 2)}"`
}

function loadKernel32(): Kernel32 {
  const koffi = createRequire(__filename)('koffi') as typeof Koffi
  const library = koffi.load('kernel32.dll')
  const startupInfo = koffi.struct('SESH_STARTUPINFOW', {
    cb: 'uint32_t',
    lpReserved: 'void *',
    lpDesktop: 'void *',
    lpTitle: 'void *',
    dwX: 'uint32_t',
    dwY: 'uint32_t',
    dwXSize: 'uint32_t',
    dwYSize: 'uint32_t',
    dwXCountChars: 'uint32_t',
    dwYCountChars: 'uint32_t',
    dwFillAttribute: 'uint32_t',
    dwFlags: 'uint32_t',
    wShowWindow: 'uint16_t',
    cbReserved2: 'uint16_t',
    lpReserved2: 'void *',
    hStdInput: 'void *',
    hStdOutput: 'void *',
    hStdError: 'void *',
  })
  koffi.struct('SESH_PROCESS_INFORMATION', {
    hProcess: 'void *',
    hThread: 'void *',
    dwProcessId: 'uint32_t',
    dwThreadId: 'uint32_t',
  })
  const CreateProcessW = library.func(
    'bool __stdcall CreateProcessW(void *app, void *commandLine, void *processAttributes, void *threadAttributes, ' +
      'bool inheritHandles, uint32_t flags, void *environment, void *cwd, SESH_STARTUPINFOW *startupInfo, ' +
      '_Out_ SESH_PROCESS_INFORMATION *processInfo)',
  )
  const CloseHandle = library.func('bool __stdcall CloseHandle(void *handle)')
  const GetLastError = library.func('uint32_t __stdcall GetLastError()')
  const startupSize = koffi.sizeof(startupInfo)
  return {
    createProcess: (commandLine, flags, environment, cwd) => {
      const info = {} as { hProcess: unknown; hThread: unknown; dwProcessId: number }
      const ok = CreateProcessW(
        null,
        commandLine,
        null,
        null,
        false,
        flags,
        environment,
        cwd,
        { cb: startupSize },
        info,
      ) as boolean
      if (!ok) return { error: GetLastError() as number }
      CloseHandle(info.hThread)
      CloseHandle(info.hProcess)
      return { pid: info.dwProcessId }
    },
  }
}
