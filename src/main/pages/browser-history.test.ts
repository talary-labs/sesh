import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  truncateSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it, vi } from 'vitest'
import { writeHistoryFile } from '../test/history-file'
import { useTempDir } from '../test/temp-dir'
import { BrowserHistory, MAX_HISTORY_BYTES } from './browser-history'

const tempDir = useTempDir()
const NOW = Date.UTC(2026, 10, 20, 12)

function setup(now = { at: NOW }) {
  const dataDir = path.join(tempDir(), 'edge')
  const tempRoot = mkdirs(path.join(tempDir(), 'temp'))
  const history = new BrowserHistory({
    tempRoot,
    places: { platform: 'win32', env: { SESH_BROWSER_DATA: `edge=${dataDir}` }, home: tempDir() },
    now: () => now.at,
  })
  return { dataDir, tempRoot, history, now }
}

function mkdirs(dir: string): string {
  mkdirSync(dir, { recursive: true })
  return dir
}

describe('BrowserHistory', () => {
  it('reads the visits of the profile a new window opens in, the last visited first', async () => {
    const { dataDir, history } = setup()
    writeFileSync(path.join(mkdirs(dataDir), 'Local State'), JSON.stringify({ profile: { last_used: 'Profile 2' } }))
    writeHistoryFile(path.join(dataDir, 'Default'), [{ address: 'https://other.example.com/', visitedAt: NOW }])
    writeHistoryFile(path.join(dataDir, 'Profile 2'), [
      { address: 'https://docs.example.com/guide', title: 'Guide', visits: 12, typed: 2, visitedAt: NOW - 5000 },
      { address: 'https://tracker.example.com/t/1', title: 'Ticket 1', visitedAt: NOW - 1000, hidden: true },
    ])
    expect(await history.read('edge')).toEqual({
      browser: 'edge',
      rows: [
        {
          address: 'https://tracker.example.com/t/1',
          title: 'Ticket 1',
          visits: 1,
          typed: 0,
          visitedAt: NOW - 1000,
          hidden: true,
        },
        {
          address: 'https://docs.example.com/guide',
          title: 'Guide',
          visits: 12,
          typed: 2,
          visitedAt: NOW - 5000,
          hidden: false,
        },
      ],
    })
  })

  it('reads while the browser holds the file open, and leaves the file and no copy behind', async () => {
    const { dataDir, tempRoot, history } = setup()
    const file = writeHistoryFile(path.join(dataDir, 'Default'), [
      { address: 'https://docs.example.com/', visitedAt: NOW },
    ])
    const held = new DatabaseSync(file)
    held.exec('BEGIN EXCLUSIVE')
    try {
      expect((await history.read('edge')).rows).toHaveLength(1)
    } finally {
      held.exec('ROLLBACK')
      held.close()
    }
    expect(existsSync(file)).toBe(true)
    expect(readdirSync(tempRoot)).toEqual([])
  })

  it('does not block while it reads, and a second request shares the read that runs', async () => {
    const { dataDir, tempRoot, history } = setup()
    writeHistoryFile(path.join(dataDir, 'Default'), [{ address: 'https://docs.example.com/', visitedAt: NOW }])
    const first = history.read('edge')
    const second = history.read('edge')
    // Nothing was read yet when the calls came back: the work is on another thread.
    let done = false
    void first.then(() => (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    const [a, b] = await Promise.all([first, second])
    expect(a).toBe(b)
    expect(a.rows).toHaveLength(1)
    expect(readdirSync(tempRoot)).toEqual([])
  })

  it('does not read again within half a minute, and reads again after it when the file changed', async () => {
    const { dataDir, history, now } = setup()
    const profile = path.join(dataDir, 'Default')
    writeHistoryFile(profile, [{ address: 'https://docs.example.com/', visitedAt: NOW }])
    expect((await history.read('edge')).rows).toHaveLength(1)
    writeHistoryFile(profile, [
      { address: 'https://docs.example.com/', visitedAt: NOW },
      { address: 'https://docs.example.com/'.padEnd(5000, 'a'), visitedAt: NOW },
    ])
    now.at += 10_000
    expect((await history.read('edge')).rows).toHaveLength(1)
    now.at += 30_000
    expect((await history.read('edge')).rows).toHaveLength(2)
  })

  it('says so when there is no history file, and when it is no database', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { dataDir, tempRoot, history } = setup()
    expect(await history.read('edge')).toEqual({
      browser: 'edge',
      rows: [],
      problem: 'Microsoft Edge has no history in this profile yet.',
    })
    writeFileSync(path.join(mkdirs(path.join(dataDir, 'Default')), 'History'), 'not a database')
    expect(await history.read('edge')).toEqual({
      browser: 'edge',
      rows: [],
      problem: "Microsoft Edge's history could not be read just now.",
    })
    expect(readdirSync(tempRoot)).toEqual([])
    warn.mockRestore()
  })

  it('does not keep a failed read: the next request reads again, even when the file looks the same', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { dataDir, history } = setup()
    const profile = mkdirs(path.join(dataDir, 'Default'))
    const file = path.join(profile, 'History')
    const good = writeHistoryFile(path.join(tempDir(), 'good'), [
      { address: 'https://docs.example.com/', visitedAt: NOW },
    ])
    const { size } = statSync(good)
    // A broken file of the same size and time as the good one that replaces it.
    writeFileSync(file, Buffer.alloc(size, 1))
    utimesSync(file, 5000, 5000)
    expect((await history.read('edge')).problem).toMatch(/could not be read just now/)
    copyFileSync(good, file)
    utimesSync(file, 5000, 5000)
    expect(await history.read('edge')).toMatchObject({ rows: [{ address: 'https://docs.example.com/' }] })
    warn.mockRestore()
  })

  it('does not copy a history larger than 200 MB, and says it is too large', async () => {
    const { dataDir, tempRoot, history } = setup()
    const file = path.join(mkdirs(path.join(dataDir, 'Default')), 'History')
    writeFileSync(file, '')
    truncateSync(file, MAX_HISTORY_BYTES + 1)
    expect(MAX_HISTORY_BYTES).toBe(200 * 1024 * 1024)
    expect(await history.read('edge')).toEqual({
      browser: 'edge',
      rows: [],
      problem: "Microsoft Edge's history is too large to read.",
    })
    expect(readdirSync(tempRoot)).toEqual([])
  })

  it('deletes copies that an earlier run left behind, in the new place and the old one, and nothing else', () => {
    const { tempRoot } = setup()
    const oldWorkDir = mkdirs(path.join(tempDir(), 'old'))
    writeFileSync(path.join(oldWorkDir, 'history-123-456.tmp'), 'left')
    writeFileSync(path.join(oldWorkDir, 'other.txt'), 'kept')
    const left = mkdirs(path.join(tempRoot, 'sesh-history-0123456789abcdef'))
    writeFileSync(path.join(left, 'History'), 'left')
    utimesSync(left, new Date(Date.now() - 3_600_000), new Date(Date.now() - 3_600_000))
    // One a sesh that runs now may be reading, and a folder that is not sesh's.
    mkdirs(path.join(tempRoot, 'sesh-history-fedcba9876543210'))
    mkdirs(path.join(tempRoot, 'something-else'))
    new BrowserHistory({ tempRoot, oldWorkDir })
    expect(readdirSync(oldWorkDir)).toEqual(['other.txt'])
    expect(readdirSync(tempRoot).sort()).toEqual(['sesh-history-fedcba9876543210', 'something-else'])
  })
})
