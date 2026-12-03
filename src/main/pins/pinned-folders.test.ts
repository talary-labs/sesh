import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Pin } from '../../shared/pins'
import { useTempDir } from '../test/temp-dir'
import { PinStore } from './pin-store'
import { PinnedFolders } from './pinned-folders'

const tempDir = useTempDir()

/** Pinned folders over a temp store, with a stand-in check that finds the folders in `present`. */
function makePins(present: Set<string>) {
  const isFolder = vi.fn((folder: string) => Promise.resolve(present.has(folder)))
  const pins = new PinnedFolders({ store: new PinStore(tempDir(), vi.fn()), isFolder, checkEveryMs: 1000 })
  const changes: Pin[][] = []
  pins.on('changed', (list) => changes.push(list))
  return { pins, isFolder, changes }
}

describe('PinnedFolders', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('pins at the end, once per folder, and checks a new pin at once', async () => {
    const { pins, changes } = makePins(new Set(['/work/a']))
    expect(pins.add('/work/a')).toEqual({ outcome: 'pinned' })
    expect(pins.add('/work/b')).toEqual({ outcome: 'pinned' })
    expect(pins.add('/work/a/')).toEqual({ outcome: 'already-pinned' })
    await vi.waitFor(() =>
      expect(pins.list()).toEqual([
        { folder: '/work/a', missing: false },
        { folder: '/work/b', missing: true },
      ]),
    )
    expect(changes).toHaveLength(3)
  })

  it('marks a missing folder and clears the mark when it is back, keeping the pin', async () => {
    const present = new Set(['/work/a', '/work/b'])
    const { pins, changes } = makePins(present)
    pins.add('/work/a')
    pins.add('/work/b')
    await pins.check()
    const before = changes.length

    present.delete('/work/b')
    await pins.check()
    expect(pins.list()).toEqual([
      { folder: '/work/a', missing: false },
      { folder: '/work/b', missing: true },
    ])
    await pins.check()
    expect(changes).toHaveLength(before + 1)

    present.add('/work/b')
    await pins.check()
    expect(pins.list().every((pin) => !pin.missing)).toBe(true)
    expect(changes).toHaveLength(before + 2)
  })

  it('checks every few seconds once started, never two checks of one folder at once', async () => {
    vi.useFakeTimers()
    const release = new Map<string, () => void>()
    const isFolder = vi.fn(
      (folder: string) => new Promise<boolean>((resolve) => release.set(folder, () => resolve(true))),
    )
    const pins = new PinnedFolders({ store: new PinStore(tempDir(), vi.fn()), isFolder, checkEveryMs: 1000 })
    pins.add('/work/slow')
    pins.add('/work/slow') // already pinned: no second check
    expect(isFolder).toHaveBeenCalledTimes(1)
    pins.start()
    await vi.advanceTimersByTimeAsync(5000)
    expect(isFolder).toHaveBeenCalledTimes(1)
    release.get('/work/slow')?.()
    await vi.advanceTimersByTimeAsync(1000)
    expect(isFolder).toHaveBeenCalledTimes(2)
    pins.stop()
    release.get('/work/slow')?.()
    await vi.advanceTimersByTimeAsync(5000)
    expect(isFolder).toHaveBeenCalledTimes(2)
  })

  it('applies each answer as it comes, so a hung drive delays only its own pin', async () => {
    vi.useFakeTimers()
    const present = new Set(['/work/local'])
    const isFolder = vi.fn((folder: string) =>
      folder === '/net/share' ? new Promise<boolean>(() => undefined) : Promise.resolve(present.has(folder)),
    )
    const pins = new PinnedFolders({
      store: new PinStore(tempDir(), vi.fn()),
      isFolder,
      checkEveryMs: 1000,
      slowAfterMs: 10_000,
    })
    pins.add('/net/share')
    pins.add('/work/local')
    pins.start()
    present.delete('/work/local')
    await vi.advanceTimersByTimeAsync(1000)
    expect(pins.list()).toEqual([
      { folder: '/net/share', missing: false },
      { folder: '/work/local', missing: true },
    ])
    // A check that does not answer for a long time counts as missing.
    await vi.advanceTimersByTimeAsync(10_000)
    expect(pins.list()[0]).toEqual({ folder: '/net/share', missing: true })
    pins.stop()
  })

  it('marks a pin missing at once when asked, until a check finds it', async () => {
    const { pins } = makePins(new Set(['/work/a']))
    pins.add('/work/a')
    await pins.check()
    pins.markMissing('/work/a/')
    expect(pins.list()).toEqual([{ folder: '/work/a', missing: true }])
    await pins.check()
    expect(pins.list()).toEqual([{ folder: '/work/a', missing: false }])
    pins.markMissing('/work/not-pinned')
    expect(pins.list()).toHaveLength(1)
  })

  it('removes and moves pins, and forgets the mark of a removed pin', async () => {
    const { pins } = makePins(new Set(['/work/a', '/work/c']))
    for (const folder of ['/work/a', '/work/b', '/work/c']) pins.add(folder)
    await pins.check()
    pins.move('/work/c', 0)
    pins.remove('/work/b')
    expect(pins.list()).toEqual([
      { folder: '/work/c', missing: false },
      { folder: '/work/a', missing: false },
    ])
  })

  it('finds real folders with the default check', async () => {
    const dir = tempDir()
    const folder = path.join(dir, 'vault')
    mkdirSync(folder)
    const pins = new PinnedFolders({ store: new PinStore(dir, vi.fn()) })
    pins.add(folder)
    pins.add(path.join(dir, 'pinned-folders.json'))
    await pins.check()
    expect(pins.list().map((pin) => pin.missing)).toEqual([false, true])
    rmSync(folder, { recursive: true })
    await pins.check()
    expect(pins.list().map((pin) => pin.missing)).toEqual([true, true])
  })

  it('lists a pinned conversation under its pinned folder, or under its folder alone after the pinned folders', async () => {
    const { pins, changes } = makePins(new Set(['/work/a', '/work/b']))
    pins.add('/work/a')
    expect(pins.addConversation({ conversationId: 'c1', folder: '/work/b' })).toEqual({ outcome: 'pinned' })
    expect(pins.addConversation({ conversationId: 'c2', folder: '/work/a/' })).toEqual({ outcome: 'pinned' })
    expect(pins.addConversation({ conversationId: 'c1', folder: '/work/b' })).toEqual({ outcome: 'already-pinned' })
    await vi.waitFor(() =>
      expect(pins.list()).toEqual([
        { folder: '/work/a', missing: false, conversationIds: ['c2'] },
        { folder: '/work/b', missing: false, conversationIds: ['c1'], onlyConversations: true },
      ]),
    )
    expect(changes.length).toBeGreaterThanOrEqual(3)
  })

  it('takes a folder out of Pinned with its last pinned conversation, unless the folder itself is pinned', () => {
    const { pins } = makePins(new Set())
    pins.add('/work/a')
    pins.addConversation({ conversationId: 'c1', folder: '/work/a' })
    pins.addConversation({ conversationId: 'c2', folder: '/work/b' })
    pins.addConversation({ conversationId: 'c3', folder: '/work/b' })
    pins.removeConversation('c1')
    pins.removeConversation('c2')
    expect(pins.list().map(({ folder, conversationIds }) => [folder, conversationIds])).toEqual([
      ['/work/a', undefined],
      ['/work/b', ['c3']],
    ])
    pins.removeConversation('c3')
    expect(pins.list().map(({ folder }) => folder)).toEqual(['/work/a'])

    // Unpinning a folder keeps it while a conversation in it is pinned.
    pins.addConversation({ conversationId: 'c4', folder: '/work/a' })
    pins.remove('/work/a')
    expect(pins.list()).toEqual([
      expect.objectContaining({ folder: '/work/a', conversationIds: ['c4'], onlyConversations: true }),
    ])
  })

  it('forgets a missing mark once the last conversation pinned in that folder is unpinned', async () => {
    const { pins } = makePins(new Set())
    pins.addConversation({ conversationId: 'c1', folder: '/gone' })
    await vi.waitFor(() => expect(pins.list()[0]?.missing).toBe(true))
    pins.removeConversation('c1')
    pins.add('/gone')
    expect(pins.list()).toEqual([{ folder: '/gone', missing: false }])
  })

  it('checks the folders of pinned conversations too', async () => {
    const { pins, isFolder } = makePins(new Set())
    pins.addConversation({ conversationId: 'c1', folder: '/gone' })
    await vi.waitFor(() => expect(pins.list()[0]?.missing).toBe(true))
    expect(isFolder).toHaveBeenCalledWith('/gone')
  })
})
