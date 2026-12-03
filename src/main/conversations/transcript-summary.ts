import { isRecord } from '../persistence/json-file'
import { isTitleLine, titleRecord } from './transcript'

/** What the list needs from one conversation's transcript. Plain data, so it can be cached as JSON. */
export interface TranscriptSummary {
  /**
   * The folder the conversation runs in: the latest one its records name. A conversation resumed in another folder
   * carries on there, so that is where it can be resumed from.
   */
  cwd?: string
  /** The start of the first message the user typed, on one line. Empty when it held only images. */
  firstPrompt?: string
  aiTitle?: string
  customTitle?: string
  /** Time of the newest user or agent message (ISO 8601). */
  lastMessageAt?: string
}

/** Longest first prompt kept: enough to fill a list entry, small enough to cache for thousands of conversations. */
export const FIRST_PROMPT_LENGTH = 200

/** Text the agent wraps in a tag, such as a slash command or its output, rather than a message the user typed. */
const TAGGED_TEXT = /^\s*<[a-z][\w-]*>/i

/** A quick check that a transcript line may be a user or agent message. */
export function isMessageLine(line: string): boolean {
  return line.includes('"type":"user"') || line.includes('"type":"assistant"')
}

/** A quick check that a transcript line may matter to the summary, so the others are never parsed. */
export function isSummaryLine(line: string): boolean {
  return isMessageLine(line) || isTitleLine(line)
}

/** Adds one transcript record to the summary. */
export function addToSummary(summary: TranscriptSummary, record: unknown): void {
  if (!isRecord(record)) return
  const title = titleRecord(record)
  if (title) {
    if (title.kind === 'ai') summary.aiTitle = title.title
    else summary.customTitle = title.title
    return
  }
  if (record.type !== 'user' && record.type !== 'assistant') return
  if (typeof record.cwd === 'string' && record.cwd !== '') summary.cwd = record.cwd
  if (typeof record.timestamp === 'string' && (summary.lastMessageAt ?? '') < record.timestamp) {
    summary.lastMessageAt = record.timestamp
  }
  if (summary.firstPrompt === undefined && record.type === 'user') {
    const prompt = promptText(record)
    if (prompt !== undefined) summary.firstPrompt = oneLine(prompt).slice(0, FIRST_PROMPT_LENGTH)
  }
}

/** The title to show: one the user set wins over one the agent generated. */
export function summaryTitle(summary: TranscriptSummary): string | undefined {
  return summary.customTitle ?? summary.aiTitle
}

/** A conversation the user never typed a message in is not worth listing. */
export function hasPrompt(summary: TranscriptSummary): boolean {
  return summary.firstPrompt !== undefined
}

/**
 * The text of a message the user typed, or undefined when the record is something else: a tool result, a message the
 * agent added itself (`isMeta`), a subagent's message (`isSidechain`) or a slash command.
 */
function promptText(record: Record<string, unknown>): string | undefined {
  if (record.isMeta === true || record.isSidechain === true) return undefined
  const message = record.message
  if (!isRecord(message)) return undefined
  const content = message.content
  let text: string
  if (typeof content === 'string') {
    text = content
  } else if (Array.isArray(content)) {
    const blocks = content.filter(isRecord)
    if (!blocks.some((block) => block.type === 'text' || block.type === 'image')) return undefined
    text = blocks
      .flatMap((block) => (block.type === 'text' && typeof block.text === 'string' ? [block.text] : []))
      .join(' ')
  } else {
    return undefined
  }
  return TAGGED_TEXT.test(text) ? undefined : text
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}
