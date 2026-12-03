import { appendFileSync, renameSync, statSync, writeFileSync } from 'node:fs'

/** How large the warnings file grows before it is moved aside, so the two files together stay under twice this. */
const MAX_WARNINGS_BYTES = 256 * 1024

/**
 * A warning written to the console and, with its time, to `file`; when `file` is full it becomes `<file>.old`, replacing
 * the one before. Writing never fails the caller.
 */
export function warningsLog(
  file: string,
  options: {
    maxBytes?: number
    now?: () => Date
    console?: (message: string) => void
    rename?: (from: string, to: string) => void
  } = {},
): (message: string) => void {
  const {
    maxBytes = MAX_WARNINGS_BYTES,
    now = () => new Date(),
    console: toConsole = console.warn,
    rename = renameSync,
  } = options
  return (message) => {
    toConsole(message)
    try {
      if (sizeOf(file) >= maxBytes) moveAside(file, rename)
      appendFileSync(file, `${now().toISOString()} ${message}\n`)
    } catch {
      // A warning that cannot be kept is still on the console.
    }
  }
}

/** Moves a full file to `<file>.old`, or empties it where it cannot be moved, so later warnings still fit. */
function moveAside(file: string, rename: (from: string, to: string) => void): void {
  try {
    rename(file, `${file}.old`)
  } catch {
    writeFileSync(file, '')
  }
}

function sizeOf(file: string): number {
  try {
    return statSync(file).size
  } catch {
    return 0
  }
}
