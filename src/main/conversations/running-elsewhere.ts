import { readSessionFiles } from './session-files'

/**
 * Whether a conversation is running in a Claude Code outside sesh. A running Claude Code keeps
 * `<claude home>/sessions/<pid>.json` naming its process and conversation, and removes it when it exits; a file left
 * behind by a process that is gone is ignored.
 */
export function isRunningElsewhere(claudeHome: string, conversationId: string): boolean {
  return readSessionFiles(claudeHome).some((session) => session.sessionId === conversationId && isAlive(session.pid))
}

function isAlive(pid: number): boolean {
  if (pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    // EPERM: the process exists but belongs to someone else.
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}
