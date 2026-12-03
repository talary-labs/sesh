import { describe, expect, it } from 'vitest'
import { NO_BACKGROUND_WORK, shownActivity, type ConversationStatus } from './sesh'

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
})
