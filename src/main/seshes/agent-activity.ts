import type { NotificationKind } from '../../shared/notifications'
import type { AgentActivity } from '../../shared/sesh'
import { isRecord } from '../persistence/json-file'

/** One event the agent's hooks reported, with the fields sesh reads. */
export interface AgentEvent {
  /** The hook event's name, such as Stop. */
  name: string
  /** The rest of what the hook received (a session id, a tool name, a message). */
  record: Record<string, unknown>
}

/** Reads one line the agent's hooks wrote. */
export function agentEvent(record: unknown): AgentEvent | undefined {
  if (!isRecord(record) || typeof record.hook_event_name !== 'string') return undefined
  return { name: record.hook_event_name, record }
}

/** The helper agent an event comes from; undefined for the agent's own events. */
export function helperOf(event: AgentEvent): string | undefined {
  const id = event.record.agent_id
  return typeof id === 'string' && id !== '' ? id : undefined
}

/** What a sesh goes back to once a helper's question is answered: `before` when `after` is that question. */
export function helperQuestionReturn<T>(before: T, after: T | 'question', event: AgentEvent): T | undefined {
  return after === 'question' && helperOf(event) !== undefined ? before : undefined
}

/** A helper's tool events: its work, which is not the agent's turn. */
const HELPER_WORK = new Set(['PreToolUse', 'PostToolUse', 'PostToolUseFailure'])

/** Tools with which the agent asks the user something and waits for the answer. */
const QUESTION_TOOLS = new Set(['AskUserQuestion', 'ExitPlanMode'])

/** Notifications that mean the agent waits for the user to answer or allow something. */
const QUESTION_NOTIFICATIONS = new Set([
  'permission_prompt',
  'elicitation_dialog',
  'elicitation_url_dialog',
  'agent_needs_input',
])

/**
 * What the agent does after `event`, from what it did before. `lookingAt` says whether the user is looking at the
 * sesh, so a turn that finishes there is seen at once. `afterHelperQuestion`, set while a helper's question shows, is
 * what shows again once the helper carries on.
 */
export function activityAfter(
  current: AgentActivity,
  event: AgentEvent,
  lookingAt: boolean,
  afterHelperQuestion?: AgentActivity,
): AgentActivity {
  const { name, record } = event
  const asks = name === 'PreToolUse' && QUESTION_TOOLS.has(String(record.tool_name))
  if (helperOf(event) && HELPER_WORK.has(name) && !asks) {
    // The helper's tool ran or failed, so its question was answered, also by a key that reports no Enter.
    const answered = current === 'question' && afterHelperQuestion !== undefined && name !== 'PreToolUse'
    return answered ? afterHelperQuestion : current
  }
  switch (name) {
    case 'UserPromptSubmit':
    case 'PostToolUse':
    case 'PostToolUseFailure':
      return 'working'
    case 'PermissionRequest':
      return 'question'
    case 'PreToolUse':
      return QUESTION_TOOLS.has(String(record.tool_name)) ? 'question' : 'working'
    case 'Notification':
      if (QUESTION_NOTIFICATIONS.has(String(record.notification_type))) return 'question'
      // The agent says it waits for input: a turn it was working on ended without a Stop (an interrupt).
      return record.notification_type === 'idle_prompt' && current === 'working' ? 'idle' : current
    case 'Stop':
      if (endsWithQuestion(record.last_assistant_message)) return 'question'
      return lookingAt ? 'idle' : 'done'
    case 'StopFailure':
      return lookingAt ? 'idle' : 'done'
    case 'SessionStart':
      // Compacting starts the conversation again in the middle of a turn.
      return record.source === 'compact' ? current : 'idle'
    case 'SessionEnd':
      return 'idle'
    default:
      return current
  }
}

/** Marks that may close a sentence after its question mark, such as bold or a closing quote. */
const TRAILING_MARKS = /[\s*_`'"’”)\]]+$/

/** Whether the agent's last message ends with a question, so its turn ends waiting for an answer. */
function endsWithQuestion(message: unknown): boolean {
  return typeof message === 'string' && message.replace(TRAILING_MARKS, '').endsWith('?')
}

/**
 * What the agent does after the user typed `data` into its conversation. Esc on its own or Ctrl+C interrupts a turn or
 * a question; Enter answers a question, including a permission denied with No, which reports nothing. `answered` is
 * what an answered question goes back to: working, or what came before a helper's question.
 */
export function activityAfterInput(
  current: AgentActivity,
  data: string,
  answered: AgentActivity = 'working',
): AgentActivity {
  if (isInterrupt(data)) return current === 'working' || current === 'question' ? 'idle' : current
  return current === 'question' && data.includes('\r') ? answered : current
}

/** Whether terminal input from the user interrupts the agent: Esc on its own, or Ctrl+C. */
export function isInterrupt(data: string): boolean {
  return data === '\x1b' || data.includes('\x03')
}

/** Tool events written before an interrupt can arrive after it; they mean nothing until the user's next message. */
export function isStaleAfterInterrupt(event: AgentEvent): boolean {
  // Helpers in the background carry on after the agent's turn is interrupted.
  if (helperOf(event)) return false
  return ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest'].includes(event.name)
}

/** Why the change from `before` to `after` on `event` needs the user, if it does: a finished turn or a new question. */
export function attentionKind(
  before: AgentActivity,
  after: AgentActivity,
  event: AgentEvent,
): NotificationKind | undefined {
  if (after === 'done' && before !== 'done') return event.name === 'StopFailure' ? 'failed' : 'done'
  if (after !== 'question' || before === 'question') return undefined
  const permission =
    event.name === 'PermissionRequest' ||
    (event.name === 'Notification' && event.record.notification_type === 'permission_prompt')
  return permission ? 'permission' : 'question'
}
