import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { isRunningElsewhere } from './running-elsewhere'

const tempDir = useTempDir()

/** A process id that is free: far above any real pid limit. */
const GONE_PID = 2 ** 30

function claudeHomeWith(sessions: Record<string, unknown>): string {
  const home = tempDir()
  mkdirSync(path.join(home, 'sessions'))
  for (const [name, content] of Object.entries(sessions)) {
    writeFileSync(path.join(home, 'sessions', name), typeof content === 'string' ? content : JSON.stringify(content))
  }
  return home
}

describe('isRunningElsewhere', () => {
  it('is true for a conversation a live process holds', () => {
    const home = claudeHomeWith({ '1.json': { pid: process.pid, sessionId: 'abc' } })
    expect(isRunningElsewhere(home, 'abc')).toBe(true)
    expect(isRunningElsewhere(home, 'other')).toBe(false)
  })

  it('ignores a file left behind by a process that is gone', () => {
    const home = claudeHomeWith({ '2.json': { pid: GONE_PID, sessionId: 'abc' } })
    expect(isRunningElsewhere(home, 'abc')).toBe(false)
  })

  it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
    "counts a live process this user may not signal, such as another user's",
    () => {
      // Process 1 always runs and belongs to the system, so signalling it is refused (EPERM).
      const home = claudeHomeWith({ '1.json': { pid: 1, sessionId: 'abc' } })
      expect(isRunningElsewhere(home, 'abc')).toBe(true)
    },
  )

  it('ignores files it cannot read and a missing sessions folder', () => {
    const home = claudeHomeWith({ 'bad.json': 'not json', 'other.txt': 'x', '3.json': { sessionId: 'abc' } })
    expect(isRunningElsewhere(home, 'abc')).toBe(false)
    expect(isRunningElsewhere(path.join(home, 'missing'), 'abc')).toBe(false)
  })
})
