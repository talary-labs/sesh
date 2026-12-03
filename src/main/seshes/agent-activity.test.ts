import { describe, expect, it } from 'vitest'
import type { AgentActivity } from '../../shared/sesh'
import {
  activityAfter,
  activityAfterInput,
  agentEvent,
  attentionKind,
  isInterrupt,
  isStaleAfterInterrupt,
} from './agent-activity'

function after(current: AgentActivity, record: Record<string, unknown>, lookingAt = false): AgentActivity {
  const event = agentEvent(record)
  if (!event) throw new Error('not an event')
  return activityAfter(current, event, lookingAt)
}

describe('agentEvent', () => {
  it('reads a hook line by its event name', () => {
    expect(agentEvent({ hook_event_name: 'Stop', session_id: 'c1' })).toEqual({
      name: 'Stop',
      record: { hook_event_name: 'Stop', session_id: 'c1' },
    })
  })

  it('ignores lines without an event name', () => {
    expect(agentEvent({ session_id: 'c1' })).toBeUndefined()
    expect(agentEvent('Stop')).toBeUndefined()
  })
})

describe('activityAfter', () => {
  it('works from a message until the turn ends', () => {
    expect(after('idle', { hook_event_name: 'UserPromptSubmit' })).toBe('working')
    expect(after('done', { hook_event_name: 'UserPromptSubmit' })).toBe('working')
    expect(after('working', { hook_event_name: 'PreToolUse', tool_name: 'Bash' })).toBe('working')
    expect(after('working', { hook_event_name: 'Stop' })).toBe('done')
  })

  it('ends a turn that failed, such as on an API error', () => {
    expect(after('working', { hook_event_name: 'StopFailure' })).toBe('done')
    expect(after('working', { hook_event_name: 'StopFailure' }, true)).toBe('idle')
    expect(after('working', { hook_event_name: 'PostToolUseFailure' })).toBe('working')
  })

  it('waits for an answer when the turn ends with a question, also while the user looks', () => {
    const asks = (message: string, lookingAt = false): AgentActivity =>
      after('working', { hook_event_name: 'Stop', last_assistant_message: message }, lookingAt)
    expect(asks('Option 2 fits. Do you want me to build it?')).toBe('question')
    expect(asks('**Shall I commit?**\n', true)).toBe('question')
    expect(asks('He asked "why?"')).toBe('question')
    expect(asks('Is it done? Yes. All tests pass.')).toBe('done')
    expect(after('working', { hook_event_name: 'StopFailure', last_assistant_message: 'Why?' })).toBe('done')
  })

  it('is seen at once when the user looks at the sesh as the turn ends', () => {
    expect(after('working', { hook_event_name: 'Stop' }, true)).toBe('idle')
  })

  it('asks a question with the question tools and needs permission from a prompt', () => {
    expect(after('working', { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })).toBe('question')
    expect(after('working', { hook_event_name: 'PreToolUse', tool_name: 'ExitPlanMode' })).toBe('question')
    expect(after('working', { hook_event_name: 'Notification', notification_type: 'permission_prompt' })).toBe(
      'question',
    )
    expect(after('working', { hook_event_name: 'PermissionRequest' })).toBe('question')
    for (const type of ['elicitation_dialog', 'elicitation_url_dialog', 'agent_needs_input']) {
      expect(after('working', { hook_event_name: 'Notification', notification_type: type })).toBe('question')
    }
    expect(after('working', { hook_event_name: 'Notification', notification_type: 'auth_success' })).toBe('working')
  })

  it('works again once a question is answered', () => {
    expect(after('question', { hook_event_name: 'PostToolUse' })).toBe('working')
  })

  it('reads waiting for input as an interrupted turn only while working', () => {
    const idlePrompt = { hook_event_name: 'Notification', notification_type: 'idle_prompt' }
    expect(after('working', idlePrompt)).toBe('idle')
    expect(after('done', idlePrompt)).toBe('done')
    expect(after('question', idlePrompt)).toBe('question')
  })

  it('starts idle with a new conversation, but carries on after compacting', () => {
    expect(after('done', { hook_event_name: 'SessionStart', source: 'clear' })).toBe('idle')
    expect(after('working', { hook_event_name: 'SessionStart', source: 'compact' })).toBe('working')
    expect(after('working', { hook_event_name: 'SessionEnd' })).toBe('idle')
  })

  it('ignores events it does not know', () => {
    expect(after('question', { hook_event_name: 'SubagentStop' })).toBe('question')
  })
})

describe('interrupts', () => {
  it('are Esc on its own and Ctrl+C', () => {
    expect(isInterrupt('\x1b')).toBe(true)
    expect(isInterrupt('\x03')).toBe(true)
    expect(isInterrupt('\x1b[A')).toBe(false)
    expect(isInterrupt('hello')).toBe(false)
  })

  it('end working and questions, and leave the rest', () => {
    expect(activityAfterInput('working', '\x1b')).toBe('idle')
    expect(activityAfterInput('question', '\x03')).toBe('idle')
    expect(activityAfterInput('done', '\x1b')).toBe('done')
  })

  it('make tool events stale until the next message', () => {
    expect(isStaleAfterInterrupt({ name: 'PreToolUse', record: {} })).toBe(true)
    expect(isStaleAfterInterrupt({ name: 'PostToolUse', record: {} })).toBe(true)
    expect(isStaleAfterInterrupt({ name: 'Stop', record: {} })).toBe(false)
    // Helpers in the background carry on.
    expect(isStaleAfterInterrupt({ name: 'PreToolUse', record: { agent_id: 'a1' } })).toBe(false)
  })
})

describe('events of helper agents', () => {
  const helper = { agent_id: 'host@team' }

  it('do not make a free agent work', () => {
    expect(after('idle', { hook_event_name: 'PreToolUse', tool_name: 'Bash', ...helper })).toBe('idle')
    expect(after('done', { hook_event_name: 'PostToolUse', tool_name: 'Bash', ...helper })).toBe('done')
    expect(after('idle', { hook_event_name: 'PostToolUseFailure', tool_name: 'Bash', ...helper })).toBe('idle')
    expect(after('idle', { hook_event_name: 'PreToolUse', tool_name: 'Bash', agent_id: '' })).toBe('working')
  })

  it('still ask the user', () => {
    expect(after('idle', { hook_event_name: 'PermissionRequest', tool_name: 'Bash', ...helper })).toBe('question')
    expect(after('working', { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion', ...helper })).toBe(
      'question',
    )
  })

  it("go back to what came before once the helper's tool runs, as after an answer by a number key", () => {
    const post = { hook_event_name: 'PostToolUse', tool_name: 'Bash', ...helper }
    const event = agentEvent(post)
    if (!event) throw new Error('not an event')
    expect(activityAfter('question', event, false, 'done')).toBe('done')
    expect(activityAfter('question', event, false)).toBe('question')
    const pre = agentEvent({ hook_event_name: 'PreToolUse', tool_name: 'Bash', ...helper })
    if (!pre) throw new Error('not an event')
    expect(activityAfter('question', pre, false, 'idle')).toBe('question')
  })

  it("go back to what came before once a helper's question is answered", () => {
    expect(activityAfterInput('question', '\r', 'idle')).toBe('idle')
  })
})

describe('Enter in the conversation', () => {
  it('answers a question, such as a permission denied with No', () => {
    expect(activityAfterInput('question', '\r')).toBe('working')
  })

  it('changes nothing else', () => {
    expect(activityAfterInput('done', '\r')).toBe('done')
    expect(activityAfterInput('question', '\x1b[B')).toBe('question')
  })
})

describe('attentionKind', () => {
  const kind = (before: AgentActivity, afterIt: AgentActivity, record: Record<string, unknown>) => {
    const event = agentEvent(record)
    if (!event) throw new Error('not an event')
    return attentionKind(before, afterIt, event)
  }

  it('needs the user when a turn finishes or fails', () => {
    expect(kind('working', 'done', { hook_event_name: 'Stop' })).toBe('done')
    expect(kind('working', 'done', { hook_event_name: 'StopFailure' })).toBe('failed')
    expect(kind('done', 'done', { hook_event_name: 'Stop' })).toBeUndefined()
    expect(kind('working', 'idle', { hook_event_name: 'Stop' })).toBeUndefined()
  })

  it('tells a permission from a question, once per question', () => {
    expect(kind('working', 'question', { hook_event_name: 'PermissionRequest' })).toBe('permission')
    expect(
      kind('working', 'question', { hook_event_name: 'Notification', notification_type: 'permission_prompt' }),
    ).toBe('permission')
    expect(kind('working', 'question', { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' })).toBe(
      'question',
    )
    expect(kind('working', 'question', { hook_event_name: 'Stop', last_assistant_message: 'Go?' })).toBe('question')
    expect(
      kind('question', 'question', { hook_event_name: 'Notification', notification_type: 'permission_prompt' }),
    ).toBeUndefined()
  })

  it('does not need the user for work', () => {
    expect(kind('idle', 'working', { hook_event_name: 'UserPromptSubmit' })).toBeUndefined()
  })
})
