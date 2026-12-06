import { describe, expect, it } from 'vitest'
import {
  backgroundJobs,
  isAgentWait,
  MAX_WAIT_REASON_LENGTH,
  NO_BACKGROUND_WORK,
  shownActivity,
  waitReason,
  type ConversationStatus,
} from './sesh'

const running: ConversationStatus = { state: 'running' }
const helpers = { agents: 2, commands: 0, other: 0, items: [] }

describe('shown activity', () => {
  it('shows a question, working, then done, before background work', () => {
    expect(shownActivity(running, 'question', helpers)).toBe('question')
    expect(shownActivity(running, 'working', helpers)).toBe('working')
    expect(shownActivity(running, 'done', helpers)).toBe('done')
    expect(shownActivity(running, 'idle', helpers)).toBe('background')
    expect(shownActivity(running, 'idle', NO_BACKGROUND_WORK)).toBeUndefined()
    expect(shownActivity(running, 'idle')).toBeUndefined()
  })

  it('shows nothing while the conversation is not running', () => {
    expect(shownActivity({ state: 'ended', exitCode: 0, unexpected: false }, 'idle', helpers)).toBeUndefined()
    expect(shownActivity(undefined, 'working')).toBeUndefined()
  })

  it('shows a declared wait as background work, after a question, working and done', () => {
    const waiting = { ...NO_BACKGROUND_WORK, wait: { until: 2, startedAt: 1 } }
    expect(shownActivity(running, 'idle', waiting)).toBe('background')
    expect(shownActivity(running, 'working', waiting)).toBe('working')
    expect(shownActivity(running, 'done', waiting)).toBe('done')
  })
})

describe('isAgentWait', () => {
  it('takes a wait with times and an optional reason, and nothing else', () => {
    expect(isAgentWait({ until: 2, startedAt: 1 })).toBe(true)
    expect(isAgentWait({ until: 2, startedAt: 1, reason: 'CI' })).toBe(true)
    expect(isAgentWait({ until: '2', startedAt: 1 })).toBe(false)
    expect(isAgentWait({ until: 2, startedAt: 1, reason: 3 })).toBe(false)
    expect(isAgentWait(null)).toBe(false)
    expect(isAgentWait({ until: 2, startedAt: 1, reason: 'x'.repeat(MAX_WAIT_REASON_LENGTH + 1) })).toBe(false)
  })
})

describe('waitReason', () => {
  it('puts the reason on one line, trimmed and cut to the longest kept', () => {
    expect(waitReason('  CI run\n on\tGitHub ')).toBe('CI run on GitHub')
    expect(waitReason('x'.repeat(2000))).toHaveLength(MAX_WAIT_REASON_LENGTH)
    expect(waitReason(' \n ')).toBeUndefined()
    expect(waitReason(undefined)).toBeUndefined()
  })
})

describe('backgroundJobs', () => {
  it('counts a declared wait as one job', () => {
    expect(backgroundJobs(helpers)).toBe(2)
    expect(backgroundJobs({ ...helpers, wait: { until: 2, startedAt: 1 } })).toBe(3)
    expect(backgroundJobs({ ...NO_BACKGROUND_WORK, wait: { until: 2, startedAt: 1 } })).toBe(1)
  })
})
