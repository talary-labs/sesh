import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NO_BACKGROUND_WORK, type OpenSesh, type Sesh } from '../../shared/sesh'
import { FakeWindow } from '../test/fake-window'
import { FloatingWindows, type Screens } from './floating-windows'
import type { Rect } from './placement'

const laptop: Rect = { x: 0, y: 0, width: 1920, height: 1040 }
const second: Rect = { x: 1920, y: 0, width: 2560, height: 1400 }

function sesh(id: string, title?: string): Sesh {
  return {
    id,
    folder: `/work/${id}`,
    ...(title ? { title } : {}),
    conversationId: `c-${id}`,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
  }
}

function open(...seshes: Sesh[]): OpenSesh[] {
  return seshes.map((s) => ({
    sesh: s,
    status: { state: 'running' },
    terminals: [],
    markdown: [],
    shownTabId: s.id,
    activity: 'idle',
    background: NO_BACKGROUND_WORK,
  }))
}

describe('FloatingWindows', () => {
  let created: FakeWindow[]
  let workAreas: Rect[]
  let quitting: boolean
  let floating: FloatingWindows
  let changes: string[][]
  let docked: string[]

  const windowOf = (seshId: string): FakeWindow | undefined =>
    created.findLast((window) => window.seshId === seshId && !window.closed)

  beforeEach(() => {
    created = []
    workAreas = [laptop, second]
    quitting = false
    changes = []
    docked = []
    const screens: Screens = {
      workAreas: () => workAreas,
      primaryWorkArea: () => laptop,
      workAreaMatching: () => laptop,
    }
    floating = new FloatingWindows({
      createWindow: (seshId, bounds, title) => {
        const window = new FakeWindow(seshId, bounds, title)
        created.push(window)
        return window
      },
      screens,
      mainWindowBounds: () => ({ x: 100, y: 50, width: 1200, height: 800 }),
      isQuitting: () => quitting,
    })
    floating.on('changed', (ids) => changes.push(ids))
    floating.on('docked', (seshId) => docked.push(seshId))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('opens one window per sesh, named after it, beside the main window', () => {
    floating.float(sesh('a', 'Ticket 4821 refund'))
    floating.float(sesh('b'))
    floating.float(sesh('a'))
    expect(created.map((w) => w.title)).toEqual(['Ticket 4821 refund · a', 'b'])
    expect(floating.tabIds()).toEqual(['a', 'b'])
    expect(changes).toEqual([['a'], ['a', 'b']])
    // The second first float is shifted, so it does not cover the first.
    expect(created[1]?.bounds.x).toBe((created[0]?.bounds.x ?? 0) + 32)
  })

  it('docks when the window is docked or closed by the user', () => {
    floating.float(sesh('a'))
    floating.float(sesh('b'))
    floating.dock('a')
    windowOf('b')?.close()
    expect(docked).toEqual(['a', 'b'])
    expect(floating.tabIds()).toEqual([])
    expect(changes.at(-1)).toEqual([])
  })

  it('opens a new window when floated again while the old one is still closing', () => {
    floating.float(sesh('a'))
    const closing = windowOf('a')
    closing?.beginClose()
    expect(floating.isFloating('a')).toBe(false)
    floating.float(sesh('a'))
    expect(created).toHaveLength(2)
    closing?.close()
    expect(floating.windowOf('a')).toBe(created[1])
    // The old window's close was a dock, but the sesh floats again, so the main window is left alone.
    expect(docked).toEqual([])
  })

  it('closes the window of a sesh that closed, without docking it, and forgets its place', () => {
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 300, y: 300, width: 700, height: 500 })
    floating.dock('a')
    floating.float(sesh('b'))
    floating.update(open())
    expect(floating.tabIds()).toEqual([])
    expect(docked).toEqual(['a'])
    expect(floating.snapshot()).toEqual([])
  })

  it('does not dock windows that close while sesh quits, even when their sesh closes too', () => {
    floating.float(sesh('a'))
    floating.float(sesh('b'))
    quitting = true
    windowOf('a')?.close()
    floating.update(open())
    expect(docked).toEqual([])
    expect(floating.tabIds()).toEqual([])
  })

  it("floats a sesh's terminal apart from its conversation, and closes it without docking when its tab closes", () => {
    const a = sesh('a', 'Refund')
    floating.float(a)
    floating.float(a, { id: 'a/t1', label: 'Terminal 1' })
    expect(created.map((w) => w.title)).toEqual(['Refund · a', 'Terminal 1 · Refund · a'])
    expect(floating.tabIds()).toEqual(['a', 'a/t1'])

    floating.update([
      {
        sesh: a,
        status: { state: 'running' },
        terminals: [],
        markdown: [],
        shownTabId: 'a',
        activity: 'idle',
        background: NO_BACKGROUND_WORK,
      },
    ])
    expect(floating.tabIds()).toEqual(['a'])
    expect(docked).toEqual([])
  })

  it('renames a window when its sesh gets a title', () => {
    floating.float(sesh('a'))
    floating.update(open(sesh('a', 'Ticket 4821 refund')))
    expect(windowOf('a')?.title).toBe('Ticket 4821 refund · a')
  })

  it('opens a sesh floating again at its last place, size and maximised state', () => {
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    windowOf('a')?.maximize()
    floating.dock('a')
    floating.float(sesh('a'))
    expect(windowOf('a')?.bounds).toEqual({ x: 2500, y: 300, width: 700, height: 500 })
    expect(windowOf('a')?.maximised).toBe(true)
  })

  it('records the place once moving stops, so it is known without a clean close', () => {
    vi.useFakeTimers()
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    // The window is gone without closing (sesh ended abruptly); the place recorded after the move is kept.
    created[0]?.removeAllListeners('close')
    vi.advanceTimersByTime(500)
    created[0]?.close()
    floating.float(sesh('a'))
    expect(windowOf('a')?.bounds).toEqual({ x: 2500, y: 300, width: 700, height: 500 })
  })

  it('opens on a connected screen when the last place is on a screen that is gone', () => {
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    floating.dock('a')
    workAreas = [laptop]
    floating.float(sesh('a'))
    expect(windowOf('a')?.bounds).toEqual({ x: 1220, y: 300, width: 700, height: 500 })
  })

  it('moves windows off every screen onto one when a screen goes, leaving maximised and visible ones', () => {
    floating.float(sesh('a'))
    floating.float(sesh('b'))
    floating.float(sesh('c'))
    windowOf('a')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    windowOf('c')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    windowOf('c')?.maximize()
    const before = windowOf('b')?.bounds
    workAreas = [laptop]
    floating.keepOnScreens()
    expect(windowOf('a')?.bounds).toEqual({ x: 1220, y: 300, width: 700, height: 500 })
    expect(windowOf('b')?.bounds).toBe(before)
    expect(windowOf('c')?.bounds.x).toBe(2500)
  })

  it('gives a snapshot of every place and restores it after a restart', () => {
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 2500, y: 300, width: 700, height: 500 })
    floating.float(sesh('b'))
    windowOf('b')?.setBounds({ x: 10, y: 20, width: 600, height: 400 })
    floating.dock('b')
    const saved = floating.snapshot()
    expect(saved.toSorted((x, y) => x.tabId.localeCompare(y.tabId))).toEqual([
      { tabId: 'a', bounds: { x: 2500, y: 300, width: 700, height: 500 }, maximised: false, floating: true },
      { tabId: 'b', bounds: { x: 10, y: 20, width: 600, height: 400 }, maximised: false, floating: false },
    ])

    const restarted = new FloatingWindows({
      createWindow: (seshId, bounds, title) => new FakeWindow(seshId, bounds, title),
      screens: { workAreas: () => [laptop, second], primaryWorkArea: () => laptop, workAreaMatching: () => laptop },
      mainWindowBounds: () => laptop,
      isQuitting: () => false,
    })
    restarted.restore(saved, open(sesh('a'), sesh('b')))
    expect(restarted.tabIds()).toEqual(['a'])
    expect(restarted.windowOf('a')?.getNormalBounds()).toEqual({ x: 2500, y: 300, width: 700, height: 500 })
    restarted.float(sesh('b'))
    expect(restarted.windowOf('b')?.getNormalBounds()).toEqual({ x: 10, y: 20, width: 600, height: 400 })
  })

  it('restores floating terminal tabs, fits places to the screens there now, and keeps a conversation with no screen docked', () => {
    const a = sesh('a')
    const b = sesh('b')
    const openSeshes: OpenSesh[] = [
      {
        sesh: a,
        status: { state: 'running' },
        terminals: [{ id: 'a/t2', number: 2, shell: 'sh', openedAt: 0 }],
        markdown: [],
        shownTabId: 'a',
        activity: 'idle',
        background: NO_BACKGROUND_WORK,
      },
      {
        sesh: b,
        status: { state: 'ended', exitCode: 0, unexpected: false, restored: {} },
        terminals: [],
        markdown: [],
        shownTabId: 'b',
        activity: 'idle',
        background: NO_BACKGROUND_WORK,
      },
    ]
    workAreas = [laptop]
    floating.restore(
      [
        { tabId: 'a/t2', bounds: { x: 2500, y: 300, width: 700, height: 500 }, maximised: false, floating: true },
        { tabId: 'a', bounds: { x: 1500, y: 600, width: 800, height: 600 }, maximised: false, floating: false },
        { tabId: 'b', bounds: { x: 10, y: 20, width: 600, height: 400 }, maximised: false, floating: true },
        { tabId: 'gone/t1', bounds: { x: 10, y: 20, width: 600, height: 400 }, maximised: false, floating: true },
      ],
      openSeshes,
    )
    expect(floating.tabIds()).toEqual(['a/t2'])
    expect(windowOf('a/t2')?.title).toBe('Terminal 2 · a')
    expect(windowOf('a/t2')?.bounds).toEqual({ x: 1220, y: 300, width: 700, height: 500 })
    floating.float(a)
    expect(windowOf('a')?.bounds).toEqual({ x: 1120, y: 440, width: 800, height: 600 })
  })

  it('keeps the states of a sesh restored with a problem, and floats them once it is restored', () => {
    const a = sesh('a')
    const problem: OpenSesh = {
      sesh: a,
      status: { state: 'ended', exitCode: 0, unexpected: true, restored: { problem: 'Folder not found' } },
      terminals: [],
      markdown: [],
      shownTabId: 'a',
      activity: 'idle',
      background: NO_BACKGROUND_WORK,
    }
    const saved = [
      { tabId: 'a/t1', bounds: { x: 10, y: 20, width: 600, height: 400 }, maximised: false, floating: true },
    ]
    floating.restore(saved, [problem])
    floating.update([problem])
    expect(floating.tabIds()).toEqual([])
    expect(floating.snapshot()).toEqual(saved)

    floating.update([
      {
        sesh: a,
        status: { state: 'running' },
        terminals: [{ id: 'a/t1', number: 1, shell: 'sh', openedAt: 0 }],
        markdown: [],
        shownTabId: 'a',
        activity: 'idle',
        background: NO_BACKGROUND_WORK,
      },
    ])
    expect(floating.tabIds()).toEqual(['a/t1'])
    expect(windowOf('a/t1')?.bounds).toEqual(saved[0]?.bounds)
  })

  it('forgets the waiting states of a sesh that closes', () => {
    const problem: OpenSesh = {
      sesh: sesh('a'),
      status: { state: 'ended', exitCode: 0, unexpected: true, restored: { problem: 'Folder not found' } },
      terminals: [],
      markdown: [],
      shownTabId: 'a',
      activity: 'idle',
      background: NO_BACKGROUND_WORK,
    }
    floating.restore(
      [{ tabId: 'a', bounds: { x: 10, y: 20, width: 600, height: 400 }, maximised: false, floating: true }],
      [problem],
    )
    floating.update([])
    expect(floating.snapshot()).toEqual([])
  })

  it('says when a window has stopped moving', () => {
    vi.useFakeTimers()
    const placed = vi.fn()
    floating.on('placed', placed)
    floating.float(sesh('a'))
    windowOf('a')?.setBounds({ x: 10, y: 20, width: 600, height: 400 })
    expect(placed).not.toHaveBeenCalled()
    vi.advanceTimersByTime(600)
    expect(placed).toHaveBeenCalledTimes(1)
  })
})
