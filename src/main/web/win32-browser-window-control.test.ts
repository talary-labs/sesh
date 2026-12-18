import { describe, expect, it } from 'vitest'
import { SW_MINIMIZE, SW_SHOWMINNOACTIVE, type Win32 } from './win32'
import { Win32BrowserWindowControl } from './win32-browser-window-control'
import { parseNames, type TabStrip } from './win32-tab-strip'

interface FakeWindow {
  handle: bigint
  pid: number
  className: string
  title: string
}

function control(windows: FakeWindow[], programs: Record<number, string>): Win32BrowserWindowControl {
  const byHandle = (hwnd: bigint): FakeWindow | undefined => windows.find(({ handle }) => handle === hwnd)
  const api = {
    foregroundWindow: () => 2n,
    topLevelWindows: () => windows.map(({ handle }) => handle),
    isVisible: () => true,
    className: (hwnd: bigint) => byHandle(hwnd)?.className ?? '',
    processId: (hwnd: bigint) => byHandle(hwnd)?.pid ?? 0,
    processImage: (pid: number) => programs[pid] ?? '',
    windowText: (hwnd: bigint) => byHandle(hwnd)?.title ?? '',
  } as Partial<Win32> as Win32
  return new Win32BrowserWindowControl(() => api)
}

describe('Win32BrowserWindowControl listing', () => {
  it("lists every supported browser's windows with their browser, and no other program's", () => {
    const chromium = 'Chrome_WidgetWin_1'
    const listed = control(
      [
        { handle: 1n, pid: 10, className: chromium, title: 'Inbox - Microsoft Edge' },
        { handle: 2n, pid: 20, className: chromium, title: 'Docs - Google Chrome' },
        { handle: 3n, pid: 30, className: chromium, title: 'Search - Brave' },
        { handle: 4n, pid: 40, className: chromium, title: 'Mail - Vivaldi' },
        { handle: 5n, pid: 50, className: chromium, title: 'News - Opera' },
        { handle: 6n, pid: 60, className: chromium, title: 'main.ts - Visual Studio Code' },
        { handle: 7n, pid: 20, className: 'Chrome_RenderWidgetHostHWND', title: 'inner' },
      ],
      {
        10: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        20: 'C:\\Users\\me\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe',
        30: 'C:\\Users\\me\\AppData\\Local\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
        40: 'C:\\Users\\me\\AppData\\Local\\Vivaldi\\Application\\vivaldi.exe',
        50: 'C:\\Users\\me\\AppData\\Local\\Programs\\Opera\\120.0\\opera.exe',
        60: 'C:\\Program Files\\Microsoft VS Code\\Code.exe',
      },
    ).list()
    expect(listed.map(({ handle, browser, foreground }) => [handle, browser, foreground])).toEqual([
      [1n, 'edge', false],
      [2n, 'chrome', true],
      [3n, 'brave', false],
      [4n, 'vivaldi', false],
      [5n, 'opera', false],
    ])
  })
})

describe('Win32BrowserWindowControl stepping back', () => {
  it('minimises without activating, and hands the keyboard on when the window has it', () => {
    const shown: [bigint, number][] = []
    const api = {
      foregroundWindow: () => 2n,
      showWindow: (hwnd: bigint, command: number) => shown.push([hwnd, command]) > 0,
    } as Partial<Win32> as Win32
    const windows = new Win32BrowserWindowControl(() => api)
    windows.stepBack({ handle: 1n, pid: 10 })
    windows.stepBack({ handle: 2n, pid: 10 })
    expect(shown).toEqual([
      [1n, SW_SHOWMINNOACTIVE],
      [2n, SW_MINIMIZE],
    ])
  })
})

describe('Win32BrowserWindowControl closing a page', () => {
  const window = { handle: 7n, pid: 10 }

  /** A control over one open Edge window whose tabs are `tabs`, or unreadable when undefined. */
  function closing(tabs: string[] | undefined, open = true) {
    const posted: bigint[] = []
    const pressed: number[] = []
    const api = {
      isWindow: () => open,
      isVisible: () => true,
      processId: () => 10,
      postMessage: (hwnd: bigint) => {
        posted.push(hwnd)
        return true
      },
    } as Partial<Win32> as Win32
    const tabStrip: TabStrip = (_window, choose) => {
      if (!tabs) return Promise.resolve(undefined)
      const index = choose(tabs)
      if (index !== undefined) pressed.push(index)
      return Promise.resolve({ names: tabs, closed: index !== undefined })
    }
    return { control: new Win32BrowserWindowControl(() => api, tabStrip), posted, pressed }
  }

  it('closes the window when the page is its only tab', async () => {
    const { control, posted, pressed } = closing(['Board 7'])
    expect(await control.closePage(window, 'Board 7')).toBe('window-closed')
    expect(posted).toEqual([7n])
    expect(pressed).toEqual([])
  })

  it("presses only the page's tab's close button when the window holds other tabs", async () => {
    const { control, posted, pressed } = closing(['Inbox', 'Board 7'])
    expect(await control.closePage(window, 'Board 7')).toBe('tab-closed')
    expect(pressed).toEqual([1])
    expect(posted).toEqual([])
  })

  it('closes nothing when the tab cannot be found or the tabs cannot be read', async () => {
    for (const tabs of [['Inbox', 'News'], [], undefined]) {
      const { control, posted, pressed } = closing(tabs)
      expect(await control.closePage(window, 'Board 7')).toBe('left-open')
      expect([posted, pressed]).toEqual([[], []])
    }
  })

  it('does not close a window that closed while its tabs were read', async () => {
    const { control, posted } = closing(['Board 7'], false)
    expect(await control.closePage(window, 'Board 7')).toBe('left-open')
    expect(posted).toEqual([])
  })

  it("presses no tab when the handle now names another process's window", async () => {
    const { control, pressed } = closing(['Inbox', 'Board 7'])
    expect(await control.closePage({ handle: 7n, pid: 11 }, 'Board 7')).toBe('left-open')
    expect(pressed).toEqual([])
  })
})

describe('parseNames', () => {
  it('reads a list of names, and nothing else', () => {
    expect(parseNames('["Inbox","Board \\"7\\""]')).toEqual(['Inbox', 'Board "7"'])
    expect(parseNames('[]')).toEqual([])
    expect(parseNames('"Inbox"')).toBeUndefined()
    expect(parseNames('[1]')).toBeUndefined()
    expect(parseNames('Exception calling FromHandle')).toBeUndefined()
  })
})
