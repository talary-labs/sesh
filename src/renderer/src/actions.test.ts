import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NO_BACKGROUND_WORK, type LaunchResult, type OpenSesh } from '../../shared/sesh'
import type { ListEntry } from '../../shared/sesh-list'
import {
  dock,
  openEntry,
  reportShownChanges,
  requestClose,
  requestCloseTerminal,
  showNeighbourSesh,
  showNeighbourTab,
  showRequested,
  showSesh,
  toggleFloating,
} from './actions'
import { useAppStore } from './store'

const closedSesh: ListEntry = {
  kind: 'sesh',
  seshId: 's1',
  conversationIds: ['c-s1'],
  folder: '/work',
  lastActiveAt: '',
  state: 'closed',
}
const outside: ListEntry = { kind: 'conversation', conversationId: 'c1', folder: '/work', lastActiveAt: '' }

function stubSesh(result: () => Promise<LaunchResult>) {
  const seshes = { reopen: vi.fn(result), adopt: vi.fn(result), focus: vi.fn(() => Promise.resolve()) }
  vi.stubGlobal('window', { sesh: { seshes } })
  return seshes
}

describe('openEntry', () => {
  beforeEach(() => useAppStore.setState({ shownSeshId: null, dialog: null, notices: [] }))
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('reopens a sesh, shows it and has its terminal take the keyboard', async () => {
    const seshes = stubSesh(() => Promise.resolve({ outcome: 'opened', seshId: 's1' }))
    await openEntry(closedSesh)
    expect(seshes.reopen).toHaveBeenCalledWith('s1', false)
    expect(useAppStore.getState().shownSeshId).toBe('s1')
    expect(seshes.focus).toHaveBeenCalledWith('s1', true)
  })

  it('adopts a conversation started outside sesh', async () => {
    const seshes = stubSesh(() => Promise.resolve({ outcome: 'opened', seshId: 'new' }))
    await openEntry(outside, true)
    expect(seshes.adopt).toHaveBeenCalledWith('c1', true)
    expect(useAppStore.getState().shownSeshId).toBe('new')
  })

  it('says why it could not open, and asks when the conversation is in use elsewhere', async () => {
    const problem = { kind: 'folder-unavailable' as const, message: 'gone' }
    stubSesh(() => Promise.resolve({ outcome: 'problem', problem }))
    await openEntry(closedSesh)
    expect(useAppStore.getState().dialog).toEqual({ kind: 'problem', problem, action: 'open' })

    stubSesh(() => Promise.resolve({ outcome: 'in-use-elsewhere' }))
    await openEntry(outside)
    expect(useAppStore.getState().dialog).toEqual({ kind: 'confirm-in-use', entry: outside })
    expect(useAppStore.getState().shownSeshId).toBeNull()
  })

  it('turns a failure of the main process into a notice', async () => {
    stubSesh(() => Promise.reject(new Error('no sesh s1')))
    await openEntry(closedSesh)
    expect(useAppStore.getState().notices).toEqual(['sesh could not do that: no sesh s1'])
  })
})

function openSesh(id: string): OpenSesh {
  const sesh = {
    id,
    folder: `/work/${id}`,
    conversationId: id,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
  }
  return {
    sesh: { ...sesh, open: true },
    status: { state: 'running' },
    terminals: [],
    markdown: [],
    shownTabId: id,
    activity: 'idle',
    background: NO_BACKGROUND_WORK,
  }
}

describe('showing seshes', () => {
  const resolved = () => Promise.resolve()
  let api: {
    seshes: Record<'focus' | 'shows', ReturnType<typeof vi.fn>>
    floating: Record<'toggle' | 'dock', ReturnType<typeof vi.fn>>
  }

  beforeEach(() => {
    api = {
      seshes: { focus: vi.fn(resolved), shows: vi.fn(resolved) },
      floating: { toggle: vi.fn(resolved), dock: vi.fn(resolved) },
    }
    vi.stubGlobal('window', { sesh: api })
    useAppStore.setState({ seshes: [openSesh('a'), openSesh('b')], shownSeshId: 'a', floatingTabIds: ['b'] })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('brings the window of a clicked sesh forward with the keyboard, floating or not', () => {
    showSesh('a', { focus: true })
    showSesh('b', { focus: true })
    expect(api.seshes.focus.mock.calls).toEqual([
      ['a', true],
      ['b', true],
    ])
  })

  it('switching by keyboard brings each sesh forward without the keyboard, floating or docked', () => {
    useAppStore.setState({ shownSeshId: 'b' })
    showNeighbourSesh(1)
    expect(useAppStore.getState().shownSeshId).toBe('a')
    showNeighbourSesh(1)
    expect(useAppStore.getState().shownSeshId).toBe('b')
    expect(api.seshes.focus.mock.calls).toEqual([
      ['a', false],
      ['b', false],
    ])
  })

  it('reports a shown sesh the store changes by itself once, and nothing twice', () => {
    const stop = reportShownChanges()
    try {
      showSesh('b', { focus: true })
      // b closed: the store shows a by itself.
      useAppStore.getState().setSeshes([openSesh('a')])
      showRequested('a')
      useAppStore.getState().setSeshes([openSesh('a')])
      expect(api.seshes.focus.mock.calls).toEqual([['b', true]])
      // Said as a move of its own, which the main process ignores when another window shows the sesh.
      expect(api.seshes.shows.mock.calls).toEqual([['a']])
      showRequested('b')
      expect(api.seshes.focus).toHaveBeenCalledTimes(1)
      expect(api.seshes.shows).toHaveBeenCalledTimes(1)
    } finally {
      stop()
    }
  })

  it('has the main process float or dock, and docks', () => {
    toggleFloating('a')
    dock('b')
    expect(api.floating.toggle).toHaveBeenCalledWith('a')
    expect(api.floating.dock).toHaveBeenCalledWith('b')
  })
})

describe('tabs and closing', () => {
  let api: {
    seshes: Record<'close' | 'showTab' | 'busyTerminals', ReturnType<typeof vi.fn>>
    terminals: Record<'close' | 'busy', ReturnType<typeof vi.fn>>
  }
  const withTerminals = (busy: boolean, busyCount: number) => {
    api = {
      seshes: {
        close: vi.fn(() => Promise.resolve()),
        showTab: vi.fn(() => Promise.resolve()),
        busyTerminals: vi.fn(() => Promise.resolve(busyCount)),
      },
      terminals: { close: vi.fn(() => Promise.resolve()), busy: vi.fn(() => Promise.resolve(busy)) },
    }
    vi.stubGlobal('window', { sesh: api })
  }
  const ended = (id: string): OpenSesh => ({
    ...openSesh(id),
    status: { state: 'ended', exitCode: 0, unexpected: false },
    terminals: [
      { id: `${id}/t1`, number: 1, shell: 'sh', openedAt: 0 },
      { id: `${id}/t2`, number: 2, shell: 'sh', openedAt: 0 },
    ],
    shownTabId: `${id}/t2`,
  })

  beforeEach(() => useAppStore.setState({ seshes: [ended('a')], shownSeshId: 'a', dialog: null, notices: [] }))
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("steps through the shown sesh's tabs, round from the last to the conversation", async () => {
    withTerminals(false, 0)
    showNeighbourTab(1)
    showNeighbourTab(-1)
    await vi.waitFor(() => expect(api.seshes.showTab).toHaveBeenCalledTimes(2))
    expect(api.seshes.showTab.mock.calls).toEqual([['a'], ['a/t1']])
  })

  it('closes an idle terminal at once, and asks first for a busy one', async () => {
    withTerminals(false, 0)
    await requestCloseTerminal('a/t1')
    expect(api.terminals.close).toHaveBeenCalledWith('a/t1')

    withTerminals(true, 0)
    await requestCloseTerminal('a/t2')
    expect(api.terminals.close).not.toHaveBeenCalled()
    expect(useAppStore.getState().dialog).toEqual({
      kind: 'confirm-close-terminal',
      tabId: 'a/t2',
      label: 'Terminal 2',
    })
  })

  it('closes a sesh with nothing running at once, and asks once when a terminal is busy', async () => {
    withTerminals(false, 0)
    await requestClose('a')
    expect(api.seshes.close).toHaveBeenCalledWith('a')

    withTerminals(true, 2)
    await requestClose('a')
    expect(api.seshes.close).not.toHaveBeenCalled()
    expect(useAppStore.getState().dialog).toEqual({
      kind: 'confirm-close',
      seshId: 'a',
      conversationRunning: false,
      busyTerminals: 2,
    })
  })
})
