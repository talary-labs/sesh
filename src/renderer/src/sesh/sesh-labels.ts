import type { ConversationStatus } from '../../../shared/sesh'

/** The state of a sesh's conversation, in words. */
export function statusText(status: ConversationStatus): string {
  if (status.state === 'running') return 'Conversation running'
  return status.unexpected ? `Conversation ended unexpectedly (exit code ${status.exitCode})` : 'Conversation ended'
}
