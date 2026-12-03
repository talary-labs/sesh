import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { cachedWorktreeCheck, isWorktree } from './worktree'

const tempDir = useTempDir()

describe('isWorktree', () => {
  it('says no for a plain folder', async () => {
    expect(await isWorktree(tempDir())).toBe(false)
  })

  it("says no for a repo's own checkout", async () => {
    const repo = tempDir()
    mkdirSync(path.join(repo, '.git'))
    expect(await isWorktree(repo)).toBe(false)
  })

  it('says yes for a worktree, with an absolute or relative gitdir', async () => {
    const root = tempDir()
    const absolute = path.join(root, 'feature')
    const relative = path.join(root, 'fix')
    mkdirSync(absolute)
    mkdirSync(relative)
    writeFileSync(path.join(absolute, '.git'), `gitdir: ${path.join(root, 'repo', '.git', 'worktrees', 'feature')}\n`)
    writeFileSync(path.join(relative, '.git'), 'gitdir: ../repo/.git/worktrees/fix\n')
    expect(await isWorktree(absolute)).toBe(true)
    expect(await isWorktree(relative)).toBe(true)
  })

  it('says no for a submodule, whose gitdir is not under worktrees', async () => {
    const sub = tempDir()
    writeFileSync(path.join(sub, '.git'), 'gitdir: ../.git/modules/sub\n')
    expect(await isWorktree(sub)).toBe(false)
  })

  it('says no for a folder that cannot be read or does not exist', async () => {
    const root = tempDir()
    expect(await isWorktree(path.join(root, 'gone'))).toBe(false)
    expect(await isWorktree('\0bad')).toBe(false)
  })

  it('says no when the .git file has no gitdir line', async () => {
    const odd = tempDir()
    writeFileSync(path.join(odd, '.git'), 'not git\n')
    expect(await isWorktree(odd)).toBe(false)
  })
})

describe('cachedWorktreeCheck', () => {
  it('answers plain until a folder is checked, checks each folder once, and says when one is a worktree', async () => {
    const check = vi.fn((folder: string) => Promise.resolve(folder === '/w/tree'))
    const onWorktree = vi.fn()
    const cached = cachedWorktreeCheck(onWorktree, check)
    expect([cached('/w/tree'), cached('/w/plain'), cached('/w/tree')]).toEqual([false, false, false])
    await vi.waitFor(() => expect(onWorktree).toHaveBeenCalledTimes(1))
    expect([cached('/w/tree'), cached('/w/plain')]).toEqual([true, false])
    expect(check).toHaveBeenCalledTimes(2)
  })

  it('checks one folder at a time, so a folder that never answers holds up only the folders after it', async () => {
    let finishSlow = (_worktree: boolean): void => undefined
    const check = vi.fn((folder: string) =>
      folder === '/slow' ? new Promise<boolean>((resolve) => (finishSlow = resolve)) : Promise.resolve(true),
    )
    const cached = cachedWorktreeCheck(vi.fn(), check)
    cached('/slow')
    cached('/tree')
    await Promise.resolve()
    expect(check).toHaveBeenCalledTimes(1)
    finishSlow(false)
    await vi.waitFor(() => expect(cached('/tree')).toBe(true))
    expect(cached('/slow')).toBe(false)
  })
})
