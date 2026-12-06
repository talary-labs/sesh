import { EventEmitter } from 'node:events'
import { utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { blockerKind, hasModernStandby, KeepAwake, lastSignOf, QUIET_LIMIT_MS, wantsAwake } from './keep-awake'
import type { HostSesh, SeshActivity } from './protocol'

function sesh(activity: SeshActivity, keepAwake?: boolean, waitUntil?: number): HostSesh {
  return {
    id: 's1',
    title: 'Fix',
    folder: '/w',
    conversationId: 'c1',
    eventsFile: '/e',
    muted: false,
    activity,
    ...(keepAwake !== undefined ? { keepAwake } : {}),
    ...(waitUntil !== undefined ? { waitUntil } : {}),
  }
}

class FakeSeshes extends EventEmitter<{ changed: [] }> {
  seshes: HostSesh[] = []

  list(): HostSesh[] {
    return this.seshes
  }

  set(seshes: HostSesh[]): void {
    this.seshes = seshes
    this.emit('changed')
  }
}

describe('wantsAwake', () => {
  it('is wanted while a chosen sesh works or its background work runs', () => {
    expect(wantsAwake([sesh('working', true)])).toBe(true)
    expect(wantsAwake([sesh('background', true)])).toBe(true)
    for (const activity of ['idle', 'question', 'done'] as const) expect(wantsAwake([sesh(activity, true)])).toBe(false)
  })

  it('is not wanted for a sesh not chosen', () => {
    expect(wantsAwake([sesh('working'), sesh('background', false)])).toBe(false)
    expect(wantsAwake([sesh('idle', true), sesh('working')])).toBe(false)
    expect(wantsAwake([])).toBe(false)
  })

  it('is wanted while a chosen sesh waits, however quiet, until the wait ends', () => {
    const quiet = (): boolean => false
    expect(wantsAwake([sesh('idle', true, 2000)], quiet, 1000)).toBe(true)
    expect(wantsAwake([sesh('idle', true, 2000)], quiet, 2000)).toBe(false)
    expect(wantsAwake([sesh('idle', false, 2000)], quiet, 1000)).toBe(false)
    // A wait ending further off than any wait may last follows a clock set back, and is not trusted.
    expect(wantsAwake([sesh('idle', true, 1000 + 12 * 3_600_000)], quiet, 1000)).toBe(true)
    expect(wantsAwake([sesh('idle', true, 1001 + 12 * 3_600_000)], quiet, 1000)).toBe(false)
  })
})

describe('blockerKind', () => {
  it('keeps the screen on with Modern Standby, which would go to standby once it turns off', () => {
    expect(blockerKind('win32', true)).toBe('prevent-display-sleep')
    expect(blockerKind('win32', false)).toBe('prevent-app-suspension')
    expect(blockerKind('linux', false)).toBe('prevent-app-suspension')
    expect(blockerKind('darwin', true)).toBe('prevent-app-suspension')
  })
})

describe.runIf(process.platform === 'win32')('hasModernStandby', () => {
  it('reads it from Windows', () => {
    expect(typeof hasModernStandby()).toBe('boolean')
  })
})

describe('lastSignOf', () => {
  const tempDir = useTempDir()

  it('is the later of the events file written and the last output', () => {
    const file = path.join(tempDir(), 'events.jsonl')
    expect(lastSignOf(file, undefined)).toBeUndefined()
    expect(lastSignOf(file, 5000)).toBe(5000)
    writeFileSync(file, '')
    utimesSync(file, 10, 10)
    expect(lastSignOf(file, 5000)).toBe(10_000)
    expect(lastSignOf(file, 20_000)).toBe(20_000)
  })
})

describe('KeepAwake', () => {
  it('holds off sleep once while wanted, and lets go once it is not', () => {
    const seshes = new FakeSeshes()
    const calls: string[] = []
    const keep = new KeepAwake(seshes, { hold: () => calls.push('hold'), release: () => calls.push('release') })
    expect(keep.awake).toBe(false)
    seshes.set([sesh('working', true)])
    seshes.set([sesh('background', true)])
    expect(keep.awake).toBe(true)
    seshes.set([sesh('question', true)])
    seshes.set([sesh('done', true)])
    expect(calls).toEqual(['hold', 'release'])

    seshes.set([sesh('working', true)])
    keep.stop()
    expect(calls).toEqual(['hold', 'release', 'hold', 'release'])
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('lets go of a sesh quiet for too long, and holds again on its next sign of life', () => {
    vi.useFakeTimers({ now: 0 })
    const seshes = new FakeSeshes()
    const calls: string[] = []
    let lastSign: number | undefined
    const keep = new KeepAwake(
      seshes,
      { hold: () => calls.push('hold'), release: () => calls.push('release') },
      () => lastSign,
    )
    seshes.set([sesh('working', true)])
    expect(keep.awake).toBe(true)

    // Output now and then keeps it awake past the limit.
    vi.advanceTimersByTime(QUIET_LIMIT_MS - 60_000)
    lastSign = Date.now()
    vi.advanceTimersByTime(QUIET_LIMIT_MS - 60_000)
    expect(keep.awake).toBe(true)

    // Then nothing: a turn that ended without saying so.
    vi.advanceTimersByTime(QUIET_LIMIT_MS)
    expect(keep.awake).toBe(false)

    lastSign = Date.now()
    vi.advanceTimersByTime(30_000)
    expect(keep.awake).toBe(true)

    // A change of what the sesh does is a sign of life too.
    vi.advanceTimersByTime(QUIET_LIMIT_MS)
    expect(keep.awake).toBe(false)
    seshes.set([sesh('background', true)])
    expect(keep.awake).toBe(true)
    expect(calls).toEqual(['hold', 'release', 'hold', 'release', 'hold'])
    keep.stop()
  })

  it('holds through a quiet wait and lets go once its time is up', () => {
    vi.useFakeTimers({ now: 0 })
    const seshes = new FakeSeshes()
    const keep = new KeepAwake(seshes, { hold: () => undefined, release: () => undefined })
    seshes.set([sesh('idle', true, 3 * QUIET_LIMIT_MS)])
    vi.advanceTimersByTime(2 * QUIET_LIMIT_MS)
    expect(keep.awake).toBe(true)
    vi.advanceTimersByTime(QUIET_LIMIT_MS + 30_000)
    expect(keep.awake).toBe(false)
    keep.stop()
  })
})
