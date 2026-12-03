import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AddPinResult } from '../../../shared/pins'
import type { LaunchResult } from '../../../shared/sesh'
import { pickAndPin, pickPinAndStart, pinFolder, startFromPin, unpinFolder } from './pin-actions'
import { useAppStore } from '../store'

interface Stubs {
  start?: () => Promise<LaunchResult>
  add?: () => Promise<AddPinResult>
  pickFolder?: () => Promise<string | null>
}

function stubSesh({ start, add, pickFolder }: Stubs) {
  const seshes = {
    start: vi.fn(start ?? (() => Promise.resolve<LaunchResult>({ outcome: 'opened', seshId: 's1' }))),
    pickFolder: vi.fn(pickFolder ?? (() => Promise.resolve(null))),
    focus: vi.fn(() => Promise.resolve()),
  }
  const pins = {
    add: vi.fn(add ?? (() => Promise.resolve<AddPinResult>({ outcome: 'pinned' }))),
    remove: vi.fn(() => Promise.resolve()),
    pickFolder: vi.fn(pickFolder ?? (() => Promise.resolve(null))),
  }
  vi.stubGlobal('window', { sesh: { seshes, pins } })
  return { seshes, pins }
}

describe('pin actions', () => {
  beforeEach(() => {
    useAppStore.getState().clearListHighlight()
    useAppStore.setState({ shownSeshId: null, dialog: null, notices: [] })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('starts a new sesh from a pin and shows it', async () => {
    const { seshes } = stubSesh({})
    await startFromPin('/work/vault')
    expect(seshes.start).toHaveBeenCalledWith('/work/vault')
    expect(useAppStore.getState().shownSeshId).toBe('s1')
  })

  it('offers to unpin when the folder of a pin cannot be found', async () => {
    const problem = { kind: 'folder-unavailable' as const, message: 'gone' }
    stubSesh({ start: () => Promise.resolve({ outcome: 'problem', problem }) })
    await startFromPin('/work/gone')
    expect(useAppStore.getState().dialog).toEqual({ kind: 'missing-pin', folder: '/work/gone' })
  })

  it('shows the general problem for anything else', async () => {
    const problem = { kind: 'agent-not-found' as const, message: 'no claude' }
    stubSesh({ start: () => Promise.resolve({ outcome: 'problem', problem }) })
    await startFromPin('/work/vault')
    expect(useAppStore.getState().dialog).toEqual({ kind: 'problem', problem, action: 'start' })
  })

  it('points out a folder that is already pinned, for a few seconds', async () => {
    vi.useFakeTimers()
    stubSesh({ add: () => Promise.resolve({ outcome: 'already-pinned' }) })
    await pinFolder('/work/vault/')
    expect(useAppStore.getState().listHighlight).toEqual({ key: '/work/vault', message: 'vault is already pinned' })
    vi.advanceTimersByTime(5000)
    expect(useAppStore.getState().listHighlight).toBeNull()
  })

  it('pins a picked folder without starting a sesh, and nothing when the picker is cancelled', async () => {
    const { pins, seshes } = stubSesh({ pickFolder: () => Promise.resolve('/work/api') })
    await pickAndPin()
    expect(pins.add).toHaveBeenCalledWith('/work/api')
    expect(seshes.start).not.toHaveBeenCalled()

    const cancelled = stubSesh({ pickFolder: () => Promise.resolve(null) })
    await pickAndPin()
    expect(cancelled.pins.add).not.toHaveBeenCalled()
  })

  it('opens one folder picker at a time', async () => {
    let answer = (_folder: string | null): void => undefined
    const { pins } = stubSesh({ pickFolder: () => new Promise((resolve) => (answer = resolve)) })
    const first = pickAndPin()
    await pickPinAndStart()
    expect(pins.pickFolder).toHaveBeenCalledTimes(1)
    answer('/work/api')
    await first
    expect(pins.add).toHaveBeenCalledTimes(1)
  })

  it('pins a picked folder and starts a sesh there', async () => {
    const { pins, seshes } = stubSesh({ pickFolder: () => Promise.resolve('/work/api') })
    await pickPinAndStart()
    expect(pins.add).toHaveBeenCalledWith('/work/api')
    expect(seshes.start).toHaveBeenCalledWith('/work/api')
  })

  it('unpins and closes the missing pin dialog', async () => {
    const { pins } = stubSesh({})
    useAppStore.setState({ dialog: { kind: 'missing-pin', folder: '/work/gone' } })
    await unpinFolder('/work/gone')
    expect(pins.remove).toHaveBeenCalledWith('/work/gone')
    expect(useAppStore.getState().dialog).toBeNull()
  })

  it('turns a failure of the main process into a notice', async () => {
    stubSesh({ add: () => Promise.reject(new Error('bad folder')) })
    await pinFolder('/work/x')
    expect(useAppStore.getState().notices).toEqual(['sesh could not do that: bad folder'])
  })
})
