import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { WatchWithFallback } from './watch'

const tempDir = useTempDir()
const watchers: WatchWithFallback[] = []
afterEach(() => {
  for (const watcher of watchers.splice(0)) watcher.stop()
})

function watcherOf(dir: string, pollMs = 60_000): WatchWithFallback {
  const watcher = new WatchWithFallback(dir, { debounceMs: 20, pollMs })
  watchers.push(watcher)
  return watcher
}

describe('WatchWithFallback', () => {
  it('calls the listener when a file in the folder changes', async () => {
    const dir = path.join(tempDir(), 'sessions')
    mkdirSync(dir)
    const listener = vi.fn()
    watcherOf(dir).start(listener)
    writeFileSync(path.join(dir, '1.json'), '{}')
    await vi.waitFor(() => expect(listener).toHaveBeenCalled())
  })

  it('picks up a folder that did not exist yet', async () => {
    const dir = path.join(tempDir(), 'sessions')
    const listener = vi.fn()
    watcherOf(dir, 50).start(listener)
    mkdirSync(dir)
    await vi.waitFor(() => expect(listener).toHaveBeenCalled())
  })

  it('calls nothing once stopped', async () => {
    const dir = path.join(tempDir(), 'sessions')
    mkdirSync(dir)
    const listener = vi.fn()
    const watcher = watcherOf(dir, 50)
    watcher.start(listener)
    expect(watcher.watching).toBe(true)
    watcher.stop()
    expect(watcher.watching).toBe(false)
    writeFileSync(path.join(dir, '1.json'), '{}')
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(listener).not.toHaveBeenCalled()
  })
})
