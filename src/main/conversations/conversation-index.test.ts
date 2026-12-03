import { appendFileSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { JsonLinesFollower } from '../persistence/json-lines-follower'
import { useTempDir } from '../test/temp-dir'
import { ConversationIndex } from './conversation-index'
import { IndexCache } from './index-cache'

const tempDir = useTempDir()
afterEach(() => {
  vi.restoreAllMocks()
})

function message(type: 'user' | 'assistant', text: string, timestamp: string, cwd = '/work/support'): string {
  return JSON.stringify({ type, cwd, timestamp, message: { role: type, content: text } }) + '\n'
}

function setup() {
  const projectsDir = path.join(tempDir(), 'projects')
  const folder = path.join(projectsDir, '-work-support')
  mkdirSync(folder, { recursive: true })
  const transcript = (id: string) => path.join(folder, `${id}.jsonl`)
  return { projectsDir, folder, transcript }
}

describe('ConversationIndex', () => {
  it('summarises every transcript under every project folder', async () => {
    const { projectsDir, transcript } = setup()
    writeFileSync(transcript('a'), message('user', 'refund for 4821', '2026-11-01T10:00:00.000Z'))
    writeFileSync(transcript('empty'), '')
    const other = path.join(projectsDir, '-work-vault')
    mkdirSync(other)
    writeFileSync(path.join(other, 'b.jsonl'), message('user', 'notes', '2026-11-02T10:00:00.000Z', '/work/vault'))
    writeFileSync(path.join(other, 'not-a-transcript.json'), '{}')

    const index = new ConversationIndex(projectsDir)
    await index.scanAll()

    expect(
      index
        .all()
        .map((entry) => entry.conversationId)
        .sort(),
    ).toEqual(['a', 'b', 'empty'])
    expect(index.get('a')?.summary).toEqual({
      cwd: '/work/support',
      firstPrompt: 'refund for 4821',
      lastMessageAt: '2026-11-01T10:00:00.000Z',
    })
    expect(index.get('empty')?.summary).toEqual({})
  })

  it('reads on from where it stopped when a transcript grows', async () => {
    const { projectsDir, transcript } = setup()
    const file = transcript('a')
    writeFileSync(file, message('user', 'first', '2026-11-01T10:00:00.000Z'))
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    const offset = index.get('a')?.offset
    expect(offset).toBeGreaterThan(0)

    appendFileSync(file, message('assistant', 'answer', '2026-11-01T10:05:00.000Z'))
    appendFileSync(file, JSON.stringify({ type: 'ai-title', aiTitle: 'Refund' }) + '\n')
    await index.scanAll()
    expect(index.get('a')?.summary).toMatchObject({
      firstPrompt: 'first',
      aiTitle: 'Refund',
      lastMessageAt: '2026-11-01T10:05:00.000Z',
    })
  })

  it('reads a transcript again from the start when it shrank', async () => {
    const { projectsDir, transcript } = setup()
    const file = transcript('a')
    writeFileSync(file, message('user', 'a long first message', '2026-11-01T10:00:00.000Z'))
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    writeFileSync(file, message('user', 'other', '2026-11-03T10:00:00.000Z'))
    await index.scanAll()
    expect(index.get('a')?.summary.firstPrompt).toBe('other')
  })

  it('forgets removed transcripts and reports the change once', async () => {
    const { projectsDir, folder, transcript } = setup()
    writeFileSync(transcript('a'), message('user', 'one', '2026-11-01T10:00:00.000Z'))
    writeFileSync(transcript('b'), message('user', 'two', '2026-11-01T10:00:00.000Z'))
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    const changed = vi.fn()
    index.on('changed', changed)

    rmSync(transcript('a'))
    await index.scanFolder(folder)
    expect(index.get('a')).toBeUndefined()
    expect(index.get('b')).toBeDefined()
    expect(changed).toHaveBeenCalledTimes(1)

    await index.scanAll()
    expect(changed).toHaveBeenCalledTimes(1)
  })

  it('keeps a line still being written for the next read, reading on after the lines before it', async () => {
    const { projectsDir, transcript } = setup()
    const file = transcript('a')
    const first = message('user', 'hello', '2026-11-01T10:00:00.000Z')
    const second = message('assistant', 'hi', '2026-11-01T10:01:00.000Z')
    writeFileSync(file, first + second.slice(0, 20))
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    expect(index.get('a')?.summary).toMatchObject({ firstPrompt: 'hello', lastMessageAt: '2026-11-01T10:00:00.000Z' })
    expect(index.get('a')?.offset).toBe(Buffer.byteLength(first))
    appendFileSync(file, second.slice(20))
    await index.scanAll()
    expect(index.get('a')?.summary.lastMessageAt).toBe('2026-11-01T10:01:00.000Z')
  })

  it('takes the newest message and latest folder from the end of a large transcript', async () => {
    const { projectsDir, transcript } = setup()
    const file = transcript('a')
    const toolOutput = JSON.stringify({
      type: 'user',
      cwd: '/work/support',
      timestamp: '2026-11-01T10:00:01.000Z',
      message: { content: [{ type: 'tool_result', content: 'x'.repeat(300_000) }] },
    })
    writeFileSync(
      file,
      [
        message('user', 'first', '2026-11-01T10:00:00.000Z', '/work/support'),
        toolOutput + '\n',
        JSON.stringify({ type: 'ai-title', aiTitle: 'Middle title' }) + '\n',
        toolOutput + '\n',
        message('user', 'carried on elsewhere', '2026-11-05T10:00:00.000Z', '/work/sesh'),
      ].join(''),
    )
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    expect(index.get('a')?.summary).toEqual({
      cwd: '/work/sesh',
      firstPrompt: 'first',
      aiTitle: 'Middle title',
      lastMessageAt: '2026-11-05T10:00:00.000Z',
    })
  })

  it('keeps reading other transcripts when one cannot be read', async () => {
    const { projectsDir, transcript } = setup()
    writeFileSync(transcript('bad'), message('user', 'one', '2026-11-01T10:00:00.000Z'))
    writeFileSync(transcript('good'), message('user', 'two', '2026-11-01T10:00:00.000Z'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const readNextAsync: (this: JsonLinesFollower) => ReturnType<JsonLinesFollower['readNextAsync']> = Reflect.get(
      JsonLinesFollower.prototype,
      'readNextAsync',
    )
    vi.spyOn(JsonLinesFollower.prototype, 'readNextAsync').mockImplementation(async function (this: JsonLinesFollower) {
      if (this.file.endsWith('bad.jsonl')) throw new Error('EIO')
      return readNextAsync.call(this)
    })
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    expect(index.get('good')?.summary.firstPrompt).toBe('two')
    expect(warn).toHaveBeenCalled()
  })

  it('does not drop a transcript that another scan found while it was listing', async () => {
    const { projectsDir, folder, transcript } = setup()
    const index = new ConversationIndex(projectsDir)
    writeFileSync(transcript('late'), message('user', 'late', '2026-11-01T10:00:00.000Z'))
    await index.scanFolder(folder)
    // A full scan whose listing was taken before the file was written.
    const listing = vi.spyOn(index as unknown as { listTranscripts: () => Promise<[]> }, 'listTranscripts')
    listing.mockResolvedValue([])
    await index.scanAll()
    expect(index.get('late')).toBeDefined()
  })

  it('lists one transcript per conversation: the newest, where the agent keeps one in two folders', async () => {
    const { projectsDir, transcript } = setup()
    writeFileSync(transcript('same'), message('user', 'old copy', '2026-11-01T10:00:00.000Z'))
    utimesSync(transcript('same'), new Date(), new Date(Date.now() - 60_000))
    const other = path.join(projectsDir, '-work-sesh')
    mkdirSync(other)
    writeFileSync(path.join(other, 'same.jsonl'), message('user', 'new copy', '2026-11-02T10:00:00.000Z', '/work/sesh'))
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    expect(index.all()).toHaveLength(2)
    expect(index.conversations().map((entry) => entry.summary.firstPrompt)).toEqual(['new copy'])

    rmSync(path.join(other, 'same.jsonl'))
    await index.scanAll()
    expect(index.get('same')?.summary.firstPrompt).toBe('old copy')
  })

  it('reads one file it is told about', async () => {
    const { projectsDir, transcript } = setup()
    const index = new ConversationIndex(projectsDir)
    await index.scanAll()
    writeFileSync(transcript('a'), message('user', 'one', '2026-11-01T10:00:00.000Z'))
    await index.scanFile(transcript('a'))
    expect(index.get('a')).toBeDefined()
    rmSync(transcript('a'))
    await index.scanFile(transcript('a'))
    expect(index.get('a')).toBeUndefined()
  })

  it('starts from a cache and reads only transcripts that changed since', async () => {
    const { projectsDir, transcript } = setup()
    writeFileSync(transcript('same'), message('user', 'unchanged', '2026-11-01T10:00:00.000Z'))
    writeFileSync(transcript('stale'), message('user', 'before', '2026-11-01T10:00:00.000Z'))
    const first = new ConversationIndex(projectsDir)
    await first.scanAll()

    const cache = new IndexCache(path.join(tempDir(), 'user-data', 'conversation-index.json'))
    cache.scheduleSave(() => first.all())
    await cache.saveNow()
    const cached = cache.load()
    expect(cached).toHaveLength(2)

    // A cached summary that does not match the file shows whether the file was read again.
    const same = cached.find((entry) => entry.conversationId === 'same')
    if (same) same.summary.firstPrompt = 'from the cache'
    writeFileSync(transcript('stale'), message('user', 'after', '2026-11-02T10:00:00.000Z'))
    utimesSync(transcript('stale'), new Date(), new Date(Date.now() + 5000))

    const second = new ConversationIndex(projectsDir, cached)
    expect(second.get('same')?.summary.firstPrompt).toBe('from the cache')
    await second.scanAll()
    expect(second.get('same')?.summary.firstPrompt).toBe('from the cache')
    expect(second.get('stale')?.summary.firstPrompt).toBe('after')
  })

  it('finds nothing, without failing, when the projects folder does not exist', async () => {
    const index = new ConversationIndex(path.join(tempDir(), 'no-projects'))
    expect(await index.scanAll()).toBe(false)
    expect(index.all()).toEqual([])
  })

  it('says whether the scan read every folder, a stray file in the projects folder included', async () => {
    const { projectsDir, transcript } = setup()
    writeFileSync(transcript('a'), message('user', 'hello', '2026-11-01T10:00:00.000Z'))
    writeFileSync(path.join(projectsDir, 'stray.txt'), 'not a folder')
    expect(await new ConversationIndex(projectsDir).scanAll()).toBe(true)
  })
})

describe('IndexCache', () => {
  it('saves once changes pause, and at once when sesh quits', () => {
    vi.useFakeTimers()
    try {
      const file = path.join(tempDir(), 'conversation-index.json')
      const cache = new IndexCache(file)
      const entry = { conversationId: 'a', file: '/p/a.jsonl', size: 1, mtimeMs: 2, offset: 1, summary: {} }
      cache.scheduleSave(() => [entry])
      vi.advanceTimersByTime(4000)
      cache.scheduleSave(() => [entry, { ...entry, conversationId: 'b' }])
      vi.advanceTimersByTime(4000)
      expect(cache.load()).toEqual([])
      cache.flush()
      expect(cache.load().map((saved) => saved.conversationId)).toEqual(['a', 'b'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('starts empty from a missing, unreadable or unknown file', () => {
    const file = path.join(tempDir(), 'conversation-index.json')
    expect(new IndexCache(file).load()).toEqual([])
    writeFileSync(file, 'not json')
    expect(new IndexCache(file).load()).toEqual([])
    writeFileSync(file, JSON.stringify({ version: 99, transcripts: [] }))
    expect(new IndexCache(file).load()).toEqual([])
  })

  it('leaves out entries it cannot read', () => {
    const file = path.join(tempDir(), 'conversation-index.json')
    const good = { conversationId: 'a', file: '/p/a.jsonl', size: 1, mtimeMs: 2, offset: 1, summary: { cwd: '/w' } }
    const bad = { ...good, conversationId: 'b', summary: { cwd: 3 } }
    writeFileSync(file, JSON.stringify({ version: 1, transcripts: [good, bad, null] }))
    expect(new IndexCache(file).load()).toEqual([good])
  })
})
