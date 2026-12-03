import { readFileSync, readdirSync } from 'node:fs'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { isRecord } from '../persistence/json-file'

/** What sesh reads from the file a running Claude Code keeps at `<claude home>/sessions/<pid>.json`. */
export interface SessionFile {
  pid: number
  sessionId: string
  name?: string
  /** "user" when the user named the conversation; "derived" when Claude Code made the name up. */
  nameSource?: string
}

/** The folder of session files in a Claude home. */
export function sessionsDir(claudeHome: string): string {
  return path.join(claudeHome, 'sessions')
}

/** Every session file that can be read. A missing folder holds none. */
export function readSessionFiles(claudeHome: string): SessionFile[] {
  const dir = sessionsDir(claudeHome)
  let names: string[]
  try {
    names = readdirSync(dir).filter((name) => name.endsWith('.json'))
  } catch {
    return []
  }
  return names.flatMap((name) => {
    const session = readSessionFile(path.join(dir, name))
    return session ? [session] : []
  })
}

/** Like `readSessionFiles`, without blocking. */
export async function readSessionFilesAsync(claudeHome: string): Promise<SessionFile[]> {
  const dir = sessionsDir(claudeHome)
  let names: string[]
  try {
    names = (await readdir(dir)).filter((name) => name.endsWith('.json'))
  } catch {
    return []
  }
  const sessions = await Promise.all(
    names.map(async (name) => {
      try {
        return parseSessionFile(await readFile(path.join(dir, name), 'utf8'))
      } catch {
        // A file being written or removed right now: treat it as not there.
        return undefined
      }
    }),
  )
  return sessions.filter((session) => session !== undefined)
}

function readSessionFile(file: string): SessionFile | undefined {
  try {
    return parseSessionFile(readFileSync(file, 'utf8'))
  } catch {
    // A file being written or removed right now: treat it as not there.
    return undefined
  }
}

/** Throws when the text is not JSON. */
function parseSessionFile(text: string): SessionFile | undefined {
  const raw: unknown = JSON.parse(text)
  if (!isRecord(raw) || !Number.isInteger(raw.pid) || typeof raw.sessionId !== 'string') return undefined
  return {
    pid: raw.pid as number,
    sessionId: raw.sessionId,
    ...(typeof raw.name === 'string' ? { name: raw.name } : {}),
    ...(typeof raw.nameSource === 'string' ? { nameSource: raw.nameSource } : {}),
  }
}
