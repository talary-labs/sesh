import { describe, expect, it } from 'vitest'
import { activityText, backgroundText, clockText, durationText, waitText } from './activity-text'

describe('activity text', () => {
  it('names only the kinds of background work that run, counted', () => {
    expect(backgroundText({ agents: 3, commands: 1, other: 0 })).toBe(
      'Claude is free. 3 helper agents and 1 background command are still running',
    )
    expect(backgroundText({ agents: 1, commands: 0, other: 0 })).toBe('Claude is free. 1 helper agent is still running')
    expect(backgroundText({ agents: 0, commands: 2, other: 0 })).toBe(
      'Claude is free. 2 background commands are still running',
    )
    expect(backgroundText({ agents: 0, commands: 0, other: 1 })).toBe(
      'Claude is free. 1 background task is still running',
    )
    expect(backgroundText({ agents: 1, commands: 2, other: 1 })).toBe(
      'Claude is free. 1 helper agent, 2 background commands and 1 other background task are still running',
    )
  })

  it('describes background work as the background activity', () => {
    expect(activityText('background', { agents: 2, commands: 0, other: 0 })).toBe(
      'Claude is free. 2 helper agents are still running',
    )
    expect(activityText('working', { agents: 2, commands: 0, other: 0 })).toBe('Claude is working')
  })
})

describe('durationText', () => {
  it('shows hours, minutes and seconds as far as needed', () => {
    expect(durationText(5_460_000)).toBe('1h 31m 0s')
    expect(durationText(798_000)).toBe('13m 18s')
    expect(durationText(45_999)).toBe('45s')
    expect(durationText(-10)).toBe('0s')
  })
})

describe('wait text', () => {
  const now = new Date(2026, 11, 6, 13, 0).getTime()
  const until = new Date(2026, 11, 6, 14, 30).getTime()

  it('says what the wait is for and until when', () => {
    expect(waitText({ until, startedAt: now, reason: 'CI run on GitHub' }, now)).toBe(
      'Waiting for CI run on GitHub until 14:30',
    )
    expect(waitText({ until, startedAt: now }, now)).toBe('Waiting until 14:30')
  })

  it('adds the wait to the background text, also when nothing else runs', () => {
    const wait = { until, startedAt: now, reason: 'CI run' }
    expect(backgroundText({ agents: 0, commands: 0, other: 0, wait }, now)).toBe(
      'Claude is free. Waiting for CI run until 14:30',
    )
    expect(backgroundText({ agents: 1, commands: 0, other: 0, wait }, now)).toBe(
      'Claude is free. 1 helper agent is still running. Waiting for CI run until 14:30',
    )
  })

  it('names the day of a time on another day', () => {
    expect(clockText(new Date(2026, 11, 7, 9, 5).getTime(), now)).toBe('7 Dec 09:05')
  })
})
