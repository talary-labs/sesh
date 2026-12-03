import { access } from 'node:fs/promises'
import type { ConversationLookup } from '../seshes/sesh-manager'
import type { ConversationIndex } from './conversation-index'
import { isRunningElsewhere } from './running-elsewhere'
import { searchTranscript } from './transcript'
import { summaryTitle } from './transcript-summary'

/**
 * Answers the sesh manager's questions about saved conversations from the index. A conversation the index does not
 * know (yet: the agent may have written it a moment ago) is looked for in every project folder, without blocking.
 */
export function conversationLookup(
  index: Pick<ConversationIndex, 'get' | 'on'>,
  claudeHome: string,
): ConversationLookup {
  return {
    find: (conversationId) => {
      const summary = index.get(conversationId)?.summary
      if (!summary) return undefined
      const title = summaryTitle(summary)
      return {
        id: conversationId,
        ...(summary.cwd ? { folder: summary.cwd } : {}),
        ...(title ? { title } : {}),
        ...(summary.customTitle ? { titleGiven: true } : {}),
      }
    },
    exists: async (conversationId) => {
      const indexed = index.get(conversationId)?.file
      if (indexed !== undefined && (await isFile(indexed))) return true
      return (await searchTranscript(claudeHome, conversationId)) !== undefined
    },
    isRunningElsewhere: (conversationId) => isRunningElsewhere(claudeHome, conversationId),
    onChanged: (listener) => index.on('changed', listener),
  }
}

function isFile(file: string): Promise<boolean> {
  return access(file).then(
    () => true,
    () => false,
  )
}
