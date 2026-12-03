import type { ConversationStatus, Sesh } from '../../shared/sesh'
import type { ListEntry, SeshEntry } from '../../shared/sesh-list'
import type { IndexedTranscript } from '../conversations/conversation-index'
import { hasPrompt, summaryTitle, type TranscriptSummary } from '../conversations/transcript-summary'

export interface ListSources {
  /** Every sesh, open or not. */
  seshes: Sesh[]
  /** The conversation status of each open sesh; closed seshes have none. */
  statusOf: (seshId: string) => ConversationStatus | undefined
  /** One transcript per conversation. */
  transcripts: IndexedTranscript[]
  /** Whether a folder is a git worktree; none are when left out. */
  isWorktree?: (folder: string) => boolean
}

/**
 * The session list: one entry per sesh, and one per conversation with a message in it that no sesh holds now or held
 * before. Unordered; the list groups and orders entries itself.
 */
export function buildListEntries({
  seshes,
  statusOf,
  transcripts,
  isWorktree = () => false,
}: ListSources): ListEntry[] {
  const summaries = new Map<string, TranscriptSummary>()
  for (const { conversationId, summary } of transcripts) summaries.set(conversationId, summary)

  const held = new Set(seshes.flatMap((sesh) => [sesh.conversationId, ...sesh.pastConversationIds]))
  const seshEntries = seshes.map((sesh) => seshEntry(sesh, statusOf(sesh.id), summaries))
  const conversationEntries = transcripts.flatMap(({ conversationId, summary }): ListEntry[] => {
    if (held.has(conversationId) || !hasPrompt(summary) || summary.cwd === undefined) return []
    return [
      {
        kind: 'conversation',
        conversationId,
        folder: summary.cwd,
        ...labels(summary),
        lastActiveAt: summary.lastMessageAt ?? '',
      },
    ]
  })
  return [...seshEntries, ...conversationEntries].map((entry) =>
    isWorktree(entry.folder) ? { ...entry, worktree: true } : entry,
  )
}

/** Every sesh id and conversation id the entries stand for, so ids no longer in the list can be told apart. */
export function entryIds(entries: ListEntry[]): Set<string> {
  return new Set(
    entries.flatMap((entry) =>
      entry.kind === 'sesh' ? [entry.seshId, ...entry.conversationIds] : [entry.conversationId],
    ),
  )
}

function seshEntry(
  sesh: Sesh,
  status: ConversationStatus | undefined,
  summaries: Map<string, TranscriptSummary>,
): SeshEntry {
  const current = summaries.get(sesh.conversationId) ?? {}
  const messageTimes = [sesh.conversationId, ...sesh.pastConversationIds].flatMap((id) => {
    const time = summaries.get(id)?.lastMessageAt
    return time ? [time] : []
  })
  return {
    kind: 'sesh',
    seshId: sesh.id,
    conversationIds: [sesh.conversationId, ...sesh.pastConversationIds],
    folder: sesh.folder,
    ...labels(current, sesh.title, sesh.titleGiven === true),
    // A sesh with no message yet counts as active when it started.
    lastActiveAt: messageTimes.length > 0 ? messageTimes.reduce(newer) : sesh.createdAt,
    state: status === undefined ? 'closed' : status.state,
    ...(sesh.colour === undefined ? {} : { colour: sesh.colour }),
  }
}

/**
 * The title and first prompt, leaving out the ones not known. The sesh's own title is the fallback, or comes first when
 * the user gave it.
 */
function labels(
  summary: TranscriptSummary,
  seshTitle?: string,
  seshTitleGiven = false,
): Pick<ListEntry, 'title' | 'firstPrompt'> {
  const title = seshTitleGiven ? seshTitle : (summaryTitle(summary) ?? seshTitle)
  return {
    ...(title ? { title } : {}),
    ...(summary.firstPrompt !== undefined ? { firstPrompt: summary.firstPrompt } : {}),
  }
}

/** ISO 8601 times in UTC order the same way as text. */
function newer(a: string, b: string): string {
  return a > b ? a : b
}
