import { describe, expect, it } from 'vitest'
import { statusText } from './sesh-labels'

describe('sesh labels', () => {
  it('describes the state of the conversation', () => {
    expect(statusText({ state: 'running' })).toBe('Conversation running')
    expect(statusText({ state: 'ended', exitCode: 0, unexpected: false })).toBe('Conversation ended')
    expect(statusText({ state: 'ended', exitCode: 3, unexpected: true })).toBe(
      'Conversation ended unexpectedly (exit code 3)',
    )
  })
})
