import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { VersionedStore } from './versioned-store'

const tempDir = useTempDir()

function makeStore(dir: string, report = vi.fn()) {
  return new VersionedStore<number[]>(
    {
      path: path.join(dir, 'numbers.json'),
      what: 'Your numbers',
      version: 1,
      field: 'numbers',
      parse: (saved) => (Array.isArray(saved) ? saved.filter((n): n is number => typeof n === 'number') : undefined),
      initial: () => [],
    },
    report,
  )
}

describe('VersionedStore', () => {
  it('starts with the initial value and keeps changes across restarts', () => {
    const dir = tempDir()
    const store = makeStore(dir)
    expect(store.value).toEqual([])
    expect(store.set([1, 2])).toBe(true)
    expect(JSON.parse(readFileSync(path.join(dir, 'numbers.json'), 'utf8'))).toEqual({ version: 1, numbers: [1, 2] })
    expect(makeStore(dir).value).toEqual([1, 2])
  })

  it('writes nothing when the value did not change', () => {
    const dir = tempDir()
    const store = makeStore(dir)
    store.set([1])
    writeFileSync(path.join(dir, 'numbers.json'), JSON.stringify({ version: 1, numbers: [1], marker: true }))
    expect(store.set([1])).toBe(false)
    expect(readFileSync(path.join(dir, 'numbers.json'), 'utf8')).toContain('marker')
  })

  it('reports a value it cannot use and starts from the initial value', () => {
    const dir = tempDir()
    writeFileSync(path.join(dir, 'numbers.json'), JSON.stringify({ version: 1, numbers: 'many' }))
    const report = vi.fn()
    expect(makeStore(dir, report).value).toEqual([])
    expect(report).toHaveBeenCalledWith(expect.stringContaining('Your numbers could not be read'))
  })

  it('saves a change made with a delay once changes pause, or when flushed', () => {
    vi.useFakeTimers()
    try {
      const dir = tempDir()
      const store = makeStore(dir)
      store.set([1], 500)
      store.set([1, 2], 500)
      expect(makeStore(dir).value).toEqual([])
      vi.advanceTimersByTime(500)
      expect(makeStore(dir).value).toEqual([1, 2])
      store.set([3], 500)
      store.flush()
      expect(makeStore(dir).value).toEqual([3])
    } finally {
      vi.useRealTimers()
    }
  })
})
