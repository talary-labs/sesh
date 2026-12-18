import { beforeEach, describe, expect, it } from 'vitest'
import { NO_BACKGROUND_WORK, type OpenSesh, type Sesh } from '../../shared/sesh'
import { FakeWindow } from '../test/fake-window'
import { FloatingWindows } from './floating-windows'
import type { Rect } from './placement'
import { SeshWindows } from './sesh-windows'

const screen: Rect = { x: 0, y: 0, width: 1920, height: 1040 }

function sesh(id: string): Sesh {
  return {
    id,
    folder: `/work/${id}`,
    conversationId: `c-${id}`,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
  }
}

describe('SeshWindows', () => {
  let main: FakeWindow
  let floating: FloatingWindows
  let windows: SeshWindows
  let screensChanged: () => void
  /** Each web switch, with how often each window had been raised by then. */
  let webSwitches: { seshId: string; raisedBefore: number; below?: bigint; shownWith?: readonly string[] }[]
  /** The seshes of the one split, when there is one. */
  let together: string[]
  let lookedAt: string[]
  /** Whether one pane of the split fills it, the others hidden. */
  let maximised: boolean
  let open: Map<string, OpenSesh>
  let shownTabs: string[]

  beforeEach(() => {
    open = new Map(
      ['a', 'b'].map((id) => [
        id,
        {
          sesh: sesh(id),
          status: { state: 'running' },
          terminals: [{ id: `${id}/t1`, number: 1, shell: 'sh', openedAt: 0 }],
          markdown: [],
          shownTabId: id,
          activity: 'idle',
          background: NO_BACKGROUND_WORK,
        },
      ]),
    )
    shownTabs = []
    main = new FakeWindow('main', screen, 'sesh')
    webSwitches = []
    together = []
    lookedAt = []
    maximised = false
    floating = new FloatingWindows({
      createWindow: (seshId, bounds, title) => new FakeWindow(seshId, bounds, title),
      screens: { workAreas: () => [screen], primaryWorkArea: () => screen, workAreaMatching: () => screen },
      mainWindowBounds: () => screen,
      isQuitting: () => false,
    })
    windows = new SeshWindows({
      main,
      floating,
      openSesh: (seshId) => open.get(seshId),
      showTab: (tabId) => {
        shownTabs.push(tabId)
        const shown = open.get(tabId.split('/')[0] ?? '')
        if (shown) shown.shownTabId = tabId
      },
      onScreensChanged: (listener) => (screensChanged = listener),
      web: {
        switchTo: (seshId, below, shownWith) => {
          const raised = [main, ...['a', 'b'].map((id) => floating.windowOf(id) as FakeWindow | undefined)]
          const raisedBefore = raised.reduce((sum, w) => sum + (w ? w.focused + w.movedToTop : 0), 0)
          webSwitches.push({ seshId, raisedBefore, below, ...(shownWith?.length ? { shownWith } : {}) })
        },
      },
      shownWith: (seshId) => (together.includes(seshId) && !maximised ? together : [seshId]),
      panesWith: (seshId) => (together.includes(seshId) ? together : [seshId]),
      onShown: (seshId) => lookedAt.push(seshId),
      onLookedAt: (seshId) => lookedAt.push(seshId),
    })
  })

  const floatingWindow = (seshId: string): FakeWindow => floating.windowOf(seshId) as FakeWindow

  it('knows the user looks at the sesh the focused main window shows, or at a focused floating sesh', () => {
    windows.bringForward('a', { takeKeyboard: true })
    expect(windows.isLookingAt('a')).toBe(false)
    main.hasKeyboard = true
    expect(windows.isLookingAt('a')).toBe(true)
    expect(windows.isLookingAt('b')).toBe(false)
    windows.toggleFloating('b')
    // Bringing a floating sesh forward leaves the main window showing the sesh it showed.
    windows.bringForward('b', { takeKeyboard: false })
    expect(windows.isLookingAt('a')).toBe(true)
    main.hasKeyboard = false
    floatingWindow('b').hasKeyboard = true
    expect(windows.isLookingAt('b')).toBe(true)
    expect(windows.isLookingAt('a')).toBe(false)
  })

  it('knows the user looks at every sesh of the split the focused main window shows', () => {
    together = ['a', 'b']
    main.hasKeyboard = true
    windows.bringForward('a', { takeKeyboard: true })
    expect(windows.isLookingAt('a')).toBe(true)
    expect(windows.isLookingAt('b')).toBe(true)
    expect(lookedAt).toEqual(['a', 'b'])
    expect(webSwitches.at(-1)).toMatchObject({ seshId: 'a', shownWith: ['b'] })
    main.hasKeyboard = false
    expect(windows.isLookingAt('b')).toBe(false)
  })

  it('looks at a sesh that joins the shown split, and shows its web windows with it', () => {
    main.hasKeyboard = true
    windows.bringForward('a', { takeKeyboard: true })
    expect(windows.isLookingAt('b')).toBe(false)
    lookedAt = []
    together = ['a', 'b']
    windows.shownSplitChanged()
    expect(lookedAt).toEqual(['a', 'b'])
    expect(webSwitches.at(-1)).toMatchObject({ seshId: 'a', shownWith: ['b'] })
    together = []
    windows.shownSplitChanged()
    expect(windows.isLookingAt('b')).toBe(false)
    expect(webSwitches.at(-1)?.shownWith).toBeUndefined()
  })

  it('looks only at the maximised pane of a split, and still moves to a pane that stays when it leaves', () => {
    together = ['a', 'b']
    maximised = true
    main.hasKeyboard = true
    windows.bringForward('a', { takeKeyboard: true })
    expect(windows.isLookingAt('a')).toBe(true)
    expect(windows.isLookingAt('b')).toBe(false)
    expect(webSwitches.at(-1)?.shownWith).toBeUndefined()
    main.webContents.sent.length = 0
    windows.leavingSplit('a')
    expect(main.webContents.sent[0]).toEqual(['seshes:show-requested', 'b'])
  })

  it('tells its main window from any other window', () => {
    expect(windows.isMain(main.webContents)).toBe(true)
    windows.toggleFloating('a')
    expect(windows.isMain(floatingWindow('a').webContents)).toBe(false)
    main.closed = true
    expect(windows.isMain(main.webContents)).toBe(false)
  })

  it('moves to a pane that stays when the shown sesh is about to leave its split', () => {
    together = ['a', 'b']
    windows.bringForward('b', { takeKeyboard: true })
    main.webContents.sent.length = 0
    windows.leavingSplit('a')
    expect(main.webContents.sent).toEqual([])
    windows.leavingSplit('b')
    expect(main.webContents.sent).toEqual([
      ['seshes:show-requested', 'a'],
      ['terminal:focus', 'a'],
    ])
  })

  it('brings a docked sesh forward in the main window, which shows it', () => {
    main.minimised = true
    windows.bringForward('a', { takeKeyboard: true })
    expect(main.minimised).toBe(false)
    expect(main.focused).toBe(1)
    expect(main.webContents.sent).toEqual([
      ['seshes:show-requested', 'a'],
      ['terminal:focus', 'a'],
    ])
  })

  it('brings a floating sesh forward in its own window, even before its terminal is shown there', () => {
    windows.toggleFloating('a')
    const window = floatingWindow('a')
    window.minimised = true
    windows.bringForward('a', { takeKeyboard: true })
    expect(window.minimised).toBe(false)
    expect(window.focused).toBe(1)
    expect(window.webContents.sent).toEqual([['terminal:focus', 'a']])
    expect(main.focused).toBe(0)
    expect(main.webContents.sent).toEqual([])
  })

  it('raises a floating window without the keyboard when switching by keyboard', () => {
    windows.toggleFloating('a')
    const window = floatingWindow('a')
    window.minimised = true
    windows.bringForward('a', { takeKeyboard: false })
    expect(window.minimised).toBe(false)
    expect(window.movedToTop).toBe(1)
    expect(window.focused).toBe(0)
    expect(window.webContents.sent).toEqual([])
  })

  it("raises the terminal's window, then the sesh's web windows below it, with and without the keyboard", () => {
    windows.bringForward('a', { takeKeyboard: true })
    windows.bringForward('b', { takeKeyboard: false })
    expect(webSwitches).toEqual([
      { seshId: 'a', raisedBefore: 1, below: BigInt(main.handle) },
      { seshId: 'b', raisedBefore: 2, below: BigInt(main.handle) },
    ])
    expect(main.focused).toBe(1)
    expect(main.movedToTop).toBe(1)
  })

  it("puts a floating sesh's web windows below its floating window", () => {
    windows.toggleFloating('a')
    windows.bringForward('a', { takeKeyboard: false })
    expect(webSwitches).toEqual([{ seshId: 'a', raisedBefore: 1, below: BigInt(floatingWindow('a').handle) }])
    expect(floatingWindow('a').movedToTop).toBe(1)
  })

  it('toggles floating, and docking back shows the sesh in the main window with the keyboard', () => {
    windows.toggleFloating('a')
    expect(windows.floatingTabIds()).toEqual(['a'])
    windows.toggleFloating('a')
    expect(windows.floatingTabIds()).toEqual([])
    expect(main.focused).toBe(1)
    expect(main.webContents.sent).toEqual([
      ['seshes:show-requested', 'a'],
      ['terminal:focus', 'a'],
    ])
  })

  it('does not float a sesh or a terminal that is not open', () => {
    windows.toggleFloating('gone')
    windows.toggleFloating('a/t9')
    expect(windows.floatingTabIds()).toEqual([])
  })

  it('floats a terminal on its own, named after it and the sesh, and brings it forward when it is shown', () => {
    windows.toggleFloating('a/t1')
    expect(windows.floatingTabIds()).toEqual(['a/t1'])
    expect(floatingWindow('a/t1').title).toBe('Terminal 1 · a')
    windows.bringForward('a', { takeKeyboard: true })
    expect(main.focused).toBe(1)

    const shown = open.get('a')
    if (shown) shown.shownTabId = 'a/t1'
    windows.bringForward('a', { takeKeyboard: true })
    expect(floatingWindow('a/t1').focused).toBe(1)
    expect(floatingWindow('a/t1').webContents.sent).toEqual([['terminal:focus', 'a/t1']])
  })

  it('docking a terminal back shows its tab in the main window with the keyboard', () => {
    windows.toggleFloating('a/t1')
    floatingWindow('a/t1').close()
    expect(shownTabs).toEqual(['a/t1'])
    expect(main.focused).toBe(1)
    expect(main.webContents.sent).toEqual([
      ['seshes:show-requested', 'a'],
      ['terminal:focus', 'a/t1'],
    ])
  })

  it('does not float a restored conversation that has no screen, but floats its terminals', () => {
    const b = open.get('b')
    if (b) b.status = { state: 'ended', exitCode: 0, unexpected: false, restored: {} }
    windows.toggleFloating('b')
    windows.toggleFloating('b/t1')
    expect(floating.tabIds()).toEqual(['b/t1'])
  })

  it('moves floating windows onto a connected screen when screens change', () => {
    windows.toggleFloating('a')
    floatingWindow('a').setBounds({ x: 5000, y: 100, width: 600, height: 400 })
    screensChanged()
    expect(floatingWindow('a').bounds.x).toBe(1320)
  })
})
