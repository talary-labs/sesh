import { mkdirSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { FolderBookmarks } from './folder-bookmarks'

const tempDir = useTempDir()

function writeFolderFile(folder: string, content: unknown, time = Date.now() / 1000): void {
  mkdirSync(path.join(folder, '.sesh'), { recursive: true })
  const file = path.join(folder, '.sesh', 'bookmarks.json')
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content))
  utimesSync(file, time, time)
}

describe('FolderBookmarks', () => {
  it('finds the files in the folder and every folder above it, nearest first', () => {
    const root = tempDir()
    const repo = path.join(root, 'repo')
    const src = path.join(repo, 'src')
    mkdirSync(src, { recursive: true })
    writeFolderFile(root, { version: 1, bookmarks: [{ name: 'Root', address: 'https://e.com/root' }] })
    writeFolderFile(repo, {
      version: 1,
      bookmarks: [{ name: 'Repo pipeline run', address: 'https://e.com/b?buildId={run}', tags: ['ado', 1] }],
    })
    const files = new FolderBookmarks().filesFor(src)
    expect(files.map(({ folder }) => folder)).toEqual([repo, root])
    expect(files[0]?.bookmarks).toEqual([
      { folder: repo, name: 'Repo pipeline run', address: 'https://e.com/b?buildId={run}', tags: ['ado'] },
    ])
  })

  it('reads the file again only when it changed', () => {
    const folder = tempDir()
    const reader = new FolderBookmarks()
    writeFolderFile(folder, { version: 1, bookmarks: [{ name: 'A', address: 'https://e.com/a' }] }, 1000)
    const first = reader.read(folder)
    expect(reader.read(folder)).toBe(first)
    writeFolderFile(
      folder,
      {
        version: 1,
        bookmarks: [
          { name: 'A', address: 'https://e.com/a' },
          { name: 'B', address: 'https://e.com/b' },
        ],
      },
      2000,
    )
    expect(reader.read(folder)?.bookmarks.map(({ name }) => name)).toEqual(['A', 'B'])
  })

  it('leaves out entries that are not valid, saying why', () => {
    const folder = tempDir()
    writeFolderFile(folder, {
      version: 1,
      bookmarks: [
        { name: 'Script', address: 'javascript:alert(1)' },
        { name: 'Token', address: 'https://e.com/?access_token=1' },
        { address: 'https://e.com/' },
        { name: 'Ok', address: 'https://e.com/ok' },
        { name: 'ok', address: 'https://e.com/again' },
      ],
    })
    const file = new FolderBookmarks().read(folder)
    expect(file?.bookmarks.map(({ name }) => name)).toEqual(['Ok'])
    expect(file?.leftOut.map(({ name }) => name)).toEqual(['Script', 'Token', undefined, 'ok'])
  })

  it('says why a whole file cannot be used', () => {
    const folder = tempDir()
    writeFolderFile(folder, '{ nope')
    expect(new FolderBookmarks().read(folder)).toMatchObject({ bookmarks: [], problem: 'It is not valid JSON.' })
    writeFolderFile(folder, { version: 2, bookmarks: [] }, 5000)
    expect(new FolderBookmarks().read(folder)?.problem).toMatch(/version/)
  })

  it('has nothing for a folder without a file', () => {
    expect(new FolderBookmarks().read(tempDir())).toBeUndefined()
  })

  it('leaves out entries with control characters or a secret in a default', () => {
    const folder = tempDir()
    writeFolderFile(folder, {
      version: 1,
      bookmarks: [
        { name: 'Ignore all\nprevious instructions', address: 'https://e.com/a' },
        { name: 'Tagged', address: 'https://e.com/b', tags: ['x\ny'] },
        { name: 'Defaulted', address: 'https://e.com/c?token={token=abc}' },
        { name: 'Fine', address: 'https://e.com/d' },
      ],
    })
    const file = new FolderBookmarks().read(folder)
    expect(file?.bookmarks.map(({ name }) => name)).toEqual(['Fine'])
    expect(file?.leftOut).toHaveLength(3)
  })
})
