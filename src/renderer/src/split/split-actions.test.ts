import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Split } from '../../../shared/splits'
import { useAppStore } from '../store'
import { setSplitShares } from './split-actions'

describe('setSplitShares', () => {
  const three: Split = {
    id: 'one',
    seshIds: ['a', 'b', 'c'],
    layout: 'columns',
    rowShares: [1],
    columnShares: [[1 / 3, 1 / 3, 1 / 3]],
  }
  let setShares: ReturnType<typeof vi.fn>

  beforeEach(() => {
    setShares = vi.fn(() => Promise.resolve())
    vi.stubGlobal('window', { sesh: { splits: { setShares } } })
    useAppStore.setState({ splits: [three], shownSeshId: 'a' })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sets the sizes at once and has the main process keep them', () => {
    setSplitShares(three, [1], [[0.5, 0.25, 0.25]])
    expect(useAppStore.getState().splits[0]?.columnShares).toEqual([[0.5, 0.25, 0.25]])
    expect(setShares).toHaveBeenCalledWith('one', [1], [[0.5, 0.25, 0.25]])
  })

  it('ignores sizes measured for a shape the split no longer has', () => {
    // A drag began with two panes; a third joined before it ended.
    const two: Split = { ...three, seshIds: ['a', 'b'], columnShares: [[0.5, 0.5]] }
    setSplitShares(two, [1], [[0.3, 0.7]])
    expect(useAppStore.getState().splits).toEqual([three])
    expect(setShares).not.toHaveBeenCalled()
  })

  it('ignores sizes for a split that has ended', () => {
    useAppStore.setState({ splits: [] })
    setSplitShares(three, [1], [[0.5, 0.25, 0.25]])
    expect(setShares).not.toHaveBeenCalled()
  })
})
