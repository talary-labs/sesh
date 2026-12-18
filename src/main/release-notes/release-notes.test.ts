import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTES_RAW_BASE } from '../../shared/release-notes'
import { answerNotePicture } from './notes-images'
import { NOTES_LIMITS, folderNotes, isPng, pageText, webNotes, type NotesFetch, type NotesSource } from './notes-source'
import { ReleaseNotes } from './release-notes'

const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PNG_END = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82])
/** A PNG as far as sesh checks: how one starts and ends, with `body` between. */
const png = (body: string): Buffer => Buffer.concat([PNG_START, Buffer.from(body), PNG_END])
const PNG = png('picture')

const INDEX = {
  releases: [
    {
      version: '1.0.32',
      features: [{ type: 'Feature', title: 'Newer', file: 'newer.md', summary: 'Not installed yet.' }],
    },
    {
      version: '1.0.30',
      features: [{ type: 'Feature', title: 'Split view', file: 'split-view.md', summary: 'Side by side.' }],
    },
    {
      version: '1.0.25',
      features: [{ type: 'Feature', title: 'Quiet', file: 'quiet.md', summary: 'No noise.', changed: 'changed' }],
    },
  ],
}

/** A source holding these files, which counts what was asked of it and can go away, as with no connection. */
function memorySource(files: Record<string, Buffer>): NotesSource & { asked: string[]; offline: boolean } {
  const source = {
    asked: [] as string[],
    offline: false,
    read(relative: string, maxBytes: number): Promise<Buffer | undefined> {
      source.asked.push(relative)
      const bytes = source.offline ? undefined : files[relative]
      return Promise.resolve(bytes && bytes.length <= maxBytes ? bytes : undefined)
    },
  }
  return source
}

describe('ReleaseNotes', () => {
  let dir: string
  let source: ReturnType<typeof memorySource>

  const notes = (version = '1.0.30'): ReleaseNotes =>
    new ReleaseNotes({ source, copyDir: path.join(dir, 'copy'), version, userDataDir: dir, report: vi.fn() })

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'sesh-notes-'))
    source = memorySource({
      'index.json': Buffer.from(JSON.stringify(INDEX)),
      '1.0.30/split-view.md': Buffer.from('# Split view\n'),
      '1.0.32/newer.md': Buffer.from('# Newer\n'),
      '1.0.30/images/split-view/two.png': PNG,
      '1.0.30/images/split-view/fake.png': Buffer.from('<svg onload="x()">'),
    })
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('lists only the releases the installed sesh has, newest first', async () => {
    const opened = await notes().open()
    expect(opened).toMatchObject({ state: 'shown', fromCopy: false, seen: [] })
    expect(opened.state === 'shown' && opened.releases.map(({ version }) => version)).toEqual(['1.0.30', '1.0.25'])
  })

  it('opens from the copy it kept when the notes cannot be loaded, and says so', async () => {
    await notes().open()
    await notes().page('1.0.30', 'split-view.md')
    source.offline = true
    const again = notes()
    expect(await again.open()).toMatchObject({ state: 'shown', fromCopy: true })
    expect(await again.page('1.0.30', 'split-view.md')).toBe('# Split view\n')
  })

  it('says the notes are not available with no connection and no copy', async () => {
    source.offline = true
    expect(await notes().open()).toEqual({ state: 'unavailable' })
    expect(await notes().page('1.0.30', 'split-view.md')).toBeNull()
  })

  it('does not take an index that is not one, and uses its copy then', async () => {
    await notes().open()
    source = memorySource({ 'index.json': Buffer.from('<html>Not found</html>') })
    expect(await notes().open()).toMatchObject({ state: 'shown', fromCopy: true })
  })

  it('never shows a page or a picture of a release the installed sesh does not have', async () => {
    const installed = notes('1.0.30')
    expect(await installed.page('1.0.32', 'newer.md')).toBeNull()
    expect(await installed.picture('1.0.32', 'images/newer/a.png')).toBeUndefined()
    expect(source.asked).toEqual([])
  })

  it('asks for nothing that is not a page or a picture of the notes', async () => {
    const installed = notes()
    expect(await installed.page('1.0.30', '../../secret.md')).toBeNull()
    expect(await installed.page('1.0.30', 'images/split-view/two.png')).toBeNull()
    expect(await installed.picture('1.0.30', '../../../secret.png')).toBeUndefined()
    expect(await installed.picture('1.0.30', 'https://example.com/a.png')).toBeUndefined()
    expect(source.asked).toEqual([])
  })

  it('gives a picture only when it is a PNG, loads it once each run, and uses its copy with no connection', async () => {
    const installed = notes()
    expect(await installed.picture('1.0.30', 'images/split-view/fake.png')).toBeUndefined()
    expect(await installed.picture('1.0.30', 'images/split-view/two.png')).toEqual(PNG)
    source.asked.length = 0
    expect(await installed.picture('1.0.30', 'images/split-view/two.png')).toEqual(PNG)
    expect(source.asked).toEqual([])
    // Started again with no connection: the copy.
    source.offline = true
    expect(await notes().picture('1.0.30', 'images/split-view/two.png')).toEqual(PNG)
  })

  it('replaces its copy of a picture that was retaken, the next time sesh runs', async () => {
    await notes().picture('1.0.30', 'images/split-view/two.png')
    const retaken = png('a better picture')
    source = memorySource({ '1.0.30/images/split-view/two.png': retaken })
    expect(await notes().picture('1.0.30', 'images/split-view/two.png')).toEqual(retaken)
    source.offline = true
    expect(await notes().picture('1.0.30', 'images/split-view/two.png')).toEqual(retaken)
  })

  it('does not show a copy that was cut short, and repairs it from the notes', async () => {
    await notes().picture('1.0.30', 'images/split-view/two.png')
    const copy = path.join(dir, 'copy', '1.0.30', 'images', 'split-view', 'two.png')
    writeFileSync(copy, PNG.subarray(0, PNG.length - 5))
    source.offline = true
    expect(await notes().picture('1.0.30', 'images/split-view/two.png')).toBeUndefined()
    source.offline = false
    expect(await notes().picture('1.0.30', 'images/split-view/two.png')).toEqual(PNG)
    expect(readFileSync(copy)).toEqual(PNG)
    // Nothing half written is left beside the copy.
    expect(existsSync(`${copy}.tmp`)).toBe(false)
  })

  it('answers a picture request as a PNG that nothing can run, and 404 for anything else', async () => {
    const installed = notes()
    const picture = (version: string, src: string) => installed.picture(version, src)
    const shown = await answerNotePicture('sesh-notes://picture/?v=1.0.30&src=images%2Fsplit-view%2Ftwo.png', picture)
    expect(shown.status).toBe(200)
    expect(shown.headers.get('content-type')).toBe('image/png')
    expect(shown.headers.get('x-content-type-options')).toBe('nosniff')
    expect(shown.headers.get('content-security-policy')).toContain("default-src 'none'")
    for (const bad of [
      'sesh-notes://picture/?v=1.0.30&src=images%2Fsplit-view%2Ffake.png',
      'sesh-notes://picture/?v=1.0.30',
      'sesh-notes://picture/?src=images%2Fsplit-view%2Ftwo.png',
      'https://example.com/?v=1.0.30&src=images%2Fsplit-view%2Ftwo.png',
      'not an address',
    ]) {
      expect((await answerNotePicture(bad, picture)).status).toBe(404)
    }
  })

  it('has something new until What’s new was opened in this version, and again after an update', async () => {
    const first = notes('1.0.30')
    const changes: boolean[] = []
    first.on('changed', (hasNew) => changes.push(hasNew))
    expect(first.hasNew()).toBe(true)
    await first.open()
    expect(first.hasNew()).toBe(false)
    expect(changes).toEqual([false])
    await first.open()
    expect(changes).toEqual([false])
    // Started again in the same version, then after an update.
    expect(notes('1.0.30').hasNew()).toBe(false)
    expect(notes('1.0.32').hasNew()).toBe(true)
  })

  it('keeps the dot when the notes could not be shown', async () => {
    source.offline = true
    const installed = notes()
    await installed.open()
    expect(installed.hasNew()).toBe(true)
  })

  it('remembers the features looked at, across a restart', async () => {
    const first = notes()
    first.markSeen('1.0.30', 'split-view.md')
    first.markSeen('1.0.30', 'split-view.md')
    first.markSeen('1.0.30', '../../x.md')
    const opened = await notes().open()
    expect(opened.state === 'shown' && opened.seen).toEqual(['1.0.30/split-view.md'])
  })
})

describe('the notes on the web', () => {
  type Answer = Awaited<ReturnType<NotesFetch>>

  const answer = (chunks: Uint8Array[], init: { ok?: boolean; length?: string } = {}): Answer => {
    const left = [...chunks]
    return {
      ok: init.ok ?? true,
      headers: { get: (name) => (name === 'content-length' ? (init.length ?? null) : null) },
      body: {
        getReader: () => ({
          read: () => Promise.resolve(left.length > 0 ? { done: false, value: left.shift() } : { done: true }),
          cancel: () => Promise.resolve(),
        }),
      },
    }
  }

  it('asks only the public repo for only the notes, with no redirects and no credentials', async () => {
    const asked: Parameters<NotesFetch>[] = []
    const web = webNotes((url, init) => {
      asked.push([url, init])
      return Promise.resolve(answer([Buffer.from('# Page')]))
    })
    expect((await web.read('1.0.30/split-view.md', 100))?.toString()).toBe('# Page')
    expect(asked[0]?.[0]).toBe(`${NOTES_RAW_BASE}1.0.30/split-view.md`)
    expect(asked[0]?.[1]).toMatchObject({ redirect: 'error', credentials: 'omit' })
    expect(await web.read('../../../README.md', 100)).toBeUndefined()
    expect(await web.read('https://example.com/a.md', 100)).toBeUndefined()
    expect(asked).toHaveLength(1)
  })

  it('drops an answer that says it is too large, or that turns out to be', async () => {
    const big = webNotes(() => Promise.resolve(answer([Buffer.from('x')], { length: '5000' })))
    expect(await big.read('index.json', 100)).toBeUndefined()
    const liar = webNotes(() => Promise.resolve(answer([Buffer.alloc(60), Buffer.alloc(60)], { length: '10' })))
    expect(await liar.read('index.json', 100)).toBeUndefined()
  })

  it('has nothing for a page that is not there, a failed request, or one that takes too long', async () => {
    expect(await webNotes(() => Promise.resolve(answer([], { ok: false }))).read('index.json', 100)).toBeUndefined()
    expect(await webNotes(() => Promise.reject(new Error('offline'))).read('index.json', 100)).toBeUndefined()
    const slow = webNotes(
      (_url, { signal }) =>
        new Promise<Answer>((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('late')))),
      20,
    )
    expect(await slow.read('index.json', 100)).toBeUndefined()
  })
})

describe('the notes in a folder', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'sesh-notes-folder-'))
    mkdirSync(path.join(dir, 'notes', '1.0.30'), { recursive: true })
    writeFileSync(path.join(dir, 'notes', '1.0.30', 'split-view.md'), '# Split view')
    writeFileSync(path.join(dir, 'secret.md'), 'secret')
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('reads a notes file, and nothing outside the folder or larger than allowed', async () => {
    const folder = folderNotes(path.join(dir, 'notes'))
    expect((await folder.read('1.0.30/split-view.md', NOTES_LIMITS.page))?.toString()).toBe('# Split view')
    expect(await folder.read('1.0.30/split-view.md', 3)).toBeUndefined()
    expect(await folder.read('../secret.md', NOTES_LIMITS.page)).toBeUndefined()
    expect(await folder.read('1.0.30/missing.md', NOTES_LIMITS.page)).toBeUndefined()
    expect(await folderNotes(path.join(dir, 'none')).read('index.json', NOTES_LIMITS.index)).toBeUndefined()
  })
})

describe('what a notes file must be', () => {
  it('knows a whole PNG by how it starts and ends', () => {
    expect(isPng(PNG)).toBe(true)
    expect(isPng(PNG.subarray(0, PNG.length - 1))).toBe(false)
    expect(isPng(Buffer.concat([PNG_START, Buffer.from('no end')]))).toBe(false)
    expect(isPng(PNG_END)).toBe(false)
    expect(isPng(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBe(false)
    expect(isPng(Buffer.alloc(0))).toBe(false)
  })

  it('takes a page only as plain text', () => {
    expect(pageText(Buffer.from('# Title\n\nText with é.'))).toBe('# Title\n\nText with é.')
    // A page may hold the replacement character itself, as a note on text can.
    expect(pageText(Buffer.from('A \uFFFD in a note'))).toBe('A \uFFFD in a note')
    expect(pageText(Buffer.from([0x23, 0x00, 0x41]))).toBeUndefined()
    expect(pageText(Buffer.from([0xff, 0xfe, 0xfd]))).toBeUndefined()
  })
})
