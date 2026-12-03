import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { PinStore } from './pin-store'

const tempDir = useTempDir()

describe('PinStore', () => {
  it('starts empty and keeps pins and their order across restarts', () => {
    const dir = tempDir()
    const store = new PinStore(dir, vi.fn())
    expect(store.folders()).toEqual([])
    expect(store.add('/work/support')).toBe(true)
    expect(store.add('/work/vault')).toBe(true)
    expect(store.add('/work/repos')).toBe(true)
    expect(store.move('/work/repos', 0)).toBe(true)
    expect(store.remove('/work/vault')).toBe(true)
    expect(new PinStore(dir, vi.fn()).folders()).toEqual(['/work/repos', '/work/support'])
  })

  it('says when a change changed nothing', () => {
    const store = new PinStore(tempDir(), vi.fn())
    store.add('/work/support')
    expect(store.add('/work/support/')).toBe(false)
    expect(store.move('/work/support', 5)).toBe(false)
    expect(store.remove('/elsewhere')).toBe(false)
  })

  it('leaves out saved entries it cannot use', () => {
    const dir = tempDir()
    writeFileSync(
      path.join(dir, 'pinned-folders.json'),
      JSON.stringify({ version: 1, folders: ['/work/a', 7, '', '/work/a/', null, '/work/b'] }),
    )
    const report = vi.fn()
    expect(new PinStore(dir, report).folders()).toEqual(['/work/a', '/work/b'])
    expect(report).not.toHaveBeenCalled()
  })

  it('reports an unreadable file and starts empty', () => {
    const dir = tempDir()
    writeFileSync(path.join(dir, 'pinned-folders.json'), '{ not json')
    const report = vi.fn()
    expect(new PinStore(dir, report).folders()).toEqual([])
    expect(report).toHaveBeenCalledWith(expect.stringContaining('Your pinned folders could not be read'))
  })

  it('never overwrites pins saved by a newer sesh', () => {
    const dir = tempDir()
    const file = path.join(dir, 'pinned-folders.json')
    const newer = JSON.stringify({ version: 2, folders: ['/work/a'], groups: [] })
    writeFileSync(file, newer)
    const store = new PinStore(dir, vi.fn())
    expect(store.folders()).toEqual([])
    store.add('/work/b')
    expect(readFileSync(file, 'utf8')).toBe(newer)
  })

  it('keeps pinned conversations, once each, across restarts', () => {
    const dir = tempDir()
    const store = new PinStore(dir, vi.fn())
    expect(store.conversations()).toEqual([])
    expect(store.addConversation({ conversationId: 'c1', folder: '/work/api' })).toBe(true)
    expect(store.addConversation({ conversationId: 'c2', folder: '/work/web' })).toBe(true)
    expect(store.addConversation({ conversationId: 'c1', folder: '/work/other' })).toBe(false)
    expect(store.removeConversation('c2')).toBe(true)
    expect(store.removeConversation('c2')).toBe(false)
    expect(new PinStore(dir, vi.fn()).conversations()).toEqual([{ conversationId: 'c1', folder: '/work/api' }])
  })

  it('leaves out saved conversation pins it cannot use', () => {
    const dir = tempDir()
    writeFileSync(
      path.join(dir, 'pinned-conversations.json'),
      JSON.stringify({
        version: 1,
        conversations: [
          { conversationId: 'c1', folder: '/work/api' },
          { conversationId: 'c1', folder: '/work/again' },
          { conversationId: '', folder: '/work/x' },
          { conversationId: 'c2', folder: ' ' },
          'c3',
        ],
      }),
    )
    expect(new PinStore(dir, vi.fn()).conversations()).toEqual([{ conversationId: 'c1', folder: '/work/api' }])
  })
})
