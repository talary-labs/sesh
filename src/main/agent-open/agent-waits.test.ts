import { describe, expect, it } from 'vitest'
import { MAX_WAIT_REASON_LENGTH, type AgentWait } from '../../shared/sesh'
import type { WaitLimit } from '../../shared/settings'
import { AgentWaits, ENDED_MESSAGE, lengthText, NO_WAIT_MESSAGE, NOT_RUNNING_MESSAGE } from './agent-waits'

const now = new Date(2026, 11, 6, 13, 0).getTime()

function setup(options: { limit?: WaitLimit; keepsAwake?: boolean; running?: boolean } = {}) {
  const waits = new Map<string, AgentWait>()
  const agentWaits = new AgentWaits({
    limit: () => options.limit ?? '2h',
    keepsAwake: () => options.keepsAwake ?? true,
    seshes: {
      declareWait: (seshId, wait) => {
        if (options.running === false) return false
        waits.set(seshId, wait)
        return true
      },
      endWait: (seshId) => waits.delete(seshId),
    },
    now: () => now,
  })
  return { agentWaits, waits }
}

describe('AgentWaits', () => {
  it('counts a wait for its time and reason, and says until when and that the PC stays awake', () => {
    const { agentWaits, waits } = setup()
    const answer = agentWaits.handle('s1', '90', ['CI run on GitHub'])
    expect(waits.get('s1')).toEqual({ until: now + 90 * 60_000, startedAt: now, reason: 'CI run on GitHub' })
    expect(answer.outcome).toBe('waiting')
    expect(answer.message).toContain('waiting for CI run on GitHub until 14:30 (90 minutes from now)')
    expect(answer.message).toContain('The PC stays awake until then.')
    expect(answer.message).toContain('sesh-wait --done')
    expect(answer.message).not.toContain('cut')
  })

  it('keeps what the wait is for on one line, cut to the longest kept', () => {
    const { agentWaits, waits } = setup()
    agentWaits.handle('s1', '30', ['  CI run\n\non GitHub ' + 'x'.repeat(2000)])
    const reason = waits.get('s1')?.reason ?? ''
    expect(reason.startsWith('CI run on GitHub x')).toBe(true)
    expect(reason).toHaveLength(MAX_WAIT_REASON_LENGTH)
  })

  it('cuts a wait to the longest allowed, and gives that to a wait without a time', () => {
    const { agentWaits, waits } = setup({ limit: '2h' })
    expect(agentWaits.handle('s1', '300', []).message).toContain(
      'You asked for 5 hours, which was cut to the longest a wait may last (2 hours).',
    )
    expect(waits.get('s1')?.until).toBe(now + 2 * 3_600_000)

    const four = setup({ limit: '4h' })
    expect(four.agentWaits.handle('s1', '', []).message).toContain('No time was given')
    expect(four.waits.get('s1')).toEqual({ until: now + 4 * 3_600_000, startedAt: now })
  })

  it('tells the agent of a sesh that does not keep the PC awake how the user can turn it on', () => {
    const { message } = setup({ keepsAwake: false }).agentWaits.handle('s1', '30', [])
    expect(message).toContain('the PC may sleep meanwhile')
    expect(message).toContain('keep-awake switch')
    expect(message).toContain('Keep the PC awake while seshes work')
  })

  it('ends a wait, and says when there was none', () => {
    const { agentWaits, waits } = setup()
    agentWaits.handle('s1', '30', [])
    expect(agentWaits.handle('s1', 'done', [])).toEqual({ outcome: 'waiting', message: ENDED_MESSAGE })
    expect(waits.size).toBe(0)
    expect(agentWaits.handle('s1', 'done', []).message).toBe(NO_WAIT_MESSAGE)
  })

  it('refuses a wait for a conversation not running, or a time that is not one', () => {
    expect(setup({ running: false }).agentWaits.handle('s1', '30', [])).toEqual({
      outcome: 'problem',
      message: NOT_RUNNING_MESSAGE,
    })
    const { agentWaits, waits } = setup()
    expect(agentWaits.handle('s1', 'soon', []).outcome).toBe('problem')
    expect(agentWaits.handle('s1', '-5', []).outcome).toBe('problem')
    expect(agentWaits.handle('s1', '0.001', []).outcome).toBe('problem')
    expect(waits.size).toBe(0)
    expect(agentWaits.handle('s1', '1', []).outcome).toBe('waiting')
    expect(waits.get('s1')?.until).toBe(now + 60_000)
  })
})

describe('lengthText', () => {
  it('says minutes under two hours, unless whole hours', () => {
    expect(lengthText(30 * 60_000)).toBe('30 minutes')
    expect(lengthText(60 * 60_000)).toBe('1 hour')
    expect(lengthText(90 * 60_000)).toBe('90 minutes')
    expect(lengthText(150 * 60_000)).toBe('2 hours 30 minutes')
    expect(lengthText(12 * 3_600_000)).toBe('12 hours')
    expect(lengthText(1000)).toBe('1 minute')
  })
})
