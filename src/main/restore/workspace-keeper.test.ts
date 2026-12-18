import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SeshToSave } from '../seshes/sesh-manager'
import type { Workspace } from './workspace'
import { SAVE_DELAY_MS, WorkspaceKeeper } from './workspace-keeper'

function sesh(id: string, change: Partial<SeshToSave> = {}): SeshToSave {
  return {
    id,
    conversationId: `c-${id}`,
    ended: false,
    shownTab: 'conversation',
    terminals: [],
    markdown: [],
    ...change,
  }
}

describe('WorkspaceKeeper', () => {
  let seshes: SeshToSave[]
  let kept: Set<string>
  let saved: Workspace[]

  beforeEach(() => {
    vi.useFakeTimers()
    seshes = [sesh('a'), sesh('b')]
    kept = new Set()
    saved = []
  })
  afterEach(() => vi.useRealTimers())

  function keeper(restoredFrom?: Workspace): WorkspaceKeeper {
    return new WorkspaceKeeper({
      save: (workspace) => saved.push(workspace),
      seshes: () => seshes,
      floating: () => [],
      web: () => [],
      isKept: (id) => kept.has(id),
      ...(restoredFrom ? { restoredFrom } : {}),
    })
  }

  it('saves once changes stop for a moment', () => {
    const k = keeper()
    k.changed()
    vi.advanceTimersByTime(SAVE_DELAY_MS - 100)
    k.changed()
    vi.advanceTimersByTime(SAVE_DELAY_MS - 100)
    expect(saved).toEqual([])
    vi.advanceTimersByTime(100)
    expect(saved).toHaveLength(1)
    expect(saved[0]?.seshes.map(({ id }) => id)).toEqual(['a', 'b'])
  })

  it('saves the splits, and keeps saved ones whose seshes are not back yet while restoring', () => {
    const split = (...seshIds: string[]) => ({
      id: seshIds.join('+'),
      seshIds,
      layout: 'columns' as const,
      rowShares: [1],
      columnShares: [[0.5, 0.5]],
    })
    let current = [split('a', 'b')]
    const float = (splitId: string) => ({
      splitId,
      bounds: { x: 1, y: 2, width: 900, height: 500 },
      maximised: false,
      floating: true,
    })
    const from: Workspace = {
      seshes: [],
      floating: [],
      web: [],
      splits: [split('a', 'b'), split('c', 'd')],
      floatingSplits: [float('a+b'), float('c+d')],
    }
    const k = new WorkspaceKeeper({
      save: (workspace) => saved.push(workspace),
      seshes: () => seshes,
      floating: () => [],
      web: () => [],
      splits: () => current,
      floatingSplits: () => [float('a+b')],
      isKept: () => false,
      restoredFrom: from,
    })
    expect(k.workspace().splits).toEqual([split('a', 'b')])
    expect(k.workspace().floatingSplits).toEqual([float('a+b')])
    k.hold()
    expect(k.workspace().floatingSplits).toEqual([float('a+b'), float('c+d')])
    expect(k.workspace().splits).toEqual([split('a', 'b'), split('c', 'd')])
    k.release()
    current = []
    expect(k.workspace()).not.toHaveProperty('splits')
  })

  it('keeps the shown sesh while it is open', () => {
    const k = keeper()
    k.setShown('b')
    vi.runAllTimers()
    expect(saved.at(-1)?.shownSeshId).toBe('b')
    seshes = [sesh('a')]
    expect(k.shownSeshId()).toBeUndefined()
    expect(k.workspace()).not.toHaveProperty('shownSeshId')
  })

  it('marks a conversation kept once the agent saved it, and keeps it so', () => {
    const k = keeper({ seshes: [{ ...sesh('a'), kept: true }], floating: [], web: [] })
    expect(k.workspace().seshes.map(({ kept: isKept }) => isKept)).toEqual([true, false])
    kept.add('c-b')
    expect(k.workspace().seshes[1]?.kept).toBe(true)
    kept.clear()
    expect(k.workspace().seshes[1]?.kept).toBe(true)
    seshes = [sesh('a'), sesh('b', { conversationId: 'c-new' })]
    expect(k.workspace().seshes[1]?.kept).toBe(false)
  })

  it('takes kept from a sesh restored without its conversation', () => {
    seshes = [sesh('a', { kept: true })]
    expect(keeper().workspace().seshes[0]?.kept).toBe(true)
  })

  it('while restoring, saves what is back with the rest as it was, also when stopped', () => {
    const from: Workspace = {
      shownSeshId: 'b',
      seshes: [
        { ...sesh('a'), kept: false },
        { ...sesh('b'), kept: true },
      ],
      floating: [{ tabId: 'b', bounds: { x: 1, y: 2, width: 300, height: 200 }, maximised: false, floating: true }],
      web: [{ id: 'w1', seshId: 'b', address: 'https://notion.so/', browser: 'edge', handle: '7', pid: 1 }],
    }
    seshes = [sesh('a')]
    const k = keeper(from)
    k.hold()
    k.setShown('a')
    k.changed()
    vi.runAllTimers()
    expect(saved.at(-1)).toEqual({
      ...from,
      seshes: [
        { ...sesh('a'), kept: false },
        { ...sesh('b'), kept: true },
      ],
    })
    k.stop()
    expect(saved).toHaveLength(2)
    expect(saved.at(-1)?.web).toEqual(from.web)
  })

  it('saves only what is open once restoring is done', () => {
    const k = keeper({ seshes: [{ ...sesh('gone'), kept: true }], floating: [], web: [] })
    k.hold()
    k.release()
    vi.runAllTimers()
    expect(saved.at(-1)?.seshes.map(({ id }) => id)).toEqual(['a', 'b'])
  })

  it('saves at once when stopped, and nothing after', () => {
    const k = keeper()
    k.changed()
    k.stop()
    expect(saved).toHaveLength(1)
    seshes = []
    k.changed()
    k.setShown('a')
    vi.runAllTimers()
    expect(saved).toHaveLength(1)
  })
})
