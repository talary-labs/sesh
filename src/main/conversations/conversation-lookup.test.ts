import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { ConversationIndex } from './conversation-index'
import { conversationLookup } from './conversation-lookup'

const tempDir = useTempDir()

function setup() {
  const claudeHome = tempDir()
  const folder = path.join(claudeHome, 'projects', '-work')
  mkdirSync(folder, { recursive: true })
  const write = (id: string, records: object[]): string => {
    const file = path.join(folder, `${id}.jsonl`)
    writeFileSync(file, records.map((record) => JSON.stringify(record) + '\n').join(''))
    return file
  }
  const index = new ConversationIndex(path.join(claudeHome, 'projects'))
  return { claudeHome, index, write, lookup: conversationLookup(index, claudeHome) }
}

const prompt = { type: 'user', cwd: '/work', timestamp: '2026-11-01T10:00:00.000Z', message: { content: 'hi' } }

describe('conversationLookup', () => {
  it('finds a conversation with its folder and title', async () => {
    const { index, write, lookup } = setup()
    write('a', [prompt, { type: 'ai-title', aiTitle: 'Greeting' }])
    write('no-folder', [{ type: 'ai-title', aiTitle: 'No folder' }])
    await index.scanAll()
    expect(lookup.find('a')).toEqual({ id: 'a', folder: '/work', title: 'Greeting' })
    expect(lookup.find('no-folder')).toEqual({ id: 'no-folder', title: 'No folder' })
    expect(lookup.find('missing')).toBeUndefined()
  })

  it('says whether the agent still keeps a conversation', async () => {
    const { index, write, lookup } = setup()
    const file = write('a', [prompt])
    await index.scanAll()
    expect(await lookup.exists('a')).toBe(true)
    expect(await lookup.exists('missing')).toBe(false)
    rmSync(file)
    expect(await lookup.exists('a')).toBe(false)
    // A transcript the agent wrote a moment ago, before the index read it, is found too.
    write('just-written', [prompt])
    expect(await lookup.exists('just-written')).toBe(true)
  })

  it('tells its listeners when the index changes', async () => {
    const { index, write, lookup } = setup()
    const listener = vi.fn()
    lookup.onChanged(listener)
    write('a', [prompt])
    await index.scanAll()
    expect(listener).toHaveBeenCalled()
  })
})
