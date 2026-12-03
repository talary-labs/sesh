import { describe, expect, it } from 'vitest'
import { activityText, backgroundText, durationText } from './activity-text'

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
