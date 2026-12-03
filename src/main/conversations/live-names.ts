import { WatchWithFallback } from '../persistence/watch'
import type { LiveNames } from '../seshes/sesh-manager'
import { nameIn } from './live-session-names'
import { readSessionFiles, readSessionFilesAsync, sessionsDir, type SessionFile } from './session-files'

/** Claude Code may write a session file more than once in a row; the names are read once things pause. */
const DEBOUNCE_MS = 300
/** How often to check anyway, for a sessions folder that did not exist yet or a change watching missed. */
const POLL_MS = 5000

/** The names the user gives running conversations, read from the session files in a Claude home. */
export function liveNames(claudeHome: string): LiveNames {
  const watcher = new WatchWithFallback(sessionsDir(claudeHome), { debounceMs: DEBOUNCE_MS, pollMs: POLL_MS })
  /** The session files as last read while watching, so a name is not read from disk once per sesh. */
  let sessions: SessionFile[] | undefined
  let reads = 0
  return {
    nameOf: (conversationId) => nameIn(sessions ?? readSessionFiles(claudeHome), conversationId),
    start: (listener) =>
      watcher.start(() => {
        const read = ++reads
        void readSessionFilesAsync(claudeHome).then((found) => {
          // A read that finished after a newer one, or after stopping, is dropped.
          if (read !== reads || !watcher.watching) return
          sessions = found
          listener()
        })
      }),
    stop: () => {
      watcher.stop()
      sessions = undefined
    },
  }
}
