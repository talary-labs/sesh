import { describe, expect, it } from 'vitest'
import { browserOfProgram, browserProfileNames, findBrowser } from './find-browser'

const windowsEnv = {
  'ProgramFiles(x86)': 'C:\\Program Files (x86)',
  ProgramFiles: 'C:\\Program Files',
  LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local',
  APPDATA: 'C:\\Users\\me\\AppData\\Roaming',
}

describe('findBrowser', () => {
  it('looks under Program Files (x86), then Program Files, then the local app data on Windows', () => {
    const asked: string[] = []
    const found = findBrowser('edge', {
      platform: 'win32',
      env: windowsEnv,
      isFile: (file) => {
        asked.push(file)
        return file.startsWith('C:\\Users')
      },
    })
    expect(asked).toEqual([
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      'C:\\Users\\me\\AppData\\Local\\Microsoft\\Edge\\Application\\msedge.exe',
    ])
    expect(found).toBe('C:\\Users\\me\\AppData\\Local\\Microsoft\\Edge\\Application\\msedge.exe')
  })

  it("takes Windows' App Paths list first, when the program it names exists", () => {
    const appPath = (exe: string): string | undefined =>
      exe === 'chrome.exe' ? 'D:\\Apps\\Chrome\\chrome.exe' : undefined
    expect(findBrowser('chrome', { platform: 'win32', env: windowsEnv, appPath, isFile: () => true })).toBe(
      'D:\\Apps\\Chrome\\chrome.exe',
    )
    expect(
      findBrowser('chrome', { platform: 'win32', env: windowsEnv, appPath, isFile: (file) => !file.startsWith('D:') }),
    ).toBe('C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe')
  })

  it("knows each browser's install folder", () => {
    const at = (file: string) => (candidate: string) => candidate === file
    const local = 'C:\\Users\\me\\AppData\\Local'
    expect(
      findBrowser('brave', {
        platform: 'win32',
        env: windowsEnv,
        isFile: at(`${local}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe`),
      }),
    ).toBeDefined()
    expect(
      findBrowser('vivaldi', {
        platform: 'win32',
        env: windowsEnv,
        isFile: at(`${local}\\Vivaldi\\Application\\vivaldi.exe`),
      }),
    ).toBeDefined()
    expect(
      findBrowser('opera', {
        platform: 'win32',
        env: windowsEnv,
        isFile: at(`${local}\\Programs\\Opera\\launcher.exe`),
      }),
    ).toBe(`${local}\\Programs\\Opera\\launcher.exe`)
  })

  it('looks for the Linux names on PATH, stable first', () => {
    const env = { PATH: '/usr/local/bin:/usr/bin' }
    expect(findBrowser('edge', { platform: 'linux', env, isFile: (file) => file === '/usr/bin/microsoft-edge' })).toBe(
      '/usr/bin/microsoft-edge',
    )
    expect(findBrowser('chrome', { platform: 'linux', env, isFile: (file) => file.endsWith('chrome-stable') })).toBe(
      '/usr/local/bin/google-chrome-stable',
    )
  })

  it('uses SESH_EDGE_PATH and SESH_BROWSER_PATHS instead of searching', () => {
    const env = {
      ...windowsEnv,
      SESH_EDGE_PATH: 'D:\\edge\\msedge.exe',
      SESH_BROWSER_PATHS: 'chrome=D:\\c.exe;brave=D:\\gone.exe',
    }
    const isFile = (file: string): boolean => file === 'D:\\edge\\msedge.exe' || file === 'D:\\c.exe'
    expect(findBrowser('edge', { platform: 'win32', env, isFile })).toBe('D:\\edge\\msedge.exe')
    expect(findBrowser('chrome', { platform: 'win32', env, isFile })).toBe('D:\\c.exe')
    expect(findBrowser('brave', { platform: 'win32', env, isFile: () => true })).toBe('D:\\gone.exe')
    expect(findBrowser('brave', { platform: 'win32', env, isFile })).toBeUndefined()
  })

  it('finds nothing when the browser is not installed', () => {
    expect(findBrowser('edge', { platform: 'win32', env: windowsEnv, isFile: () => false })).toBeUndefined()
    expect(findBrowser('opera', { platform: 'linux', env: {}, isFile: () => false })).toBeUndefined()
    expect(findBrowser('chrome', { platform: 'darwin', env: {}, isFile: () => true })).toBeUndefined()
  })
})

describe('browserOfProgram', () => {
  it('names the browser of each program, and none for other programs', () => {
    expect(browserOfProgram('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe')).toBe('chrome')
    expect(browserOfProgram('C:\\X\\MSEDGE.EXE')).toBe('edge')
    expect(browserOfProgram('C:\\Users\\me\\AppData\\Local\\Programs\\Opera\\120.0\\opera.exe')).toBe('opera')
    expect(browserOfProgram('C:\\Program Files\\Microsoft VS Code\\Code.exe')).toBeUndefined()
    expect(browserOfProgram('')).toBeUndefined()
  })
})

describe('browserProfileNames', () => {
  it("reads every profile's names from the browser's own settings", () => {
    const state = {
      profile: { info_cache: { Default: { name: 'Profile 1', shortcut_name: 'Work' }, P2: { name: 'Home' } } },
    }
    const read: string[] = []
    const readFile = (file: string): string => {
      read.push(file)
      return JSON.stringify(state)
    }
    expect(browserProfileNames('edge', windowsEnv, readFile)).toEqual(['Work', 'Profile 1', 'Home'])
    browserProfileNames('chrome', windowsEnv, readFile)
    browserProfileNames('opera', windowsEnv, readFile)
    expect(read).toEqual([
      'C:\\Users\\me\\AppData\\Local\\Microsoft\\Edge\\User Data\\Local State',
      'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\User Data\\Local State',
      'C:\\Users\\me\\AppData\\Roaming\\Opera Software\\Opera Stable\\Local State',
    ])
  })

  it('is empty when the settings cannot be read', () => {
    expect(browserProfileNames('edge', windowsEnv, () => 'not json')).toEqual([])
    expect(
      browserProfileNames('brave', windowsEnv, () => {
        throw new Error('missing')
      }),
    ).toEqual([])
    expect(browserProfileNames('edge', {}, () => '{}')).toEqual([])
  })
})
