import { mkdirSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { browserUserDataDir } from '../web/find-browser'
import { Favourites, flattenRoots } from './favourites'

const tempDir = useTempDir()

const tree = {
  roots: {
    bookmark_bar: {
      type: 'folder',
      name: 'Favorites bar',
      children: [
        { type: 'url', name: 'Release dashboard', url: 'https://release.example.com/' },
        {
          type: 'folder',
          name: 'Monitoring',
          children: [
            { type: 'url', name: 'Grafana board', url: 'https://grafana.example.com/d/1' },
            { type: 'url', name: 'Local file', url: 'file:///c:/x.html' },
          ],
        },
      ],
    },
    other: { type: 'folder', children: [{ type: 'url', name: '', url: 'https://other.example.com/' }] },
    synced: { type: 'folder', children: [] },
  },
}

function writeProfile(dataDir: string, profile: string, content: unknown): void {
  mkdirSync(path.join(dataDir, profile), { recursive: true })
  writeFileSync(path.join(dataDir, profile, 'Bookmarks'), JSON.stringify(content))
}

describe('flattenRoots', () => {
  it('lists web addresses with their folders, named as each browser names its roots', () => {
    expect(flattenRoots(tree.roots, true)).toEqual([
      { name: 'Release dashboard', address: 'https://release.example.com/', folderPath: 'Favourites bar' },
      { name: 'Grafana board', address: 'https://grafana.example.com/d/1', folderPath: 'Favourites bar / Monitoring' },
      { name: 'https://other.example.com/', address: 'https://other.example.com/', folderPath: 'Other favourites' },
    ])
    expect(flattenRoots(tree.roots, false)[0]?.folderPath).toBe('Bookmarks bar')
  })
})

describe('Favourites', () => {
  it("reads the last used profile's favourites", () => {
    const dataDir = tempDir()
    writeFileSync(path.join(dataDir, 'Local State'), JSON.stringify({ profile: { last_used: 'Profile 1' } }))
    writeProfile(dataDir, 'Profile 1', tree)
    writeProfile(dataDir, 'Default', { roots: {} })
    const read = new Favourites({ platform: process.platform, env: { SESH_BROWSER_DATA: `edge=${dataDir}` } }).read(
      'edge',
    )
    expect(read.profile).toBe('Profile 1')
    expect(read.items.map(({ name }) => name)).toContain('Grafana board')
  })

  it('uses Default without Local State, and Opera keeps its one profile in its data folder', () => {
    const edge = tempDir()
    writeProfile(edge, 'Default', tree)
    const opera = path.join(edge, 'opera')
    writeProfile(opera, '', tree)
    const favourites = new Favourites({
      platform: process.platform,
      env: { SESH_BROWSER_DATA: `edge=${edge};opera=${opera}` },
    })
    expect(favourites.read('edge').profile).toBe('Default')
    expect(favourites.read('opera').items).toHaveLength(3)
  })

  it('reads again only when the file changed', () => {
    const dataDir = tempDir()
    writeProfile(dataDir, 'Default', tree)
    const file = path.join(dataDir, 'Default', 'Bookmarks')
    utimesSync(file, 1000, 1000)
    const favourites = new Favourites({ platform: process.platform, env: { SESH_BROWSER_DATA: `chrome=${dataDir}` } })
    const first = favourites.read('chrome')
    expect(favourites.read('chrome')).toBe(first)
    writeProfile(dataDir, 'Default', { roots: {} })
    utimesSync(file, 2000, 2000)
    expect(favourites.read('chrome').items).toEqual([])
  })

  it('says in one line when there are none or they cannot be read', () => {
    const dataDir = tempDir()
    const favourites = new Favourites({ platform: process.platform, env: { SESH_BROWSER_DATA: `edge=${dataDir}` } })
    expect(favourites.read('edge').problem).toBe('Microsoft Edge has no favourites in profile Default.')
    mkdirSync(path.join(dataDir, 'Default'))
    writeFileSync(path.join(dataDir, 'Default', 'Bookmarks'), '{ nope')
    expect(favourites.read('edge').problem).toBe(
      'Microsoft Edge favourites could not be read: the file is not valid JSON.',
    )
  })

  it('finds the user data folder on Windows and Linux', () => {
    expect(browserUserDataDir('chrome', { platform: 'win32', env: { LOCALAPPDATA: 'C:\\L' } })).toBe(
      'C:\\L\\Google\\Chrome\\User Data',
    )
    expect(browserUserDataDir('opera', { platform: 'win32', env: { APPDATA: 'C:\\R' } })).toBe(
      'C:\\R\\Opera Software\\Opera Stable',
    )
    expect(browserUserDataDir('brave', { platform: 'linux', env: {}, home: '/home/me' })).toBe(
      '/home/me/.config/BraveSoftware/Brave-Browser',
    )
  })
})
