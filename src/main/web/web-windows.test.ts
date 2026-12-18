import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BrowserId } from '../../shared/browsers'
import { NO_BACKGROUND_WORK, type OpenSesh, type Sesh } from '../../shared/sesh'
import type { OpenWebResult, TagState, WebWindow } from '../../shared/web'
import type { SavedWebWindow } from '../restore/workspace'
import type { Rect } from '../windows/placement'
import { fakePid, fakeTitle } from './fake-browsers'
import { FakeBrowserWindowControl } from './fake-browser-window-control'
import { RESTORE_WAIT_MS, WebWindows, menuSeshesOf, pickNewWindow, type TagWindow } from './web-windows'
import { FakeBrowserTabs, reportedWindow } from './extension/fake-tabs'
import { RESTORE_SETTLE_MS } from './extension/sesh-groups'

const screen: Rect = { x: 0, y: 0, width: 1920, height: 1040 }

class FakeTag implements TagWindow {
  static next = 1000n
  readonly handle = FakeTag.next++
  shown = false
  closed = false
  opacity = 1
  states: TagState[] = []
  constructor(readonly windowId: string) {}
  show(): void {
    this.shown = true
  }
  setOpacity(opacity: number): void {
    this.opacity = opacity
  }
  update(state: TagState): void {
    this.states.push(state)
  }
  close(): void {
    this.closed = true
  }
}

function openSesh(id: string, fields: Partial<Sesh> = {}): OpenSesh {
  const sesh: Sesh = {
    id,
    folder: `/work/${id}`,
    conversationId: `c-${id}`,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
    colour: id.charCodeAt(0) - 'a'.charCodeAt(0),
    ...fields,
  }
  return {
    sesh,
    status: { state: 'running' },
    terminals: [],
    markdown: [],
    shownTabId: sesh.id,
    activity: 'idle',
    background: NO_BACKGROUND_WORK,
  }
}

interface Setup {
  web: WebWindows
  control: FakeBrowserWindowControl
  tags: FakeTag[]
  started: string[][]
  changes: WebWindow[][]
  settings: { stepBack: boolean; browser: BrowserId }
  edge: { path?: string; startFails?: boolean; opensWindow: boolean }
  /** Where the other browsers are installed; missing means not installed. */
  others: Partial<Record<BrowserId, string>>
  pointer: { x: number; y: number }
  workAreas: Rect[]
  /** What sesh warned of, in order. */
  warnings: string[]
  /** What sesh told the user, in order. */
  notices: string[]
}

/** `control` is an Edge left running by an earlier sesh. */
function setup(canControl = true, control = new FakeBrowserWindowControl(canControl), tabs?: FakeBrowserTabs): Setup {
  const tags: FakeTag[] = []
  const started: string[][] = []
  const settings: Setup['settings'] = { stepBack: true, browser: 'edge' }
  const edge: Setup['edge'] = { path: 'C:\\Edge\\msedge.exe', opensWindow: true }
  const others: Setup['others'] = {}
  const pointer = { x: -1000, y: -1000 }
  const workAreas = [screen]
  const warnings: string[] = []
  const notices: string[] = []
  const web = new WebWindows({
    control,
    findBrowser: (browser) => (browser === 'edge' ? edge.path : others[browser]),
    chosenBrowser: () => settings.browser,
    start: (program, args, browser) => {
      if (edge.startFails) return Promise.reject(new Error('ENOENT'))
      started.push([program, ...args])
      const address = args.at(-1) ?? ''
      if (edge.opensWindow && address.startsWith('http')) {
        control.openWindow(fakeTitle(new URL(address).hostname, browser), undefined, fakePid(browser), browser)
      }
      return Promise.resolve()
    },
    stepBackOthers: () => settings.stepBack,
    screens: { workAreas: () => workAreas, primaryWorkArea: () => screen },
    pointer: () => pointer,
    createTag: (windowId) => {
      const tag = new FakeTag(windowId)
      tags.push(tag)
      return tag
    },
    profileNames: () => ['Work'],
    ...(tabs ? { tabs } : {}),
    warn: (message) => warnings.push(message),
    notice: (message) => notices.push(message),
  })
  const changes: WebWindow[][] = []
  web.on('changed', (windows) => changes.push(windows))
  return { web, control, tags, started, changes, settings, edge, others, pointer, workAreas, warnings, notices }
}

/** Opens and lets the registry find the new window. */
async function open(fixture: Setup, seshId: string, text: string, browser?: BrowserId): Promise<OpenWebResult> {
  const result = fixture.web.open(seshId, text, browser)
  await vi.advanceTimersByTimeAsync(600)
  return result
}

async function opened(fixture: Setup, seshId: string, text: string, browser?: BrowserId): Promise<WebWindow> {
  const result = await open(fixture, seshId, text, browser)
  if (result.outcome !== 'opened') throw new Error(result.problem.message)
  return result.window
}

const handleOf = (fixture: Setup, title: string): bigint => {
  const found = fixture.control.list().find((window) => window.title.startsWith(title))
  if (!found) throw new Error(`no window ${title}`)
  return found.handle
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('WebWindows opening', () => {
  it('opens an address in a new Edge window owned by the sesh, titled without Edge’s ending', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    const window = await opened(fixture, 'a', 'notion.so')
    expect(fixture.started).toEqual([['C:\\Edge\\msedge.exe', '--new-window', 'https://notion.so/']])
    expect(window).toMatchObject({ seshId: 'a', address: 'https://notion.so/', title: 'notion.so' })
    expect(fixture.web.windowsOf('a')).toEqual([window])
    expect(fixture.changes).toEqual([[window]])
  })

  it('refuses text that is not an address, and a missing Edge, without adding anything', async () => {
    const fixture = setup()
    expect(await open(fixture, 'a', 'refund for 4821')).toMatchObject({
      outcome: 'problem',
      problem: { kind: 'not-a-web-address' },
    })
    fixture.edge.path = undefined
    expect(await open(fixture, 'a', 'notion.so')).toMatchObject({
      outcome: 'problem',
      problem: {
        kind: 'browser-not-found',
        message: expect.stringContaining(
          'Microsoft Edge was not found. Install it from https://www.microsoft.com/edge',
        ) as string,
      },
    })
    expect(fixture.started).toEqual([])
    expect(fixture.web.all()).toEqual([])
    expect(fixture.changes).toEqual([])
  })

  it('says Edge did not open when it cannot be started or no window appears in 15 seconds', async () => {
    const fixture = setup()
    fixture.edge.startFails = true
    expect(await open(fixture, 'a', 'notion.so')).toMatchObject({ problem: { kind: 'browser-did-not-open' } })
    fixture.edge.startFails = false
    fixture.edge.opensWindow = false
    const result = fixture.web.open('a', 'notion.so')
    await vi.advanceTimersByTimeAsync(14_000)
    fixture.control.openWindow('too late - Microsoft Edge')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(2000)
    expect(await result).toMatchObject({ outcome: 'opened' })

    const never = fixture.web.open('a', 'miro.com')
    await vi.advanceTimersByTimeAsync(16_000)
    expect(await never).toMatchObject({ problem: { kind: 'browser-did-not-open' } })
    expect(fixture.web.all()).toHaveLength(1)
  })

  it('leaves the user’s own Edge windows alone, and takes the one with the keyboard when several appear', async () => {
    const fixture = setup()
    const own = fixture.control.openWindow('Everyday - Microsoft Edge')
    fixture.edge.opensWindow = false
    const result = fixture.web.open('a', 'notion.so')
    await vi.advanceTimersByTimeAsync(0)
    // Edge restored two windows of its last session, then opened the new one with the keyboard.
    fixture.control.openWindow('Restored 1 - Microsoft Edge')
    const fresh = fixture.control.openWindow('Notion - Microsoft Edge')
    fixture.control.openWindow('Restored 2 - Microsoft Edge')
    fixture.control.activate(fresh)
    fixture.control.calls.length = 0
    await vi.advanceTimersByTimeAsync(600)
    expect(await result).toMatchObject({ outcome: 'opened', window: { title: 'Notion' } })
    expect(fixture.web.all()).toHaveLength(1)
    expect(fixture.control.calls).toEqual([])
    expect(fixture.control.isWatched(own.handle)).toBe(false)
  })

  it('runs opens one at a time, and gives the same address in two seshes a window each', async () => {
    const fixture = setup()
    const first = fixture.web.open('a', 'dev.azure.com')
    const second = fixture.web.open('b', 'dev.azure.com')
    await vi.advanceTimersByTimeAsync(100)
    expect(fixture.started).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1200)
    const windows = [await first, await second]
    expect(fixture.started).toHaveLength(2)
    expect(windows.map((r) => (r.outcome === 'opened' ? r.window.seshId : r.outcome))).toEqual(['a', 'b'])
    expect(new Set(fixture.web.all().map(({ id }) => id)).size).toBe(2)
  })

  it('removes a known profile name from titles', async () => {
    const fixture = setup()
    fixture.edge.opensWindow = false
    const result = fixture.web.open('a', 'notion.so')
    await vi.advanceTimersByTimeAsync(0)
    fixture.control.openWindow('Notion - Work - Microsoft\u200b Edge')
    await vi.advanceTimersByTimeAsync(600)
    expect(await result).toMatchObject({ window: { title: 'Notion' } })
  })
})

describe('WebWindows in other browsers', () => {
  function withBrowsers(): Setup {
    const fixture = setup()
    fixture.others.chrome = 'C:\\Chrome\\chrome.exe'
    fixture.others.brave = 'C:\\Brave\\brave.exe'
    fixture.web.update([openSesh('a'), openSesh('b')])
    return fixture
  }

  it('opens in the browser chosen in Settings, and in a browser asked for', async () => {
    const fixture = withBrowsers()
    fixture.settings.browser = 'chrome'
    const chrome = await opened(fixture, 'a', 'notion.so')
    const brave = await opened(fixture, 'a', 'miro.com', 'brave')
    expect(fixture.started).toEqual([
      ['C:\\Chrome\\chrome.exe', '--new-window', 'https://notion.so/'],
      ['C:\\Brave\\brave.exe', '--new-window', 'https://miro.com/'],
    ])
    expect(chrome).toMatchObject({ browser: 'chrome', title: 'notion.so' })
    expect(brave).toMatchObject({ browser: 'brave', title: 'miro.com' })
  })

  it('falls back to the chosen browser, then Edge, then any, and names the wanted one when none is installed', async () => {
    const fixture = withBrowsers()
    fixture.settings.browser = 'chrome'
    expect(await opened(fixture, 'a', 'notion.so', 'vivaldi')).toMatchObject({ browser: 'chrome' })
    fixture.settings.browser = 'opera'
    expect(await opened(fixture, 'a', 'miro.com')).toMatchObject({ browser: 'edge' })
    fixture.edge.path = undefined
    expect(await opened(fixture, 'a', 'github.com', 'vivaldi')).toMatchObject({ browser: 'chrome' })
    delete fixture.others.chrome
    delete fixture.others.brave
    expect(await open(fixture, 'a', 'github.com', 'vivaldi')).toMatchObject({
      problem: { kind: 'browser-not-found', message: expect.stringContaining('Vivaldi was not found') as string },
    })
  })

  it('lists the browsers installed, Edge first', () => {
    const fixture = withBrowsers()
    expect(fixture.web.installedBrowsers()).toEqual(['edge', 'chrome', 'brave'])
    fixture.edge.path = undefined
    expect(fixture.web.installedBrowsers()).toEqual(['chrome', 'brave'])
  })

  it('does not take a window another browser opens at the same moment', async () => {
    const fixture = withBrowsers()
    fixture.edge.opensWindow = false
    const result = fixture.web.open('a', 'notion.so', 'chrome')
    await vi.advanceTimersByTimeAsync(300)
    fixture.control.openWindow(fakeTitle('notion.so', 'brave'), undefined, fakePid('brave'), 'brave')
    await vi.advanceTimersByTimeAsync(300)
    fixture.control.openWindow(fakeTitle('notion.so', 'chrome'), undefined, fakePid('chrome'), 'chrome')
    await vi.advanceTimersByTimeAsync(600)
    const window = await result
    if (window.outcome !== 'opened') throw new Error('not opened')
    expect(fixture.web.browserWindowOf(window.window.id)?.pid).toBe(fakePid('chrome'))
  })

  it('steps back and brings forward the windows of every browser a sesh holds', async () => {
    const fixture = withBrowsers()
    const edge = await opened(fixture, 'a', 'notion.so')
    const chrome = await opened(fixture, 'a', 'miro.com', 'chrome')
    fixture.web.switchTo('b')
    for (const window of [edge, chrome]) {
      expect(fixture.control.isMinimised(fixture.web.browserWindowOf(window.id)?.handle ?? 0n)).toBe(true)
    }
    fixture.web.switchTo('a')
    for (const window of [edge, chrome]) {
      expect(fixture.control.isMinimised(fixture.web.browserWindowOf(window.id)?.handle ?? 0n)).toBe(false)
    }
  })

  it('finds a page already open in the browser asked for, or in any browser when none is asked for', async () => {
    const fixture = withBrowsers()
    await opened(fixture, 'a', 'notion.so', 'chrome')
    expect(fixture.web.showOpen('a', 'notion.so')).toBe(true)
    expect(fixture.web.showOpen('a', 'notion.so', 'chrome')).toBe(true)
    expect(fixture.web.showOpen('a', 'notion.so', 'edge')).toBe(false)
  })

  it('saves the browser, and restores a window in its own browser, or in the usual one when it is gone', async () => {
    const fixture = withBrowsers()
    await opened(fixture, 'a', 'notion.so', 'brave')
    await opened(fixture, 'a', 'miro.com', 'chrome')
    const saved = fixture.web.toSave()
    expect(saved.map(({ browser }) => browser)).toEqual(['brave', 'chrome'])
    fixture.web.stop()
    fixture.control.quit()

    const again = setup(true, fixture.control)
    again.others.brave = 'C:\\Brave\\brave.exe'
    again.web.update([openSesh('a')])
    const restoring = again.web.restore(saved)
    await vi.advanceTimersByTimeAsync(2000)
    await restoring
    expect(again.started.map(([program]) => program)).toEqual(['C:\\Brave\\brave.exe', 'C:\\Edge\\msedge.exe'])
    expect(again.web.windowsOf('a').map(({ browser }) => browser)).toEqual(['brave', 'edge'])
  })

  it('takes back a window still open only in the same browser', async () => {
    const fixture = withBrowsers()
    await opened(fixture, 'a', 'notion.so', 'chrome')
    const [saved] = fixture.web.toSave()
    if (!saved) throw new Error('nothing saved')
    fixture.web.stop()
    const again = setup(true, fixture.control)
    await again.web.restore([
      { ...saved, browser: 'brave' },
      { ...saved, id: 'old' },
    ])
    expect(again.web.all().map(({ id }) => id)).toEqual(['old'])
  })
})

describe('WebWindows switching', () => {
  /** The windows stepped back and raised, in order, without the calls that only look. */
  const moves = (fixture: Setup): [string, bigint][] =>
    fixture.control.calls.flatMap(([kind, handle]) =>
      (kind === 'stepBack' || kind === 'raise') && typeof handle === 'bigint'
        ? [[kind, handle] as [string, bigint]]
        : [],
    )

  async function twoSeshes() {
    const fixture = setup()
    fixture.web.update([openSesh('a'), openSesh('b')])
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    await opened(fixture, 'b', 'deskly.com')
    fixture.control.calls.length = 0
    return fixture
  }

  it('steps back the other seshes’ windows and brings this sesh’s forward', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('b')
    expect(fixture.control.calls).toEqual([
      ['stepBack', handleOf(fixture, 'notion.so')],
      ['stepBack', handleOf(fixture, 'miro.com')],
      ['raise', handleOf(fixture, 'deskly.com')],
    ])
  })

  it('steps the others back also when the shown sesh has no web windows', async () => {
    const fixture = await twoSeshes()
    fixture.web.update([openSesh('a'), openSesh('b'), openSesh('c')])
    fixture.web.switchTo('c')
    expect(fixture.control.calls.map(([kind]) => kind)).toEqual(['stepBack', 'stepBack', 'stepBack'])
  })

  it('leaves the windows alone when the sesh already shown is shown again', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('b')
    fixture.control.calls.length = 0
    fixture.web.switchTo('b')
    expect(fixture.control.calls.filter(([kind]) => kind === 'stepBack' || kind === 'raise')).toEqual([])
  })

  it('keeps the windows of the seshes shown with it in a split in view', async () => {
    const fixture = await twoSeshes()
    fixture.web.update([openSesh('a'), openSesh('b'), openSesh('c')])
    await opened(fixture, 'c', 'example.com')
    fixture.web.switchTo('c')
    fixture.control.calls.length = 0
    fixture.web.switchTo('b', undefined, ['a'])
    expect(moves(fixture)).toEqual([
      ['stepBack', handleOf(fixture, 'example.com')],
      ['raise', handleOf(fixture, 'notion.so')],
      ['raise', handleOf(fixture, 'miro.com')],
      ['raise', handleOf(fixture, 'deskly.com')],
    ])
  })

  it('brings the other pane’s windows forward and steps none back when the keyboard moves in a split', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('b', undefined, ['a'])
    fixture.control.calls.length = 0
    fixture.web.switchTo('a', undefined, ['b'])
    expect(moves(fixture).map(([kind]) => kind)).toEqual(['raise', 'raise'])
    expect(new Set(moves(fixture).map(([, handle]) => handle))).toEqual(
      new Set([handleOf(fixture, 'notion.so'), handleOf(fixture, 'miro.com')]),
    )
  })

  it('steps a sesh back when it leaves the shown split, and brings one forward when it joins', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('b', undefined, ['a'])
    fixture.control.calls.length = 0
    fixture.web.switchTo('b')
    expect(moves(fixture)).toEqual([
      ['stepBack', handleOf(fixture, 'notion.so')],
      ['stepBack', handleOf(fixture, 'miro.com')],
    ])
    fixture.control.calls.length = 0
    fixture.web.switchTo('b', undefined, ['a'])
    expect(moves(fixture)).toEqual([
      ['raise', handleOf(fixture, 'notion.so')],
      ['raise', handleOf(fixture, 'miro.com')],
      ['raise', handleOf(fixture, 'deskly.com')],
    ])
  })

  it('leaves the windows of a sesh that left the shown split where they are with the setting off', async () => {
    const fixture = await twoSeshes()
    fixture.settings.stepBack = false
    fixture.web.switchTo('b', undefined, ['a'])
    fixture.control.calls.length = 0
    fixture.web.switchTo('b')
    expect(moves(fixture)).toEqual([])
  })

  it('leaves the other seshes’ windows where they are with the setting off', async () => {
    const fixture = await twoSeshes()
    fixture.settings.stepBack = false
    fixture.web.switchTo('b')
    expect(fixture.control.calls).toEqual([['raise', handleOf(fixture, 'deskly.com')]])
  })

  it('never touches an Edge window it did not open', async () => {
    const fixture = await twoSeshes()
    const own = fixture.control.openWindow('Everyday - Microsoft Edge')
    fixture.web.switchTo('b')
    fixture.web.switchTo('a')
    const touched = new Set(fixture.control.calls.map(([, handle]) => handle))
    expect(touched.has(own.handle)).toBe(false)
  })

  it('closes a window the user closes from its tab, and takes it out of the sesh', async () => {
    const fixture = await twoSeshes()
    const miro = handleOf(fixture, 'miro.com')
    const window = fixture.web.windowsOf('a').find(({ title }) => title === 'miro.com')
    fixture.control.calls.length = 0
    fixture.changes.length = 0
    expect(await fixture.web.close(window?.id ?? '')).toBe('window-closed')
    expect(fixture.control.calls).toEqual([['close', miro]])
    expect(fixture.control.list().some(({ handle }) => handle === miro)).toBe(false)
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so'])
    expect(fixture.changes).toHaveLength(1)
  })

  it('closes only the page’s tab when the user added tabs to its window, and lets the window go', async () => {
    const fixture = await twoSeshes()
    const miro = handleOf(fixture, 'miro.com')
    const window = fixture.web.windowsOf('a').find(({ title }) => title === 'miro.com')
    fixture.control.addTab(miro, 'Inbox')
    fixture.control.addTab(miro, 'miro.com board')
    // Edge titles the window after its selected tab and how many more it holds.
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so', 'miro.com and 2 more pages'])
    fixture.control.calls.length = 0
    fixture.changes.length = 0
    expect(await fixture.web.close(window?.id ?? '')).toBe('tab-closed')
    expect(fixture.control.calls).toEqual([['closeTab', miro]])
    expect(fixture.control.tabsOf(miro)).toEqual(['Inbox', 'miro.com board'])
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so'])
    expect(fixture.changes).toHaveLength(1)
    fixture.control.calls.length = 0
    fixture.web.switchTo('a')
    fixture.web.switchTo('b')
    expect(fixture.control.calls.some(([, handle]) => handle === miro)).toBe(false)
  })

  it('closes the tab the web tab names after the title changed', async () => {
    const fixture = await twoSeshes()
    const miro = handleOf(fixture, 'miro.com')
    const window = fixture.web.windowsOf('a').find(({ title }) => title === 'miro.com')
    fixture.control.addTab(miro, 'Inbox')
    // Retitled without the hook telling sesh, so the close reads the title itself.
    fixture.control.stop()
    fixture.control.retitle(miro, 'Board 7 - Microsoft​ Edge')
    expect(await fixture.web.close(window?.id ?? '')).toBe('tab-closed')
    expect(fixture.control.tabsOf(miro)).toEqual(['Inbox'])
  })

  it('closes nothing and leaves the window open when the page’s tab cannot be told apart', async () => {
    const fixture = await twoSeshes()
    const miro = handleOf(fixture, 'miro.com')
    const window = fixture.web.windowsOf('a').find(({ title }) => title === 'miro.com')
    fixture.control.addTab(miro, 'miro.com')
    fixture.control.calls.length = 0
    expect(await fixture.web.close(window?.id ?? '')).toBe('left-open')
    expect(fixture.control.calls).toEqual([])
    expect(fixture.control.tabsOf(miro)).toEqual(['miro.com', 'miro.com'])
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so'])
  })

  it('does not close a window the user already closed in its browser', async () => {
    const fixture = await twoSeshes()
    const window = fixture.web.windowsOf('a').find(({ title }) => title === 'miro.com')
    fixture.control.quit()
    fixture.control.calls.length = 0
    expect(await fixture.web.close(window?.id ?? '')).toBe('window-closed')
    expect(fixture.control.calls).toEqual([])
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so'])
  })

  it('raises a sesh’s windows bottom first, as they stacked when the user left it', async () => {
    const fixture = await twoSeshes()
    const notion = handleOf(fixture, 'notion.so')
    const miro = handleOf(fixture, 'miro.com')
    fixture.web.switchTo('a')
    fixture.control.activate({ handle: notion, pid: 1 })
    fixture.web.switchTo('b')
    fixture.control.calls.length = 0
    fixture.web.switchTo('a')
    expect(fixture.control.calls.filter(([kind]) => kind === 'raise')).toEqual([
      ['raise', miro],
      ['raise', notion],
    ])
    expect(fixture.control.stacking().slice(0, 2)).toEqual([notion, miro])
  })

  it('moves a window whose screen is gone onto a connected screen before raising it', async () => {
    const fixture = await twoSeshes()
    const notion = handleOf(fixture, 'notion.so')
    fixture.control.move(notion, { x: 2500, y: 100, width: 800, height: 600 })
    fixture.web.switchTo('a')
    expect(fixture.control.calls).toContainEqual(['setPlacement', notion])
    expect(fixture.control.placement({ handle: notion, pid: 1 })).toEqual({ x: 1120, y: 100, width: 800, height: 600 })
    expect(fixture.control.calls.filter(([kind]) => kind === 'setPlacement')).toHaveLength(1)
  })

  it('brings one window forward with the keyboard, touching no other', async () => {
    const fixture = await twoSeshes()
    const notion = fixture.web.windowsOf('a')[0]
    fixture.control.minimise(handleOf(fixture, 'notion.so'))
    fixture.web.bringForward(notion?.id ?? '')
    expect(fixture.control.calls).toEqual([['activate', handleOf(fixture, 'notion.so')]])
    expect(fixture.control.isMinimised(handleOf(fixture, 'notion.so'))).toBe(false)
  })

  it('steps a window opened for a sesh that is not shown back at once, unless the setting is off', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('a')
    fixture.control.calls.length = 0
    await opened(fixture, 'b', 'dev.azure.com')
    expect(fixture.control.calls).toEqual([['stepBack', handleOf(fixture, 'dev.azure.com')]])
    fixture.control.calls.length = 0
    await opened(fixture, 'a', 'example.com')
    fixture.settings.stepBack = false
    await opened(fixture, 'b', 'github.com')
    expect(fixture.control.calls).toEqual([])
  })

  it('finds a window already open on an address, bringing it forward only while its sesh is shown', async () => {
    const fixture = await twoSeshes()
    fixture.web.switchTo('a')
    fixture.control.calls.length = 0
    expect(fixture.web.showOpen('a', 'https://notion.so')).toBe(true)
    expect(fixture.control.calls).toEqual([['activate', handleOf(fixture, 'notion.so')]])
    fixture.control.calls.length = 0
    expect(fixture.web.showOpen('b', 'deskly.com')).toBe(true)
    expect(fixture.web.showOpen('b', 'notion.so')).toBe(false)
    expect(fixture.control.calls).toEqual([])
    fixture.control.closeWindow(handleOf(fixture, 'miro.com'))
    expect(fixture.web.showOpen('a', 'miro.com')).toBe(false)
  })

  it('only opens and lists on a system that cannot control windows', async () => {
    const fixture = setup(false)
    fixture.web.update([openSesh('a'), openSesh('b')])
    const window = await opened(fixture, 'a', 'notion.so')
    expect(window).toEqual({
      id: window.id,
      seshId: 'a',
      address: 'https://notion.so/',
      browser: 'edge',
      openedAt: expect.any(Number) as number,
    })
    fixture.web.switchTo('b')
    fixture.web.bringForward(window.id)
    expect(fixture.control.calls).toEqual([])
    expect(fixture.tags).toEqual([])
    expect(await fixture.web.close(window.id)).toBe('removed')
    expect(fixture.web.all()).toEqual([])
  })
})

describe('WebWindows closed windows and titles', () => {
  it('removes a window closed in Edge at once, and follows title changes', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    fixture.changes.length = 0
    fixture.control.retitle(handleOf(fixture, 'notion.so'), 'Roadmap - Microsoft Edge')
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['Roadmap', 'miro.com'])
    fixture.control.closeWindow(handleOf(fixture, 'miro.com'))
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['Roadmap'])
    expect(fixture.changes).toHaveLength(2)
  })

  it('empties the list within the 2-second check when Edge quits without saying so', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    fixture.control.quit()
    await vi.advanceTimersByTimeAsync(2000)
    expect(fixture.web.all()).toEqual([])
    expect(fixture.tags.every(({ closed }) => closed)).toBe(true)
  })

  it('does not take a reused handle in another process for its window', async () => {
    const fixture = setup()
    await opened(fixture, 'a', 'notion.so')
    const [window] = fixture.control.list()
    expect(fixture.control.isOpen({ handle: window?.handle ?? 0n, pid: 2 })).toBe(false)
  })

  it('keeps a closed sesh’s windows without tags, never moving them, and takes them back on reopen', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a'), openSesh('b')])
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    fixture.web.update([openSesh('b')])
    expect(fixture.tags.map(({ closed }) => closed)).toEqual([true, true])
    fixture.control.calls.length = 0
    fixture.web.switchTo('b')
    fixture.web.switchTo('a')
    expect(fixture.control.calls).toEqual([])

    // Closed in Edge while its sesh is closed.
    fixture.control.quit()
    fixture.control.openWindow('stays - Microsoft Edge')
    await vi.advanceTimersByTimeAsync(2000)
    expect(fixture.web.all()).toEqual([])
  })

  it('gives the windows still open back to a reopened sesh, with new tags', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    fixture.web.update([])
    fixture.control.closeWindow(handleOf(fixture, 'miro.com'))
    fixture.web.update([openSesh('a')])
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['notion.so'])
    expect(fixture.tags.filter(({ closed }) => !closed)).toHaveLength(1)
  })
})

describe('WebWindows tags', () => {
  it('puts a tag in the sesh’s colour on each window, following the sesh’s name', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('b')])
    const window = await opened(fixture, 'b', 'notion.so')
    const [tag] = fixture.tags
    expect(tag?.shown).toBe(true)
    expect(tag?.states).toEqual([{ name: 'b', colour: 1 }])
    expect(fixture.control.tag(tag?.handle ?? 0n)).toEqual({
      owner: handleOf(fixture, 'notion.so'),
      bounds: { x: 480, y: 104, width: 240, height: 22 },
    })
    fixture.web.update([openSesh('b', { title: 'Ticket 4821 refund' })])
    expect(tag?.states.at(-1)).toEqual({ name: 'Ticket 4821 refund', colour: 1 })
    expect(fixture.web.tagState(window.id)).toEqual({ name: 'Ticket 4821 refund', colour: 1 })
  })

  it('moves the tag with its window', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    await opened(fixture, 'a', 'notion.so')
    fixture.control.move(handleOf(fixture, 'notion.so'), { x: 2000, y: 0, width: 1000, height: 800 })
    expect(fixture.control.tag(fixture.tags[0]?.handle ?? 0n)?.bounds).toEqual({
      x: 2380,
      y: 4,
      width: 240,
      height: 22,
    })
  })

  it('removes the tag when the window is closed from sesh or in its browser', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    const notion = await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'miro.com')
    await fixture.web.close(notion.id)
    fixture.control.closeWindow(handleOf(fixture, 'miro.com'))
    expect(fixture.tags.map(({ closed }) => closed)).toEqual([true, true])
    expect(fixture.web.tagState(notion.id)).toBeUndefined()
  })

  it('fades a tag out while the pointer is near it, and checks the pointer only while a tag is shown', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    const notion = await opened(fixture, 'a', 'notion.so')
    const [tag] = fixture.tags
    fixture.pointer.x = 500
    fixture.pointer.y = 130
    await vi.advanceTimersByTimeAsync(100)
    expect(tag?.opacity).toBe(0)
    fixture.pointer.y = 400
    await vi.advanceTimersByTimeAsync(100)
    expect(tag?.opacity).toBe(1)
    await fixture.web.close(notion.id)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('WebWindows restoring', () => {
  /** What a first run saved, and its Edge, which the second run gets as it is unless the test changes it. */
  async function firstRun(): Promise<{ fixture: Setup; saved: SavedWebWindow[] }> {
    const fixture = setup()
    fixture.web.update([openSesh('a'), openSesh('b')])
    await opened(fixture, 'a', 'jira.example.com/4821')
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'b', 'github.com')
    fixture.control.move(handleOf(fixture, 'jira'), { x: 1500, y: 600, width: 800, height: 600 })
    const saved = fixture.web.toSave()
    fixture.web.stop()
    return { fixture, saved }
  }

  /** A sesh started again on the same Edge, with the given seshes open. */
  function restarted(edge: FakeBrowserWindowControl, ...seshIds: string[]): Setup {
    const fixture = setup(true, edge)
    fixture.web.update(seshIds.map((id) => openSesh(id)))
    return fixture
  }

  it('saves each window with its Edge window and place', async () => {
    const { fixture, saved } = await firstRun()
    expect(saved).toHaveLength(3)
    expect(saved[0]).toMatchObject({
      seshId: 'a',
      address: 'https://jira.example.com/4821',
      handle: handleOf(fixture, 'jira').toString(),
      pid: 1,
      bounds: { x: 1500, y: 600, width: 800, height: 600 },
    })
  })

  it('takes back windows still open in Edge without opening any, also those of a sesh not open', async () => {
    const { fixture: first, saved } = await firstRun()
    const fixture = restarted(first.control, 'a')
    const edgeStarts = first.started.length
    await fixture.web.restore(saved)
    expect(first.started).toHaveLength(edgeStarts)
    expect(fixture.started).toEqual([])
    expect(fixture.web.all().map(({ id }) => id)).toEqual(saved.map(({ id }) => id))
    expect(fixture.web.windowsOf('a').map(({ title }) => title)).toEqual(['jira.example.com', 'notion.so'])
    expect(fixture.tags.map(({ windowId }) => windowId)).toEqual(saved.slice(0, 2).map(({ id }) => id))
    expect(fixture.web.all().map(({ openedAt }) => openedAt)).toEqual(saved.map(({ openedAt }) => openedAt))
  })

  it('opens again on its first page at its place, fitted to the screen, a window that is gone', async () => {
    const { fixture: first, saved } = await firstRun()
    first.control.closeWindow(handleOf(first, 'jira'))
    const fixture = restarted(first.control, 'a', 'b')
    const restoring = fixture.web.restore(saved)
    await vi.advanceTimersByTimeAsync(600)
    await restoring
    expect(fixture.started).toEqual([['C:\\Edge\\msedge.exe', '--new-window', 'https://jira.example.com/4821']])
    const reopened = fixture.web.browserWindowOf(saved[0]?.id ?? '')
    expect(reopened && first.control.placement(reopened)).toEqual({ x: 1120, y: 440, width: 800, height: 600 })
    expect(fixture.web.all()).toHaveLength(3)
  })

  it('does not reopen a gone window of a sesh that is not open', async () => {
    const { fixture: first, saved } = await firstRun()
    first.control.quit()
    const fixture = restarted(first.control, 'a')
    const restoring = fixture.web.restore(saved)
    await vi.advanceTimersByTimeAsync(1000)
    await restoring
    expect(fixture.started).toHaveLength(2)
    expect(fixture.web.windowsOf('b')).toEqual([])
  })

  it('lists the windows without opening any where Edge windows cannot be seen', async () => {
    const fixture = setup(false)
    fixture.web.update([openSesh('a')])
    await fixture.web.restore([{ id: 'w1', seshId: 'a', address: 'https://notion.so/', browser: 'edge' }])
    expect(fixture.started).toEqual([])
    expect(fixture.web.windowsOf('a')).toEqual([
      { id: 'w1', seshId: 'a', address: 'https://notion.so/', browser: 'edge', openedAt: 0 },
    ])
  })

  it('does not take back a saved window whose handle is no longer an Edge window, nor one window twice', async () => {
    const { fixture: first, saved } = await firstRun()
    const [jira, notion] = saved
    if (!jira || !notion) throw new Error('nothing saved')
    first.control.quit()
    const fixture = restarted(first.control, 'a')
    const restoring = fixture.web.restore([
      { ...jira, handle: '999999' },
      { ...notion, handle: jira.handle },
      { ...notion, id: 'copy', handle: jira.handle },
    ])
    await vi.advanceTimersByTimeAsync(5000)
    await restoring
    expect(fixture.started).toHaveLength(3)
    const handles = fixture.web.all().map(({ id }) => fixture.web.browserWindowOf(id)?.handle)
    expect(new Set(handles).size).toBe(3)
  })

  it('says when the user moves a window', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    await opened(fixture, 'a', 'notion.so')
    const moved = vi.fn()
    fixture.web.on('moved', moved)
    fixture.control.move(handleOf(fixture, 'notion'), { x: 5, y: 5, width: 500, height: 500 })
    expect(moved).toHaveBeenCalledTimes(1)
  })
})

describe('WebWindows opening in the background', () => {
  it('minimises the new window, which hands the keyboard back, and leaves a window already open where it is', async () => {
    const fixture = setup()
    fixture.web.update([openSesh('a')])
    const result = fixture.web.open('a', 'miro.com', undefined, { background: true })
    await vi.advanceTimersByTimeAsync(600)
    expect(await result).toMatchObject({ outcome: 'opened' })
    const handle = handleOf(fixture, 'miro.com')
    expect(fixture.control.calls).toEqual([['stepBack', handle]])
    expect(fixture.control.list().find((window) => window.handle === handle)?.foreground).toBe(false)
    fixture.control.calls.length = 0
    expect(fixture.web.showOpen('a', 'miro.com', undefined, { raise: false })).toBe(true)
    expect(fixture.control.calls).toEqual([])
    expect(fixture.web.showOpen('a', 'miro.com')).toBe(true)
    expect(fixture.control.calls).toEqual([['activate', handle]])
  })

  it('can open in the background where it sees browser windows or the extension is connected', () => {
    expect(setup().web.canOpenInBackground()).toBe(true)
    expect(setup(false).web.canOpenInBackground()).toBe(false)
    const tabs = new FakeBrowserTabs()
    const withExtension = setup(false, undefined, tabs)
    expect(withExtension.web.canOpenInBackground()).toBe(false)
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    expect(withExtension.web.canOpenInBackground()).toBe(true)
    expect(withExtension.web.canOpenInBackground('chrome')).toBe(true)
    withExtension.others.chrome = '/usr/bin/google-chrome'
    expect(withExtension.web.canOpenInBackground('chrome')).toBe(false)
  })

  it('cannot open in the background through an extension too old for it, and tells the user once', () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(true, undefined, tabs)
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    expect(fixture.web.canOpenInBackground()).toBe(true)
    tabs.backgroundOpens = false
    expect(fixture.web.canOpenInBackground()).toBe(false)
    expect(fixture.web.canOpenInBackground()).toBe(false)
    expect(fixture.notices).toHaveLength(1)
    expect(fixture.notices[0]).toContain('older version')
    // Another browser, where the extension has no part, still opens minimised.
    fixture.others.brave = 'C:\\Brave\\brave.exe'
    expect(fixture.web.canOpenInBackground('brave')).toBe(true)
  })

  it('opens nothing where the extension fails and sesh cannot keep a new window back', async () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(false, undefined, tabs)
    fixture.web.update([openSesh('a')])
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    const result = await fixture.web.open('a', 'miro.com', undefined, { background: true })
    expect(result).toMatchObject({ outcome: 'problem', problem: { kind: 'browser-did-not-open' } })
    expect(fixture.started).toEqual([])
  })
})

describe('WebWindows with the browser extension', () => {
  /** Sesh a with the extension connected in Edge; b is open too. */
  function connected() {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(true, undefined, tabs)
    fixture.web.update([openSesh('a'), openSesh('b')])
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    return { fixture, tabs }
  }

  /** Opens miro.com for sesh a in a new window and group, as the extension would, and reports it with `more` tabs. */
  async function openedInGroup(more: [string, number][] = []) {
    const { fixture, tabs } = connected()
    tabs.nextOpen = { windowKey: 'edge:1', tabId: 100, groupKey: 'edge:5' }
    // The extension opens the window, which Windows then lists.
    tabs.onOpen = () => fixture.control.openWindow(fakeTitle('miro.com', 'edge'), undefined, fakePid('edge'), 'edge')
    const opening = fixture.web.open('a', 'miro.com')
    await vi.advanceTimersByTimeAsync(600)
    tabs.onOpen = undefined
    const result = await opening
    if (result.outcome !== 'opened') throw new Error(result.problem.message)
    tabs.report([reportedWindow(1, [['miro.com', 5], ...more], { 5: 'a' }), reportedWindow(9, [['inbox.com', -1]])])
    return { fixture, tabs, window: result.window }
  }

  it('opens the first page in a new window in a new group named and coloured after the sesh, and owns the window', async () => {
    const { fixture, tabs, window } = await openedInGroup()
    expect(tabs.sent).toEqual([
      ['open', 'https://miro.com/', { browser: 'edge', group: { title: 'a', color: 'blue' } }],
    ])
    expect(fixture.started).toEqual([])
    expect(fixture.web.browserWindowOf(window.id)?.handle).toBe(handleOf(fixture, 'miro.com'))
    expect(fixture.web.toSave()[0]).toMatchObject({ extensionWindow: 'edge:1' })
    expect(fixture.web.windowsOf('a').map(({ tabs: shown }) => shown?.map(({ title }) => title))).toEqual([
      ['miro.com'],
    ])
  })

  it("opens later pages in the sesh's group, and says when a page is already in it", async () => {
    const { fixture, tabs } = await openedInGroup()
    tabs.nextOpen = { windowKey: 'edge:1', tabId: 101, groupKey: 'edge:5' }
    const result = await open(fixture, 'a', 'notion.so')
    expect(tabs.sent.at(-1)).toEqual(['open', 'https://notion.so/', { groupKey: 'edge:5' }])
    expect(result).toMatchObject({ outcome: 'opened', window: { address: 'https://notion.so/', seshId: 'a' } })
    expect(fixture.web.showOpen('a', 'miro.com')).toBe(true)
    expect(tabs.sent.at(-1)).toEqual(['show', 'edge:1', 100])
    expect(fixture.web.showOpen('b', 'miro.com')).toBe(false)
  })

  it('opens a page in the background through the extension, and never selects or raises one already open', async () => {
    const { fixture, tabs } = await openedInGroup()
    tabs.nextOpen = { windowKey: 'edge:1', tabId: 101, groupKey: 'edge:5' }
    fixture.control.calls.length = 0
    const opening = fixture.web.open('a', 'notion.so', undefined, { background: true })
    await vi.advanceTimersByTimeAsync(600)
    expect(await opening).toMatchObject({ outcome: 'opened' })
    expect(tabs.sent.at(-1)).toEqual(['open', 'https://notion.so/', { groupKey: 'edge:5' }, true])
    expect(fixture.web.showOpen('a', 'miro.com', undefined, { raise: false })).toBe(true)
    expect(tabs.sent.at(-1)?.[0]).toBe('open')
    expect(fixture.control.calls).toEqual([])
  })

  it('keeps a new window the extension opens in the background stepped back', async () => {
    const { fixture, tabs } = connected()
    tabs.nextOpen = { windowKey: 'edge:1', tabId: 100, groupKey: 'edge:5' }
    tabs.onOpen = () => fixture.control.openWindow(fakeTitle('miro.com', 'edge'), undefined, fakePid('edge'), 'edge')
    const opening = fixture.web.open('a', 'miro.com', undefined, { background: true })
    await vi.advanceTimersByTimeAsync(600)
    expect(await opening).toMatchObject({ outcome: 'opened' })
    expect(tabs.sent[0]?.[3]).toBe(true)
    expect(fixture.control.calls).toEqual([['stepBack', handleOf(fixture, 'miro.com')]])
  })

  it("lists exactly the tabs in the sesh's groups: a tab dragged in joins, one dragged out leaves", async () => {
    const { fixture, tabs, window } = await openedInGroup([
      ['board.com', 5],
      ['news.com', -1],
    ])
    const shown = () =>
      fixture.web.windowsOf('a').map(({ id, tabs: listed }) => [id, listed?.map(({ title }) => title)])
    expect(shown()).toEqual([[window.id, ['miro.com', 'board.com']]])
    // The user drags the group's board tab into another window, and the news tab into the group.
    tabs.report([
      reportedWindow(
        1,
        [
          ['miro.com', 5],
          ['news.com', 5],
        ],
        { 5: 'a' },
      ),
      reportedWindow(2, [['board.com', 6]], { 6: 'a' }),
    ])
    expect(shown()).toEqual([
      [window.id, ['miro.com', 'news.com']],
      ['a@edge:2', ['board.com']],
    ])
    expect(fixture.web.windowsOf('b')).toEqual([])
  })

  it("selects and closes only tabs of an open sesh's groups, and brings an owned window forward", async () => {
    const { fixture, tabs, window } = await openedInGroup([['board.com', 5]])
    tabs.sent.length = 0
    fixture.control.calls.length = 0
    fixture.web.showTab(window.id, 101)
    fixture.web.closeTab(window.id, 101)
    // Not the sesh's: a tab outside its groups, a tab id it does not hold, and no such window.
    fixture.web.closeTab(window.id, 900)
    fixture.web.closeTab(window.id, 999)
    fixture.web.closeTab('b@edge:9', 900)
    expect(tabs.sent).toEqual([
      ['show', 'edge:1', 101],
      ['close', 'edge:1', 101],
    ])
    expect(fixture.control.calls).toEqual([['activate', handleOf(fixture, 'miro.com')]])
    fixture.web.update([openSesh('b')])
    fixture.web.closeTab(window.id, 100)
    expect(tabs.sent).toHaveLength(2)
  })

  it('shows the window as one tab again when the extension goes, and keeps windows opened without it as they are', async () => {
    const { fixture, tabs, window } = await openedInGroup()
    tabs.report([])
    expect(fixture.web.windowsOf('a')).toEqual([expect.objectContaining({ id: window.id, title: 'miro.com' })])
    expect(fixture.web.windowsOf('a')[0]?.tabs).toBeUndefined()
    const plain = setup()
    plain.web.update([openSesh('a')])
    await opened(plain, 'a', 'jira.com')
    expect(plain.web.windowsOf('a')[0]?.tabs).toBeUndefined()
  })

  it('forgets when it first saw a window that leaves the report, so one the browser numbers the same starts afresh', async () => {
    const { fixture, tabs } = await openedInGroup()
    const elsewhere = () => fixture.web.windowsOf('a').find(({ id }) => id === 'a@edge:2')?.openedAt
    tabs.report([...tabs.reported, reportedWindow(2, [['board.com', 5]])])
    const first = elsewhere()
    tabs.report(tabs.reported.filter(({ key }) => key !== 'edge:2'))
    expect(elsewhere()).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1000)
    tabs.report([...tabs.reported, reportedWindow(2, [['board.com', 5]])])
    expect(elsewhere()).toBe((first ?? 0) + 1000)
  })

  it('opens the normal way when the extension fails to open the page', async () => {
    const { fixture, tabs } = connected()
    const window = await opened(fixture, 'a', 'miro.com')
    expect(tabs.sent).toEqual([
      ['open', 'https://miro.com/', { browser: 'edge', group: { title: 'a', color: 'blue' } }],
    ])
    expect(fixture.started).toHaveLength(1)
    expect(window.tabs).toBeUndefined()
    expect(fixture.warnings).toEqual([
      'Opened a page on miro.com in a plain Microsoft Edge window, not in a tab group: opening it in a new window failed (the extension answered open-failed).',
    ])
  })

  it("opens a later page in a new window in a new group when the sesh's group cannot take it", async () => {
    const { fixture, tabs } = await openedInGroup()
    tabs.nextOpen = undefined
    tabs.laterOpens = [{ windowKey: 'edge:2', tabId: 200, groupKey: 'edge:6' }]
    tabs.onOpen = () => fixture.control.openWindow(fakeTitle('notion.so', 'edge'), undefined, fakePid('edge'), 'edge')
    const result = await open(fixture, 'a', 'notion.so')
    expect(tabs.sent.slice(-2)).toEqual([
      ['open', 'https://notion.so/', { groupKey: 'edge:5' }],
      ['open', 'https://notion.so/', { browser: 'edge', group: { title: 'a', color: 'blue' } }],
    ])
    expect(result).toMatchObject({ outcome: 'opened', window: { address: 'https://notion.so/', seshId: 'a' } })
    expect(fixture.started).toEqual([])
    expect(fixture.warnings).toEqual([])
  })

  it('tells the user once per browser that the extension used there is off while that browser runs', async () => {
    const { fixture, tabs } = connected()
    fixture.others.chrome = 'C:/Chrome/chrome.exe'
    tabs.report([])
    // Edge is closed: sesh starts it the plain way, and only the warning says why.
    await opened(fixture, 'a', 'miro.com')
    expect(fixture.notices).toEqual([])
    expect(fixture.warnings).toHaveLength(1)
    await opened(fixture, 'a', 'notion.so')
    await opened(fixture, 'a', 'jira.com')
    expect(fixture.notices).toEqual([
      'The browser extension is not connected in Microsoft Edge, so this page opened in its own window. Settings > Browser extension says how to turn it on.',
    ])
    // Chrome never had the extension: pages open there the plain way with nothing said.
    await opened(fixture, 'a', 'figma.com', 'chrome')
    await opened(fixture, 'a', 'trello.com', 'chrome')
    expect(fixture.notices).toHaveLength(1)
    expect(fixture.warnings).toHaveLength(3)
  })

  it("counts a browser holding a sesh's saved group as one the extension was used in", async () => {
    const fixture = setup(true, undefined, new FakeBrowserTabs())
    fixture.web.restoreGroups([{ key: 'c1:5', seshId: 'a', browser: 'chrome', windowKey: 'c1:1', tabs: [] }])
    fixture.others.chrome = 'C:/Chrome/chrome.exe'
    await opened(fixture, 'a', 'miro.com')
    await opened(fixture, 'a', 'miro.com', 'chrome')
    await opened(fixture, 'a', 'notion.so', 'chrome')
    expect(fixture.warnings).toHaveLength(2)
    expect(fixture.notices).toEqual([expect.stringContaining('not connected in Google Chrome')])
  })

  it('says why a page opened the plain way when the extension is not connected in its browser', async () => {
    const { fixture, tabs } = connected()
    tabs.report([reportedWindow(9, [['inbox.com', -1]], {}, 'chrome')])
    await opened(fixture, 'a', 'miro.com')
    expect(tabs.sent).toEqual([])
    expect(fixture.warnings).toEqual([
      'Opened a page on miro.com in a plain Microsoft Edge window, not in a tab group: the extension is not connected in Microsoft Edge (it is in Google Chrome).',
    ])
  })

  it('tells the page in view: the group tab looked at last, or the opened address without the extension', async () => {
    const { fixture, tabs } = await openedInGroup([['board.com', 5]])
    const [, board] = tabs.reported[0]?.tabs ?? []
    if (board) board.lastAccessed = 10
    expect(fixture.web.pageInView('a')).toEqual({ title: 'board.com', address: 'https://board.com/', current: true })
    tabs.report([])
    expect(fixture.web.pageInView('a')).toEqual({ title: 'miro.com', address: 'https://miro.com/', current: false })
    expect(fixture.web.pageInView('b')).toBeUndefined()
  })

  it('lists the open seshes for the Move to sesh menu, with their group colours', () => {
    const { tabs } = connected()
    expect(tabs.seshes).toEqual([
      { id: 'a', name: 'a', color: 'blue' },
      { id: 'b', name: 'b', color: 'orange' },
    ])
  })

  it('tells apart two open seshes of the same name in the menu by their folders', () => {
    const named = (id: string, folder: string): OpenSesh => openSesh(id, { title: 'Refund', folder })
    expect(menuSeshesOf([named('a', '/work/support'), named('b', '/work/billing'), openSesh('c')])).toEqual([
      { id: 'a', name: 'Refund (support)', color: 'blue' },
      { id: 'b', name: 'Refund (billing)', color: 'orange' },
      { id: 'c', name: 'c', color: 'green' },
    ])
  })

  it("collapses the other seshes' groups when the shown sesh changes, also where windows cannot be moved", () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(false, undefined, tabs)
    fixture.web.update([openSesh('a'), openSesh('b')])
    tabs.report([
      reportedWindow(1, [['miro.com', 5]], { 5: 'a' }),
      reportedWindow(
        2,
        [
          ['jira.com', 6],
          ['news.com', -1],
        ],
        { 6: 'b' },
      ),
    ])
    tabs.sent.length = 0
    fixture.web.switchTo('a')
    expect(tabs.sent).toEqual([['collapse', 'edge:6', true]])
    // Shown again, the groups stay as the user set them since.
    fixture.web.switchTo('a')
    expect(tabs.sent).toHaveLength(1)
  })

  it("collapses the other seshes' groups once the extension first reports, when a sesh was shown before", () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(false, undefined, tabs)
    fixture.web.update([openSesh('a'), openSesh('b')])
    fixture.web.switchTo('a')
    fixture.web.restoreGroups([{ key: 'edge:6', seshId: 'b' }])
    tabs.report([
      reportedWindow(1, [['miro.com', -1]]),
      reportedWindow(
        2,
        [
          ['jira.com', 6],
          ['news.com', -1],
        ],
        { 6: 'b' },
      ),
    ])
    expect(tabs.sent.filter(([kind]) => kind === 'collapse')).toEqual([['collapse', 'edge:6', true]])
    tabs.report(tabs.reported)
    expect(tabs.sent.filter(([kind]) => kind === 'collapse')).toHaveLength(1)
  })

  it("moves a tab into the sesh's group in its window, or a new group there that the sesh then owns", async () => {
    const { fixture, tabs } = await openedInGroup()
    tabs.sent.length = 0
    tabs.emit('move', 'edge:1', 900, 'a')
    tabs.nextGroup = 'edge:7'
    tabs.emit('move', 'edge:9', 900, 'a')
    // Not an open sesh.
    tabs.emit('move', 'edge:9', 900, 'gone')
    await vi.advanceTimersByTimeAsync(0)
    expect(tabs.sent).toEqual([
      ['group-tab', 'edge:1', 900, { groupKey: 'edge:5' }],
      ['group-tab', 'edge:9', 900, { group: { title: 'a', color: 'blue' } }],
    ])
    tabs.report([reportedWindow(1, [['miro.com', 5]], { 5: 'a' }), reportedWindow(9, [['inbox.com', 7]], { 7: 'a' })])
    expect(fixture.web.windowsOf('a').map(({ id, tabs: shown }) => [id, shown?.map(({ title }) => title)])).toEqual([
      [expect.any(String), ['miro.com']],
      ['a@edge:9', ['inbox.com']],
    ])
  })
})

describe('pickNewWindow', () => {
  const listed = (handle: bigint, title: string, foreground = false) => ({
    handle,
    pid: 1,
    browser: 'edge' as const,
    title,
    foreground,
  })

  it('takes the new window titled after the address, leaving windows Edge restored on its own', () => {
    const fresh = [listed(1n, 'Inbox - Outlook', true), listed(2n, 'Ticket 4821 - jira.example.com')]
    expect(pickNewWindow(fresh, 'https://www.jira.example.com/4821')?.handle).toBe(2n)
  })

  it('takes the one with the keyboard, else the top one, when none is titled after the address', () => {
    expect(pickNewWindow([listed(1n, 'A'), listed(2n, 'B', true)], 'https://notion.so/')?.handle).toBe(2n)
    expect(pickNewWindow([listed(1n, 'A'), listed(2n, 'B')], 'https://notion.so/')?.handle).toBe(1n)
    expect(pickNewWindow([], 'https://notion.so/')).toBeUndefined()
  })
})

describe('WebWindows bringing groups back after the browser restarts', () => {
  const kept = {
    browser: 'edge' as const,
    windowKey: 'old1234:1',
    tabs: [
      { address: 'https://miro.com/board', title: 'Board' },
      { address: 'https://notion.so/page2', title: 'Page 2' },
    ],
    seenAt: 100_000,
  }
  const urls = ['https://miro.com/board', 'https://notion.so/page2']
  const look = { title: 'a', color: 'blue' }
  const savedWindow: SavedWebWindow = {
    id: 'w1',
    seshId: 'a',
    address: 'https://miro.com/',
    browser: 'edge',
    handle: '999',
    pid: 1,
    extensionWindow: 'old1234:1',
  }
  const restores = (tabs: FakeBrowserTabs) => tabs.sent.filter(([kind]) => kind === 'restore-group')

  /** sesh starting again with sesh a open, its window and group from a browser run that is gone. */
  async function restarted() {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(true, undefined, tabs)
    fixture.web.update([openSesh('a')])
    fixture.web.restoreGroups([{ key: 'old1234:5', seshId: 'a', ...kept }])
    await fixture.web.restore([savedWindow])
    return { fixture, tabs }
  }

  /** The extension makes the window as it brings the group back. */
  function bringsBack(fixture: Setup, tabs: FakeBrowserTabs): void {
    tabs.nextRestore = { windowKey: 'edge:1', groupKey: 'edge:5', requestId: 1 }
    tabs.onOpen = () => fixture.control.openWindow(fakeTitle('miro.com', 'edge'), undefined, fakePid('edge'), 'edge')
  }

  it('brings the group back with its pages through the extension, in the window it waited for', async () => {
    const { fixture, tabs } = await restarted()
    expect(fixture.started).toEqual([])
    bringsBack(fixture, tabs)
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    expect(tabs.sent).toEqual([])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS + 600)
    expect(tabs.sent).toEqual([['restore-group', 'edge', { group: look, urls, closedAfter: 40_000 }]])
    expect(fixture.web.toSave()).toEqual([expect.objectContaining({ id: 'w1', extensionWindow: 'edge:1' })])
    expect(fixture.web.browserWindowOf('w1')?.handle).toBe(handleOf(fixture, 'miro.com'))
    expect(fixture.web.groupsToSave().map(({ key }) => key)).toEqual(['edge:5'])
    // Brought back once only.
    tabs.report(tabs.reported)
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS)
    expect(tabs.sent).toHaveLength(1)
  })

  it('waits until the browser stops reopening windows before bringing a group back', async () => {
    const { fixture, tabs } = await restarted()
    bringsBack(fixture, tabs)
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS - 500)
    tabs.report([reportedWindow(9, [['inbox.com', -1]]), reportedWindow(8, [['news.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS - 500)
    expect(restores(tabs)).toEqual([])
    await vi.advanceTimersByTimeAsync(600)
    expect(restores(tabs)).toHaveLength(1)
  })

  it('brings back the web tabs of a group whose browser restarts while sesh runs', async () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(true, undefined, tabs)
    fixture.web.update([openSesh('a')])
    fixture.web.restoreGroups([{ key: 'old1234:5', seshId: 'a' }])
    const before = reportedWindow(1, [
      ['miro.com', 5],
      ['newtab', 5],
    ])
    before.key = 'old1234:1'
    const newTab = before.tabs[1]
    if (newTab) newTab.url = 'edge://newtab/'
    tabs.report([before])
    expect(fixture.web.groupsToSave()[0]?.tabs).toEqual([{ address: 'https://miro.com/', title: 'miro.com' }])
    // The browser closes and starts again as a new run.
    tabs.report([])
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS)
    expect(restores(tabs)).toEqual([
      ['restore-group', 'edge', expect.objectContaining({ group: look, urls: ['https://miro.com/'] })],
    ])
  })

  it('brings the group back once its sesh opens, when the browser reported first', async () => {
    const tabs = new FakeBrowserTabs()
    const fixture = setup(true, undefined, tabs)
    fixture.web.restoreGroups([{ key: 'old1234:5', seshId: 'a', ...kept }])
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS)
    expect(tabs.sent).toEqual([])
    fixture.web.update([openSesh('a')])
    await vi.advanceTimersByTimeAsync(0)
    expect(restores(tabs)).toHaveLength(1)
  })

  it('takes the group the browser brought back itself, opening nothing more', async () => {
    const { fixture, tabs } = await restarted()
    tabs.report([reportedWindow(3, [['miro.com', 7]], { 7: 'a' })])
    await vi.advanceTimersByTimeAsync(2 * RESTORE_WAIT_MS + RESTORE_SETTLE_MS)
    expect(restores(tabs)).toEqual([])
    expect(fixture.started).toEqual([])
    expect(fixture.web.windowsOf('a').map(({ id }) => id)).toEqual(['a@edge:3'])
  })

  it('closes what it brought back when the browser reopened the group meanwhile, or the sesh closed', async () => {
    const { fixture, tabs } = await restarted()
    bringsBack(fixture, tabs)
    // The browser's own copy shows up while the extension restores.
    tabs.onOpen = () => {
      tabs.reported = [...tabs.reported, reportedWindow(3, [['miro.com', 7]], { 7: 'a' })]
    }
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS + 600)
    expect(tabs.sent.map(([kind]) => kind)).toEqual(['restore-group', 'take-back'])
    expect(fixture.web.toSave()).toEqual([])

    const second = await restarted()
    bringsBack(second.fixture, second.tabs)
    second.tabs.onOpen = () => second.fixture.web.update([])
    second.tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS + 600)
    expect(second.tabs.sent.map(([kind]) => kind)).toEqual(['restore-group', 'take-back'])
  })

  it("opens the window the old way on all its group's pages when the extension cannot bring it back", async () => {
    const { fixture, tabs } = await restarted()
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS + 600)
    expect(restores(tabs)).toHaveLength(1)
    expect(fixture.started).toEqual([['C:\\Edge\\msedge.exe', '--new-window', ...urls]])
    expect(fixture.web.toSave()).toEqual([expect.objectContaining({ id: 'w1' })])
  })

  it('starts the browser for the extension to bring the group back, then opens the old way when it does not come', async () => {
    const { fixture, tabs } = await restarted()
    await vi.advanceTimersByTimeAsync(RESTORE_WAIT_MS)
    expect(fixture.started).toEqual([['C:\\Edge\\msedge.exe']])
    await vi.advanceTimersByTimeAsync(RESTORE_WAIT_MS + 600)
    expect(fixture.started.at(-1)).toEqual(['C:\\Edge\\msedge.exe', '--new-window', ...urls])
    expect(fixture.web.toSave()).toEqual([expect.objectContaining({ id: 'w1' })])
    expect(fixture.web.toSave()[0]?.extensionWindow).toBeUndefined()
    // The extension coming later brings nothing back twice.
    tabs.report([reportedWindow(9, [['inbox.com', -1]])])
    await vi.advanceTimersByTimeAsync(RESTORE_SETTLE_MS)
    expect(tabs.sent).toEqual([])
  })
})
