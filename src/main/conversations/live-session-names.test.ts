import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { liveSessionName, nameIn } from './live-session-names'
import { readSessionFiles, readSessionFilesAsync } from './session-files'

const tempDir = useTempDir()

function claudeHomeWith(sessions: Record<string, unknown>): string {
  const home = tempDir()
  mkdirSync(path.join(home, 'sessions'))
  for (const [name, content] of Object.entries(sessions)) {
    writeFileSync(path.join(home, 'sessions', name), typeof content === 'string' ? content : JSON.stringify(content))
  }
  return home
}

describe('liveSessionName', () => {
  it('is the name the user gave', () => {
    const home = claudeHomeWith({
      '1.json': { pid: 1, sessionId: 'abc', name: 'Release notes', nameSource: 'user' },
    })
    expect(liveSessionName(home, 'abc')).toBe('Release notes')
    expect(liveSessionName(home, 'other')).toBeUndefined()
  })

  it('ignores a name Claude Code made up', () => {
    const home = claudeHomeWith({ '1.json': { pid: 1, sessionId: 'abc', name: 'dev', nameSource: 'derived' } })
    expect(liveSessionName(home, 'abc')).toBeUndefined()
  })

  it('ignores files with missing fields, broken files and a missing sessions folder', () => {
    const home = claudeHomeWith({
      '1.json': { pid: 1, sessionId: 'abc', nameSource: 'user' },
      '2.json': { sessionId: 'abc', name: 'No pid', nameSource: 'user' },
      '3.json': { pid: 3, sessionId: 'abc', name: 'No source' },
      'bad.json': 'not json',
    })
    expect(liveSessionName(home, 'abc')).toBeUndefined()
    expect(liveSessionName(path.join(home, 'missing'), 'abc')).toBeUndefined()
  })
})

describe('readSessionFilesAsync', () => {
  it('reads the same session files as the blocking read', async () => {
    const home = claudeHomeWith({
      '1.json': { pid: 1, sessionId: 'abc', name: 'Release notes', nameSource: 'user' },
      '2.json': { pid: 2, sessionId: 'def' },
      'bad.json': 'not json',
      'notes.txt': 'not a session file',
    })
    const sessions = await readSessionFilesAsync(home)
    expect(sessions).toEqual(readSessionFiles(home))
    expect(nameIn(sessions, 'abc')).toBe('Release notes')
    expect(await readSessionFilesAsync(path.join(home, 'missing'))).toEqual([])
  })
})
