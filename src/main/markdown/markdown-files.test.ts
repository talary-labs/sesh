import { mkdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { NO_BACKGROUND_WORK, type OpenSesh } from '../../shared/sesh'
import { markdownTabId } from '../../shared/tabs'
import { useTempDir } from '../test/temp-dir'
import { MarkdownFiles, readMarkdown } from './markdown-files'

const tempDir = useTempDir()
const services: MarkdownFiles[] = []
afterEach(() => {
  for (const service of services.splice(0)) service.stop()
})

function filesService(maxBytes = 1000): MarkdownFiles {
  const service = new MarkdownFiles({ debounceMs: 20, pollMs: 200 }, maxBytes)
  services.push(service)
  return service
}

function openWith(...paths: string[]): OpenSesh[] {
  const sesh = {
    id: 's',
    folder: '/',
    conversationId: 'c',
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
  }
  return [
    {
      sesh,
      status: { state: 'running' },
      terminals: [],
      markdown: paths.map((filePath, index) => ({
        id: markdownTabId('s', index + 1),
        number: index + 1,
        path: filePath,
        name: path.basename(filePath),
        openedAt: 0,
      })),
      shownTabId: 's',
      activity: 'idle',
      background: NO_BACKGROUND_WORK,
    },
  ]
}

describe('readMarkdown', () => {
  it('reads the text without a byte order mark', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, '﻿# Plan')
    expect(await readMarkdown(file, 1000)).toMatchObject({ content: { state: 'shown', path: file, text: '# Plan' } })
  })

  it('says when the file is missing, too large or the same as before', async () => {
    const dir = tempDir()
    const file = path.join(dir, 'plan.md')
    expect(await readMarkdown(file, 1000)).toEqual({ content: { state: 'missing', path: file } })
    writeFileSync(file, 'x'.repeat(20))
    const read = await readMarkdown(file, 10, undefined, LATER())
    expect(read).toMatchObject({ content: { state: 'too-large', bytes: 20 } })
    expect(await readMarkdown(file, 10, read === 'unchanged' ? '' : read.seen, LATER())).toBe('unchanged')
    expect(await readMarkdown(dir, 10)).toEqual({ content: { state: 'missing', path: dir } })
  })

  it('reads a file changed moments ago again, as a second change then can leave its times the same', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, '# One')
    const first = await readMarkdown(file, 1000)
    expect(first).toMatchObject({ content: { text: '# One' } })
    expect(first === 'unchanged' ? '' : first.seen).toBeUndefined()
    writeFileSync(file, '# Two')
    expect(await readMarkdown(file, 1000, undefined)).toMatchObject({ content: { text: '# Two' } })
  })
})

/** A time at which a file written now counts as settled, so its times are trusted. */
const LATER = (): number => Date.now() + 10_000

/** File watching can be slow on a busy machine, such as a shared build runner. */
const WATCH = { timeout: 5000 }

describe('readMarkdown and a file that is replaced', () => {
  it('reads a new file of the same size and time that was renamed over the old one', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, 'old')
    const first = await readMarkdown(file, 1000, undefined, LATER())
    const { atime, mtime } = statSync(file)
    writeFileSync(`${file}.tmp`, 'new')
    utimesSync(`${file}.tmp`, atime, mtime)
    renameSync(`${file}.tmp`, file)
    const again = await readMarkdown(file, 1000, first === 'unchanged' ? '' : first.seen, LATER())
    expect(again).toMatchObject({ content: { state: 'shown', text: 'new' } })
  })
})

describe('MarkdownFiles', { timeout: 15_000 }, () => {
  it('reads an open tab and follows changes to its file', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, '# One')
    const service = filesService()
    const changed = vi.fn()
    service.on('changed', changed)
    service.update(openWith(file))
    expect(await service.read('s/m1')).toMatchObject({ state: 'shown', path: file, text: '# One' })
    writeFileSync(file, '# Two')
    await vi.waitFor(
      () =>
        expect(changed).toHaveBeenLastCalledWith('s/m1', expect.objectContaining({ state: 'shown', text: '# Two' })),
      WATCH,
    )
  })

  it('follows a file while its reads take longer than the time between them', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, '# One')
    // Each read takes 60 ms and the next starts after 10: a read is always still under way when the next starts.
    const slowly: typeof readMarkdown = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 60))
      return readMarkdown(...args)
    }
    const service = new MarkdownFiles({ debounceMs: 0, pollMs: 10 }, 1000, slowly)
    services.push(service)
    const changed = vi.fn()
    service.on('changed', changed)
    service.update(openWith(file))
    await vi.waitFor(
      () => expect(changed).toHaveBeenLastCalledWith('s/m1', expect.objectContaining({ text: '# One' })),
      WATCH,
    )
    writeFileSync(file, '# Two, longer')
    await vi.waitFor(
      () => expect(changed).toHaveBeenLastCalledWith('s/m1', expect.objectContaining({ text: '# Two, longer' })),
      WATCH,
    )
  })

  it('follows a file saved by renaming a new one over it', async () => {
    const dir = tempDir()
    const file = path.join(dir, 'plan.md')
    writeFileSync(file, 'old')
    const service = filesService()
    const changed = vi.fn()
    service.on('changed', changed)
    service.update(openWith(file))
    await service.read('s/m1')
    writeFileSync(path.join(dir, 'plan.md.tmp'), 'new')
    renameSync(path.join(dir, 'plan.md.tmp'), file)
    await vi.waitFor(
      () => expect(changed).toHaveBeenLastCalledWith('s/m1', expect.objectContaining({ text: 'new' })),
      WATCH,
    )
  })

  it('says the file is missing when deleted, and shows it again when it comes back', async () => {
    const dir = path.join(tempDir(), 'notes')
    mkdirSync(dir)
    const file = path.join(dir, 'notes.md')
    writeFileSync(file, 'first')
    const service = filesService()
    const changed = vi.fn()
    service.on('changed', changed)
    service.update(openWith(file))
    await service.read('s/m1')
    rmSync(dir, { recursive: true })
    await vi.waitFor(() => expect(changed).toHaveBeenLastCalledWith('s/m1', { state: 'missing', path: file }), WATCH)
    mkdirSync(dir)
    writeFileSync(file, 'back')
    await vi.waitFor(
      () => expect(changed).toHaveBeenLastCalledWith('s/m1', expect.objectContaining({ text: 'back' })),
      WATCH,
    )
  })

  it('stops following a tab that closed', async () => {
    const file = path.join(tempDir(), 'plan.md')
    writeFileSync(file, 'x')
    const service = filesService()
    service.update(openWith(file))
    expect(await service.read('s/m1')).toBeDefined()
    service.update(openWith())
    expect(await service.read('s/m1')).toBeUndefined()
  })

  it('sends nothing when only another file in the folder changes', async () => {
    const dir = tempDir()
    const file = path.join(dir, 'plan.md')
    writeFileSync(file, 'same')
    const service = filesService()
    service.update(openWith(file))
    await service.read('s/m1')
    const changed = vi.fn()
    service.on('changed', changed)
    writeFileSync(path.join(dir, 'other.md'), 'other')
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(changed).not.toHaveBeenCalled()
  })
})
