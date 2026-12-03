import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { searchTranscript, titleRecord } from './transcript'

const tempDir = useTempDir()

describe('titleRecord', () => {
  it('reads titles the agent generated and titles the user set', () => {
    expect(titleRecord({ type: 'ai-title', aiTitle: 'Ticket 4821 refund', sessionId: 'c1' })).toEqual({
      kind: 'ai',
      title: 'Ticket 4821 refund',
    })
    expect(titleRecord({ type: 'custom-title', customTitle: ' My name ', sessionId: 'c1' })).toEqual({
      kind: 'custom',
      title: 'My name',
    })
  })

  it('ignores other records and empty titles', () => {
    expect(titleRecord({ type: 'user', message: {} })).toBeUndefined()
    expect(titleRecord({ type: 'ai-title', aiTitle: '' })).toBeUndefined()
    expect(titleRecord('ai-title')).toBeUndefined()
  })
})

describe('finding a transcript', () => {
  it('searches every project folder', async () => {
    const home = tempDir()
    const file = path.join(home, 'projects', 'shortened-key-123', 'c2.jsonl')
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, '')
    expect(await searchTranscript(home, 'c2')).toBe(file)
    expect(await searchTranscript(home, 'c3')).toBeUndefined()
    expect(await searchTranscript(path.join(home, 'no-such-home'), 'c2')).toBeUndefined()
  })
})
