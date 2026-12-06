import type { ConversationStatus } from '../../../shared/sesh'

/** The state of a sesh's conversation, in words. */
export function statusText(status: ConversationStatus): string {
  if (status.state === 'running') return 'Conversation running'
  return status.unexpected ? `Conversation ended unexpectedly (exit code ${status.exitCode})` : 'Conversation ended'
}

/** What ending a declared wait does, for every control that ends one. */
export const END_WAIT_TOOLTIP =
  'End the wait the agent declared, so this sesh no longer keeps the PC awake unless other work runs'
