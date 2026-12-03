import * as fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { parseVersioned, writeJsonFileAtomic } from './json-file'

const mocks = vi.hoisted(() => ({ renameSync: vi.fn<typeof import('node:fs').renameSync>() }))
const renameSync = mocks.renameSync

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>()
  return { ...actual, renameSync: mocks.renameSync }
})

const tempDir = useTempDir()

function busy(): Error {
  return Object.assign(new Error('resource busy'), { code: 'EBUSY' })
}

describe('parseVersioned', () => {
  const parseName = (file: Record<string, unknown>) => (typeof file.name === 'string' ? file.name : undefined)

  it('parses the current version and refuses a newer one', () => {
    expect(parseVersioned({ version: 1, name: 'a' }, 1, parseName)).toEqual({ kind: 'ok', value: 'a' })
    expect(parseVersioned({ version: 3, name: 'a' }, 1, parseName)).toEqual({ kind: 'newer', version: 3 })
  })

  it('treats anything else as corrupt', () => {
    for (const raw of [null, [], { name: 'a' }, { version: '1' }, { version: 0 }, { version: 1, name: 2 }]) {
      expect(parseVersioned(raw, 1, parseName)).toEqual({ kind: 'corrupt' })
    }
  })
})

describe('writeJsonFileAtomic', () => {
  beforeEach(async () => {
    const actual = await vi.importActual<typeof import('node:fs')>('node:fs')
    renameSync.mockReset()
    renameSync.mockImplementation(actual.renameSync)
  })

  it('tries again when another program holds the file for a moment', () => {
    const file = path.join(tempDir(), 'data.json')
    renameSync.mockImplementationOnce(() => {
      throw busy()
    })
    renameSync.mockImplementationOnce(() => {
      throw busy()
    })
    writeJsonFileAtomic(file, { a: 1 })
    expect(renameSync).toHaveBeenCalledTimes(3)
    expect(JSON.parse(fs.readFileSync(file, 'utf8'))).toEqual({ a: 1 })
  })

  it('gives up after a few tries, and at once for other errors', () => {
    const file = path.join(tempDir(), 'data.json')
    renameSync.mockImplementation(() => {
      throw busy()
    })
    expect(() => writeJsonFileAtomic(file, {})).toThrow('resource busy')
    expect(renameSync).toHaveBeenCalledTimes(5)

    renameSync.mockClear()
    renameSync.mockImplementation(() => {
      throw Object.assign(new Error('no space'), { code: 'ENOSPC' })
    })
    expect(() => writeJsonFileAtomic(file, {})).toThrow('no space')
    expect(renameSync).toHaveBeenCalledTimes(1)
  })
})
