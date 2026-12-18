import { beforeEach, describe, expect, it } from 'vitest'
import type { FloatingSplit } from '../../shared/floating'
import type { Split } from '../../shared/splits'
import { FakeWindow } from '../test/fake-window'
import { FloatingSplits } from './floating-splits'
import { FloatingWindows } from './floating-windows'
import type { Rect } from './placement'

const screen: Rect = { x: 0, y: 0, width: 1920, height: 1040 }

function split(id: string, ...seshIds: string[]): Split {
  return { id, seshIds, layout: 'columns', rowShares: [1], columnShares: [seshIds.map(() => 1 / seshIds.length)] }
}

describe('FloatingSplits', () => {
  let splits: Split[]
  let created: FakeWindow[]
  let floating: FloatingSplits
  let changes: FloatingSplit[][]

  const windowOf = (splitId: string): FakeWindow | undefined =>
    created.findLast((window) => window.seshId === splitId && !window.closed)

  function service(): FloatingSplits {
    const made = new FloatingSplits({
      windows: new FloatingWindows({
        createWindow: (splitId, bounds, title) => {
          const window = new FakeWindow(splitId, bounds, title)
          created.push(window)
          return window
        },
        screens: { workAreas: () => [screen], primaryWorkArea: () => screen, workAreaMatching: () => screen },
        mainWindowBounds: () => ({ x: 100, y: 100, width: 1200, height: 800 }),
        isQuitting: () => false,
        firstBounds: (main, _workArea, floatingNow) => ({ ...main, x: main.x + 40 * (floatingNow + 1) }),
      }),
      splits: () => splits,
      sesh: (seshId) => ({ title: `Title ${seshId}`, folder: `/work/${seshId}` }),
    })
    made.on('changed', (current) => changes.push(current))
    return made
  }

  beforeEach(() => {
    splits = [split('one', 'a', 'b'), split('two', 'c', 'd')]
    created = []
    changes = []
    floating = service()
  })

  it('floats a split in a window named after its seshes, with the keyboard in the pane asked for', () => {
    floating.float('one', 'b')
    expect(windowOf('one')?.title).toBe('Split: Title a, Title b · sesh')
    expect(floating.list()).toEqual([{ splitId: 'one', shownSeshId: 'b' }])
    expect(changes.at(-1)).toEqual([{ splitId: 'one', shownSeshId: 'b' }])
    expect(floating.ofSesh('a')?.splitId).toBe('one')
    expect(floating.ofSesh('c')).toBeUndefined()
  })

  it('floats several splits at once, each in its own window, and does nothing for a split that floats or is unknown', () => {
    floating.float('one')
    floating.float('two')
    floating.float('one')
    floating.float('none')
    expect(created).toHaveLength(2)
    expect(windowOf('two')?.bounds.x).toBe(180)
    expect(floating.list().map(({ splitId }) => splitId)).toEqual(['one', 'two'])
    // Without a pane asked for, the first has the keyboard.
    expect(floating.shownOf('one')).toBe('a')
  })

  it('remembers the pane with the keyboard while it is in the split', () => {
    floating.float('one')
    floating.setShown('one', 'b')
    expect(changes.at(-1)).toEqual([{ splitId: 'one', shownSeshId: 'b' }])
    splits = [split('one', 'a', 'x'), split('two', 'c', 'd')]
    expect(floating.shownOf('one')).toBe('a')
  })

  it('docks a split when its window closes, and floats it again where it was', () => {
    floating.float('one')
    windowOf('one')?.setBounds({ x: 300, y: 200, width: 900, height: 500 })
    floating.dock('one')
    expect(floating.list()).toEqual([])
    expect(changes.at(-1)).toEqual([])
    floating.float('one')
    expect(windowOf('one')?.bounds).toEqual({ x: 300, y: 200, width: 900, height: 500 })
  })

  it('closes the window of a split that ended without docking it, and renames a window when its seshes change', () => {
    floating.float('one')
    floating.float('two')
    splits = [split('two', 'c', 'd', 'a')]
    floating.update()
    expect(windowOf('one')).toBeUndefined()
    expect(windowOf('two')?.title).toBe('Split: Title c, Title d, Title a · sesh')
    expect(floating.snapshot().map(({ splitId }) => splitId)).toEqual(['two'])
  })

  it('saves each split’s place and pane, and brings them back for the splits that still exist', () => {
    floating.float('one', 'b')
    floating.float('two')
    windowOf('one')?.setBounds({ x: 50, y: 60, width: 1000, height: 600 })
    floating.dock('two')
    const saved = floating.snapshot().sort((a, b) => a.splitId.localeCompare(b.splitId))
    expect(saved).toMatchObject([
      { splitId: 'one', floating: true, shownSeshId: 'b', bounds: { x: 50, y: 60, width: 1000, height: 600 } },
      { splitId: 'two', floating: false },
    ])

    created = []
    splits = [split('one', 'a', 'b')]
    const next = service()
    next.restore([...saved, { ...(saved[0] ?? { bounds: screen, maximised: false, floating: true }), splitId: 'gone' }])
    expect(created.map((window) => [window.seshId, window.bounds])).toEqual([
      ['one', { x: 50, y: 60, width: 1000, height: 600 }],
    ])
    expect(next.list()).toEqual([{ splitId: 'one', shownSeshId: 'b' }])
  })

  it('puts a saved place that is off every screen back on one', () => {
    floating.restore([
      { splitId: 'one', bounds: { x: 5000, y: 5000, width: 800, height: 500 }, maximised: false, floating: true },
    ])
    const bounds = windowOf('one')?.bounds ?? screen
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(screen.width)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(screen.height)
  })
})
