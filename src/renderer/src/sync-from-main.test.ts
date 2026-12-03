import { describe, expect, it, vi } from 'vitest'
import { syncFromMain } from './sync-from-main'

describe('syncFromMain', () => {
  it('takes the current value, then every change', async () => {
    let listener: ((value: number) => void) | undefined
    const set = vi.fn()
    syncFromMain(
      (l) => ((listener = l), () => undefined),
      () => Promise.resolve(1),
      set,
    )
    await Promise.resolve()
    listener?.(2)
    expect(set.mock.calls).toEqual([[1], [2]])
  })

  it('drops an answer older than a change already received, and stops on unsubscribe', async () => {
    let listener: ((value: number) => void) | undefined
    const unsubscribed = vi.fn()
    const set = vi.fn()
    let answer: (value: number) => void = () => undefined
    const stop = syncFromMain(
      (l) => ((listener = l), unsubscribed),
      () => new Promise<number>((resolve) => (answer = resolve)),
      set,
    )
    listener?.(2)
    answer(1)
    await Promise.resolve()
    expect(set.mock.calls).toEqual([[2]])
    stop()
    expect(unsubscribed).toHaveBeenCalled()
  })
})
