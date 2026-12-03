import { EventEmitter } from 'node:events'
import type { Sesh } from '../../shared/sesh'
import { isRecord } from '../persistence/json-file'
import { agentEvent, type AgentEvent } from './agent-activity'
import { JsonLinesFollower } from '../persistence/json-lines-follower'
import { WatchWithFallback } from '../persistence/watch'

/** Reads the conversation id from a line the SessionStart hook wrote (the agent's hook input). */
export function sessionStartConversation(record: unknown): string | undefined {
  if (!isRecord(record) || record.hook_event_name !== 'SessionStart') return undefined
  return typeof record.session_id === 'string' && record.session_id !== '' ? record.session_id : undefined
}

/** The sesh now holds `conversationId`; the one it held moves to the front of its past conversations. */
export function switchConversation(sesh: Sesh, conversationId: string): Sesh {
  if (conversationId === sesh.conversationId) return sesh
  return {
    ...sesh,
    conversationId,
    pastConversationIds: [sesh.conversationId, ...sesh.pastConversationIds.filter((id) => id !== conversationId)],
  }
}

export interface ConversationWatcherOptions {
  eventsFile: string
  conversationId: string
  /** Where reading starts, such as the end of what was already read elsewhere; the start of the file when missing. */
  startOffset?: number
}

/** The events file is watched for changes; this slow poll only catches what watching missed. */
const FALLBACK_POLL_MS = 2000

/**
 * Follows what the agent of a sesh does, from the lines its hooks write. Emits 'event' for each, and 'conversation'
 * when the agent starts a new conversation in the same terminal, for example after /clear. (Titles come from the
 * conversation index, which reads every transcript.)
 */
export class ConversationWatcher extends EventEmitter<{ conversation: [string]; event: [AgentEvent] }> {
  private readonly events: JsonLinesFollower
  private readonly watcher: WatchWithFallback
  private conversationId: string

  constructor(options: ConversationWatcherOptions) {
    super()
    this.conversationId = options.conversationId
    this.events = new JsonLinesFollower(options.eventsFile, (record) => this.onEvent(record), {
      ...(options.startOffset !== undefined ? { startOffset: options.startOffset } : {}),
    })
    this.watcher = new WatchWithFallback(options.eventsFile, { debounceMs: 0, pollMs: FALLBACK_POLL_MS })
  }

  /** Where the line after the last one read starts, so another reader can carry on from there. */
  get lineEndOffset(): number {
    return this.events.lineEndOffset
  }

  start(): void {
    this.watcher.start(() => this.poll())
    this.poll()
  }

  stop(): void {
    this.watcher.stop()
  }

  /**
   * Reads whatever is new. Called by the watcher and the fallback poll; tests call it directly. Blocking, so the last
   * lines are still read when sesh quits; the file holds short lines.
   */
  poll(): void {
    while (this.events.readNew());
  }

  private onEvent(record: unknown): void {
    const event = agentEvent(record)
    if (event) this.emit('event', event)
    const conversationId = sessionStartConversation(record)
    if (conversationId === undefined || conversationId === this.conversationId) return
    this.conversationId = conversationId
    this.emit('conversation', conversationId)
  }
}
