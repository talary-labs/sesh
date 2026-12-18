import { beforeEach, describe, expect, it } from 'vitest'
import { NO_BACKGROUND_WORK, type OpenSesh } from '../../shared/sesh'
import type { Split } from '../../shared/splits'
import { showableHere, useAppStore } from './store'

function open(id: string): OpenSesh {
  return {
    sesh: {
      id,
      folder: `/work/${id}`,
      conversationId: `c-${id}`,
      pastConversationIds: [],
      createdAt: '',
      lastActiveAt: '',
      open: true,
    },
    status: { state: 'running' },
    terminals: [],
    markdown: [],
    shownTabId: id,
    activity: 'idle',
    background: NO_BACKGROUND_WORK,
  }
}

const shown = (): string | null => useAppStore.getState().shownSeshId

describe('app store', () => {
  beforeEach(() =>
    useAppStore.setState({
      seshes: [],
      shownSeshId: null,
      notices: [],
      splits: [],
      seshDrag: null,
      ownSplitId: null,
      floatingSplits: [],
      heldActiveOrder: null,
      activeHolds: { pointer: false, focus: false, drag: false },
    }),
  )

  const split = (...seshIds: string[]): Split => ({
    id: 'one',
    seshIds,
    layout: 'columns',
    rowShares: [1],
    columnShares: [seshIds.map(() => 1 / seshIds.length)],
  })

  it('shows a pane that is left when the shown sesh of a split closes', () => {
    const store = useAppStore.getState()
    // d sits between the panes in open order, and is not the one to show.
    store.setSeshes([open('a'), open('b'), open('d'), open('c')])
    store.setSplits([split('a', 'b', 'c')])
    store.show('b')
    store.setSeshes([open('a'), open('d'), open('c')])
    expect(shown()).toBe('c')
    store.setSplits([split('a', 'c')])
    store.setSeshes([open('a'), open('d')])
    expect(shown()).toBe('a')
  })

  it('leaves the shown sesh alone when the splits change', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b')])
    store.setSplits([split('a', 'b')])
    store.show('b')
    store.setSplits([])
    expect(shown()).toBe('b')
  })

  it('shows another sesh in the main window when the shown one’s split floats, and none when all float', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b'), open('c')])
    store.setSplits([split('a', 'b')])
    store.show('a')
    store.setFloatingSplits([{ splitId: 'one', shownSeshId: 'a' }])
    expect(shown()).toBe('c')
    expect(showableHere(useAppStore.getState(), 'a')).toBe(false)
    store.setSeshes([open('a'), open('b')])
    expect(shown()).toBeNull()
    // Docked again, the main window shows a sesh once more.
    store.setFloatingSplits([])
    expect(shown()).not.toBeNull()
  })

  it('keeps the shown sesh in the main window when a split it is not in floats or docks', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b'), open('c')])
    store.setSplits([split('a', 'b')])
    store.show('c')
    store.setFloatingSplits([{ splitId: 'one', shownSeshId: 'a' }])
    store.setFloatingSplits([])
    expect(shown()).toBe('c')
  })

  it('shows only its own split’s seshes in a split’s floating window, starting with the pane main kept', () => {
    useAppStore.setState({ ownSplitId: 'one' })
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b'), open('c')])
    store.setSplits([split('a', 'b')])
    // Not before the main process has said which pane has the keyboard.
    expect(shown()).toBeNull()
    store.setFloatingSplits([{ splitId: 'one', shownSeshId: 'b' }])
    expect(shown()).toBe('b')
    expect(showableHere(useAppStore.getState(), 'c')).toBe(false)
    store.showNeighbour(1)
    expect(['a', 'b']).toContain(shown())
    // The shown pane's sesh closes: the other pane.
    store.show('b')
    store.setSplits([split('a', 'c')])
    expect(shown()).toBe('a')
  })

  it('holds the Active order still for as long as a sesh is dragged', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b')])
    store.setSeshDrag({ seshId: 'a', from: 'active' })
    expect(useAppStore.getState().heldActiveOrder).not.toBeNull()
    store.setSeshDrag(null)
    expect(useAppStore.getState().heldActiveOrder).toBeNull()
  })

  it('keeps the web windows the main process reports, leaving the shown sesh alone', () => {
    useAppStore.getState().setSeshes([open('a')])
    const windows = [
      { id: 'w1', seshId: 'a', address: 'https://notion.so/', browser: 'edge' as const, title: 'Notion', openedAt: 0 },
    ]
    useAppStore.getState().setWebWindows(windows)
    expect(useAppStore.getState().webWindows).toEqual(windows)
    expect(shown()).toBe('a')
  })

  it('shows the first sesh when nothing was shown', () => {
    useAppStore.getState().setSeshes([open('a'), open('b')])
    expect(shown()).toBe('a')
  })

  it('moves to the next and previous sesh, wrapping around', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b'), open('c')])
    store.showNeighbour(1)
    expect(shown()).toBe('b')
    store.showNeighbour(-1)
    store.showNeighbour(-1)
    expect(shown()).toBe('c')
  })

  it('steps through the seshes in the order the Active section draws, held or not', () => {
    const store = useAppStore.getState()
    const started = (id: string, createdAt: string): OpenSesh => ({
      ...open(id),
      sesh: { ...open(id).sesh, createdAt },
    })
    store.setSeshes([started('a', '2026-11-08T09:00:00Z'), started('b', '2026-11-08T10:00:00Z')])
    store.show('b')
    store.showNeighbour(1)
    expect(shown()).toBe('a')
    store.holdActiveOrder('pointer', true)
    // a's agent writes, which would put a first; held, b stays first and next from a wraps to b.
    store.setListEntries([
      {
        kind: 'sesh',
        seshId: 'a',
        conversationIds: [],
        folder: '/work/a',
        lastActiveAt: '2026-11-08T11:00:00Z',
        state: 'running',
      },
    ])
    expect(useAppStore.getState().heldActiveOrder).toEqual(['b', 'a'])
    store.showNeighbour(1)
    expect(shown()).toBe('b')
    // The keyboard comes in while the pointer is still there, then the pointer leaves: still held.
    store.holdActiveOrder('focus', true)
    store.holdActiveOrder('pointer', false)
    expect(useAppStore.getState().heldActiveOrder).toEqual(['b', 'a'])
    store.holdActiveOrder('focus', false)
    expect(useAppStore.getState().heldActiveOrder).toBeNull()
    store.showNeighbour(1)
    expect(shown()).toBe('a')
  })

  it('keeps showing a sesh that started before the main process listed it', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a')])
    store.show('new')
    store.setSeshes([open('a')])
    expect(shown()).toBe('new')
    store.setSeshes([open('a'), open('new')])
    expect(shown()).toBe('new')
  })

  it('keeps notices in order, without repeats, until dismissed', () => {
    const store = useAppStore.getState()
    store.addNotices(['one', 'two'])
    store.addNotices(['two', 'three'])
    expect(useAppStore.getState().notices).toEqual(['one', 'two', 'three'])
    store.dismissNotice()
    expect(useAppStore.getState().notices).toEqual(['two', 'three'])
  })

  it('shows the sesh that takes the place of a closed one', () => {
    const store = useAppStore.getState()
    store.setSeshes([open('a'), open('b'), open('c')])
    store.show('b')
    store.setSeshes([open('a'), open('c')])
    expect(shown()).toBe('c')
    store.setSeshes([open('a')])
    expect(shown()).toBe('a')
    store.setSeshes([])
    expect(shown()).toBeNull()
  })
})

describe('what arrived during Do not disturb', () => {
  const notification = (id: string) => ({
    id,
    seshId: 'a',
    title: 'a',
    folder: '/a',
    kind: 'done' as const,
    preview: '',
    at: '2026-12-18T10:00:00.000Z',
    read: false,
    done: false,
  })

  it('adds each ended list to the one shown, once each, and clears it', () => {
    const { addArrived, clearArrived } = useAppStore.getState()
    addArrived({ notifications: [notification('n1')] })
    addArrived({ notifications: [notification('n2'), notification('n1')] })
    expect(useAppStore.getState().arrivedIds).toEqual(['n2', 'n1'])
    clearArrived()
    expect(useAppStore.getState().arrivedIds).toEqual([])
  })
})
