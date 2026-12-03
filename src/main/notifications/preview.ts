import type { NotificationKind } from '../../shared/notifications'
import { isRecord } from '../persistence/json-file'

/** The longest preview kept, in characters. */
const PREVIEW_LENGTH = 300

/** A cut within this many characters of the end moves back to the last space, so words stay whole. */
const WORD_CUT_SLACK = 40

/** Control characters, zero-width marks, line separators and direction overrides. */
// eslint-disable-next-line no-control-regex -- removing control characters is the point
const INVISIBLE = new RegExp('[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]', 'g')

/** Agent text as one plain line for a notification: no control characters, single spaces, at most `max` characters. */
export function previewText(text: string, max = PREVIEW_LENGTH): string {
  const plain = text.replace(INVISIBLE, ' ')
  const line = plain.replace(/\s+/g, ' ').trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max - 1)
  const space = cut.lastIndexOf(' ')
  return `${space >= max - WORD_CUT_SLACK ? cut.slice(0, space) : cut}…`
}

/** The tool inputs that say best what the agent wants permission for, in order. */
const PERMISSION_FIELDS = ['command', 'file_path', 'url', 'path', 'pattern', 'description', 'prompt']

/**
 * What an assistant message of a transcript says for a moment of `kind`: its text for a finished turn, the questions it
 * asks, or the tool and what it would do for a permission. Undefined when the record is no such message.
 */
function messagePreview(record: unknown, kind: NotificationKind): string | undefined {
  if (!isRecord(record) || record.type !== 'assistant' || !isRecord(record.message)) return undefined
  const content = record.message.content
  if (typeof content === 'string') return kind === 'permission' ? undefined : content || undefined
  if (!Array.isArray(content)) return undefined
  const blocks = content.filter(isRecord)
  const tool = blocks.findLast((block) => block.type === 'tool_use')
  if (kind === 'permission') return tool ? toolPreview(tool) : undefined
  if (kind === 'question' && tool) {
    const asked = questionsOf(tool)
    if (asked) return asked
  }
  const text = blocks
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text as string)
    .join('\n')
  return text || undefined
}

/** The questions an AskUserQuestion tool use asks, or the plan an ExitPlanMode tool use shows. */
function questionsOf(tool: Record<string, unknown>): string | undefined {
  const input = isRecord(tool.input) ? tool.input : {}
  if (tool.name === 'ExitPlanMode' && typeof input.plan === 'string') return input.plan
  if (tool.name !== 'AskUserQuestion' || !Array.isArray(input.questions)) return undefined
  const questions = input.questions.flatMap((question) =>
    isRecord(question) && typeof question.question === 'string' ? [question.question] : [],
  )
  return questions.length > 0 ? questions.join(' ') : undefined
}

function toolPreview(tool: Record<string, unknown>): string | undefined {
  if (typeof tool.name !== 'string') return undefined
  const input = isRecord(tool.input) ? tool.input : {}
  const detail = PERMISSION_FIELDS.map((field) => input[field]).find((value) => typeof value === 'string' && value)
  return typeof detail === 'string' ? `${tool.name}: ${detail}` : tool.name
}

/**
 * The preview from the last assistant message in transcript lines that says something for `kind`. A question or a
 * permission must be the agent's latest message, still unanswered, and for a permission about `toolName` when known.
 */
export function transcriptPreview(
  lines: readonly string[],
  kind: NotificationKind,
  toolName?: string,
): string | undefined {
  const waiting = kind === 'question' || kind === 'permission'
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index] ?? ''
    if (!line.includes('"assistant"') && !(waiting && line.includes('"user"'))) continue
    let record: unknown
    try {
      record = JSON.parse(line)
    } catch {
      continue
    }
    if (!isRecord(record)) continue
    // An answer or tool result after the message: the transcript does not hold the waiting message yet.
    if (waiting && record.type === 'user') return undefined
    if (record.type !== 'assistant') continue
    if (kind === 'permission' && toolName !== undefined && lastToolName(record) !== toolName) return undefined
    const preview = messagePreview(record, kind)
    if (preview || waiting) return preview
  }
  return undefined
}

function lastToolName(record: Record<string, unknown>): string | undefined {
  const content = isRecord(record.message) ? record.message.content : undefined
  if (!Array.isArray(content)) return undefined
  const tool = content.filter(isRecord).findLast((block) => block.type === 'tool_use')
  return typeof tool?.name === 'string' ? tool.name : undefined
}

/** The agent's last message, which the input of a Stop hook carries in recent versions of Claude Code. */
export function lastMessageOf(record: Record<string, unknown> | undefined): string | undefined {
  const message = record?.last_assistant_message
  return typeof message === 'string' && message ? message : undefined
}

/** The text of a notification the agent sent, such as the permission it waits for. */
export function notificationMessageOf(record: Record<string, unknown> | undefined): string | undefined {
  const message = record?.message
  return typeof message === 'string' && message ? message : undefined
}

/** The error a StopFailure reports, such as a rate limit. */
export function errorOf(record: Record<string, unknown> | undefined): string | undefined {
  const error = record?.error
  return typeof error === 'string' && error ? error : undefined
}

/** The tool a PreToolUse or PermissionRequest event is about. */
export function toolNameOf(record: Record<string, unknown> | undefined): string | undefined {
  const name = record?.tool_name
  return typeof name === 'string' && name ? name : undefined
}
