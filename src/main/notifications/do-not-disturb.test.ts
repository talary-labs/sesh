import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DoNotDisturb, DoNotDisturbEnded } from '../../shared/do-not-disturb'
import type { NotificationKind, SeshNotification } from '../../shared/notifications'
import type { Sesh } from '../../shared/sesh'
import { useTempDir } from '../test/temp-dir'
import { DoNotDisturbService } from './do-not-disturb'

const tempDir = useTempDir()
const MINUTE = 60_000
const START = Date.parse('2026-12-18T10:00:00.000Z')

function sesh(id: string, doNotDisturb?: DoNotDisturb): Sesh {
  return {
    id,
    folder: `/work/${id}`,
    conversationId: `c-${id}`,
    pastConversationIds: [],
    createdAt: '',
    lastActiveAt: '',
    open: true,
    ...(doNotDisturb ? { doNotDisturb } : {}),
  }
}

function setup(options: { quietModeWasOn?: boolean; seshes?: Sesh[] } = {}) {
  const records = new Map((options.seshes ?? [sesh('a'), sesh('b')]).map((record) => [record.id, record]))
  const history: SeshNotification[] = []
  const service = new DoNotDisturbService({
    userDataDir: tempDir(),
    report: vi.fn(),
    quietModeWasOn: options.quietModeWasOn ?? false,
    seshes: {
      get: (seshId) => records.get(seshId),
      withDoNotDisturb: () => [...records.values()].filter((record) => record.doNotDisturb !== undefined),
      setDoNotDisturb: (seshId, period) => {
        const { doNotDisturb: _before, ...rest } = records.get(seshId) ?? sesh(seshId)
        records.set(seshId, { ...rest, ...(period ? { doNotDisturb: period } : {}) })
      },
    },
    history: { list: () => [...history] },
  })
  const ended: string[][] = []
  service.on('ended', ({ notifications }: DoNotDisturbEnded) => ended.push(notifications.map(({ id }) => id)))
  /** A notification arrives now for a sesh; `read` when the user has looked at the sesh since. */
  const arrive = (id: string, seshId: string, read = false, kind: NotificationKind = 'done'): void => {
    history.unshift({
      id,
      seshId,
      title: seshId,
      folder: `/work/${seshId}`,
      kind,
      preview: '',
      at: new Date().toISOString(),
      read,
      done: false,
    })
  }
  return { service, records, ended, arrive }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => vi.useRealTimers())

describe('DoNotDisturbService', () => {
  it('is off at first, and remembers until turned off for both buttons', () => {
    const { service } = setup()
    expect(service.state()).toEqual({ lastForAll: 'until-off', lastForSesh: 'until-off' })
    expect(service.isOnFor('a')).toBe(false)
  })

  it('turns on for all seshes for the chosen time, remembers it, and one click uses it again', () => {
    const { service } = setup()
    const changed = vi.fn()
    service.on('changed', changed)
    service.turnOn({ all: true }, '30m')
    expect(service.state()).toEqual({
      all: { since: START, until: START + 30 * MINUTE },
      lastForAll: '30m',
      lastForSesh: 'until-off',
    })
    expect(changed).toHaveBeenCalledTimes(1)
    expect(service.isOnFor('a')).toBe(true)
    expect(service.isOnFor('opened later')).toBe(true)
    service.turnOff({ all: true })
    expect(service.isOnFor('a')).toBe(false)
    vi.advanceTimersByTime(5 * MINUTE)
    service.turnOn({ all: true })
    expect(service.state().all).toEqual({ since: START + 5 * MINUTE, until: START + 35 * MINUTE })
  })

  it('covers only the sesh for a sesh, with its own remembered time', () => {
    const { service, records } = setup()
    service.turnOn({ all: true }, '4h')
    service.turnOff({ all: true })
    service.turnOn({ seshId: 'a' }, '15m')
    expect(records.get('a')?.doNotDisturb).toEqual({ since: START, until: START + 15 * MINUTE })
    expect(service.isOnFor('a')).toBe(true)
    expect(service.isOnFor('b')).toBe(false)
    service.turnOn({ seshId: 'b' })
    expect(records.get('b')?.doNotDisturb).toEqual({ since: START, until: START + 15 * MINUTE })
    expect(service.state()).toMatchObject({ lastForAll: '4h', lastForSesh: '15m' })
  })

  it('counts a new choice from now, and keeps collecting from when it began', () => {
    const { service, ended, arrive } = setup()
    service.turnOn({ all: true }, '30m')
    arrive('early', 'a')
    vi.advanceTimersByTime(20 * MINUTE)
    service.turnOn({ all: true }, '2h')
    expect(service.state().all).toEqual({ since: START, until: START + 140 * MINUTE })
    vi.advanceTimersByTime(30 * MINUTE)
    expect(service.isOnFor('a')).toBe(true)
    service.turnOff({ all: true })
    expect(ended).toEqual([['early']])
  })

  it('ends by itself when the time has passed, and lists what arrived unread meanwhile', () => {
    const { service, ended, arrive } = setup()
    arrive('before', 'a')
    vi.advanceTimersByTime(MINUTE)
    service.turnOn({ all: true }, '15m')
    vi.advanceTimersByTime(MINUTE)
    arrive('first', 'a')
    arrive('seen', 'b', true)
    arrive('page', 'b', false, 'opened')
    // Looking at a sesh does not show what opened behind it.
    arrive('behind', 'b', true, 'opened')
    arrive('held', 'b', true, 'held')
    vi.advanceTimersByTime(14 * MINUTE - 1)
    expect(service.isOnFor('a')).toBe(true)
    expect(ended).toEqual([])
    vi.advanceTimersByTime(1)
    expect(service.state()).not.toHaveProperty('all')
    expect(ended).toEqual([['held', 'behind', 'page', 'first']])
  })

  it('shows no list when nothing arrived', () => {
    const { service, ended } = setup()
    service.turnOn({ seshId: 'a' }, '15m')
    vi.advanceTimersByTime(15 * MINUTE)
    service.turnOn({ all: true })
    service.turnOff({ all: true })
    expect(ended).toEqual([])
  })

  it("ends a sesh's own by itself, listing only that sesh's", () => {
    const { service, records, ended, arrive } = setup()
    service.turnOn({ seshId: 'a' }, '15m')
    arrive('mine', 'a')
    arrive('other', 'b')
    vi.advanceTimersByTime(15 * MINUTE)
    expect(records.get('a')).not.toHaveProperty('doNotDisturb')
    expect(ended).toEqual([['mine']])
  })

  it('waits with the list of a sesh the other Do not disturb still covers', () => {
    const { service, ended, arrive } = setup()
    service.turnOn({ seshId: 'a' }, '15m')
    arrive('a early', 'a')
    vi.advanceTimersByTime(5 * MINUTE)
    service.turnOn({ all: true }, '1h')
    arrive('b during', 'b')
    vi.advanceTimersByTime(10 * MINUTE)
    expect(ended).toEqual([])
    expect(service.isOnFor('a')).toBe(true)
    vi.advanceTimersByTime(50 * MINUTE)
    expect(ended).toEqual([['b during', 'a early']])
  })

  it('leaves a sesh with its own out of the list when the one for all ends, until its own ends', () => {
    const { service, ended, arrive } = setup()
    service.turnOn({ all: true }, '15m')
    arrive('a early', 'a')
    arrive('b early', 'b')
    vi.advanceTimersByTime(5 * MINUTE)
    service.turnOn({ seshId: 'a' }, '30m')
    vi.advanceTimersByTime(10 * MINUTE)
    expect(ended).toEqual([['b early']])
    vi.advanceTimersByTime(20 * MINUTE)
    expect(ended).toEqual([['b early'], ['a early']])
  })

  it('keeps since when a still covered sesh collects with the Do not disturb that covers it, so a restart loses nothing', () => {
    const { service, records, arrive } = setup()
    service.turnOn({ all: true }, '15m')
    arrive('a early', 'a')
    vi.advanceTimersByTime(5 * MINUTE)
    service.turnOn({ seshId: 'a' }, '30m')
    vi.advanceTimersByTime(10 * MINUTE)
    expect(records.get('a')?.doNotDisturb).toEqual({ since: START, until: START + 35 * MINUTE })

    service.turnOn({ seshId: 'b' }, '15m')
    vi.advanceTimersByTime(MINUTE)
    service.turnOn({ all: true }, '1h')
    service.turnOff({ seshId: 'b' })
    expect(service.state().all).toEqual({ since: START + 15 * MINUTE, until: START + 76 * MINUTE })
    service.stop()
  })

  it('keeps what ended lists held until a window takes it, once', () => {
    const { service, arrive } = setup()
    expect(service.takeEnded()).toBeUndefined()
    service.turnOn({ all: true })
    arrive('one', 'a')
    service.turnOff({ all: true })
    service.turnOn({ all: true })
    arrive('two', 'b')
    service.turnOff({ all: true })
    expect(service.takeEnded()?.notifications.map(({ id }) => id)).toEqual(['two', 'one'])
    expect(service.takeEnded()).toBeUndefined()
  })

  it('gives one list when two end at the same moment', () => {
    const { service, ended, arrive } = setup()
    service.turnOn({ all: true }, '15m')
    service.turnOn({ seshId: 'a' }, '15m')
    arrive('one', 'a')
    arrive('two', 'b')
    vi.advanceTimersByTime(15 * MINUTE)
    expect(ended).toEqual([['two', 'one']])
  })

  it('keeps the state across a restart, and ends at start what ran out meanwhile', () => {
    const first = setup({ seshes: [sesh('a'), sesh('b', { since: START, until: START + MINUTE })] })
    first.service.turnOn({ all: true }, '15m')
    first.service.stop()
    vi.advanceTimersByTime(10 * MINUTE)
    const later = setup({ seshes: [sesh('a'), sesh('b', { since: START, until: START + MINUTE })] })
    expect(later.service.state()).toMatchObject({ all: { until: START + 15 * MINUTE }, lastForAll: '15m' })
    expect(later.service.isOnFor('a')).toBe(true)
    later.arrive('closed', 'b')
    later.service.start()
    expect(later.records.get('b')).not.toHaveProperty('doNotDisturb')
    expect(later.ended).toEqual([])
    later.service.stop()
    vi.advanceTimersByTime(10 * MINUTE)
    const last = setup()
    last.arrive('closed', 'b')
    expect(last.service.isOnFor('a')).toBe(false)
    last.service.start()
    expect(last.service.state()).not.toHaveProperty('all')
    expect(last.ended).toEqual([['closed']])
  })

  it('turns quiet mode from an older sesh into Do not disturb for all seshes, once', () => {
    const file = path.join(tempDir(), 'do-not-disturb.json')
    const { service } = setup({ quietModeWasOn: true })
    expect(service.state().all).toEqual({ since: START })
    expect(existsSync(file)).toBe(true)
    service.turnOff({ all: true })
    expect(setup({ quietModeWasOn: true }).service.state()).not.toHaveProperty('all')
    expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ version: 1 })
  })

  it('reads only what it understands from its file', () => {
    writeFileSync(
      path.join(tempDir(), 'do-not-disturb.json'),
      JSON.stringify({ version: 1, doNotDisturb: { all: { since: 'x' }, lastForAll: '3h', lastForSesh: '1d' } }),
    )
    expect(setup().service.state()).toEqual({ lastForAll: 'until-off', lastForSesh: '1d' })
  })

  it('shortens a duration for tests', () => {
    const service = new DoNotDisturbService({
      userDataDir: tempDir(),
      report: vi.fn(),
      quietModeWasOn: false,
      seshes: { get: () => undefined, withDoNotDisturb: () => [], setDoNotDisturb: vi.fn() },
      history: { list: () => [] },
      durationMs: (duration) => (duration === '15m' ? 500 : undefined),
    })
    service.turnOn({ all: true }, '15m')
    expect(service.state().all).toEqual({ since: START, until: START + 500 })
    service.turnOn({ all: true }, '30m')
    expect(service.state().all).toEqual({ since: START, until: START + 30 * MINUTE })
    service.stop()
  })
})
