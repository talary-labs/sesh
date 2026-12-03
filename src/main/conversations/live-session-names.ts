import { readSessionFiles, type SessionFile } from './session-files'

/**
 * The name the user gave a conversation in its running Claude Code, which can come before the transcript exists.
 * Undefined when the user has not named it or no session file names it. The process need not be alive.
 */
export function liveSessionName(claudeHome: string, conversationId: string): string | undefined {
  return nameIn(readSessionFiles(claudeHome), conversationId)
}

/** Like `liveSessionName`, from session files already read. */
export function nameIn(sessions: SessionFile[], conversationId: string): string | undefined {
  const session = sessions.find(
    (found) => found.sessionId === conversationId && found.nameSource === 'user' && found.name,
  )
  return session?.name
}
