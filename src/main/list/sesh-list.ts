import { EventEmitter } from 'node:events'
import type { ListEntry } from '../../shared/sesh-list'
import type { ConversationIndex } from '../conversations/conversation-index'
import type { SeshManager } from '../seshes/sesh-manager'
import { buildListEntries } from './list-entries'
import { cachedWorktreeCheck } from './worktree'

/** Changes often come in bursts (a sesh starts and its record is saved); the list is sent once they settle. */
const COALESCE_MS = 50

/**
 * The session list, from every sesh and every conversation the agent keeps. Emits 'changed' with the new entries
 * shortly after seshes or conversations change, and only when the list itself changed: most transcript changes (new
 * tool output in a running conversation) change nothing the list shows.
 */
export class SeshList extends EventEmitter<{ changed: [ListEntry[]] }> {
  private timer?: NodeJS.Timeout
  private lastSent?: string
  // Worktrees are found in the background; the list is sent again when one is.
  private readonly isWorktree = cachedWorktreeCheck(() => this.scheduleChanged())

  constructor(
    private readonly seshes: Pick<SeshManager, 'all' | 'statusOf' | 'on'>,
    private readonly index: Pick<ConversationIndex, 'conversations' | 'on'>,
    private readonly coalesceMs = COALESCE_MS,
  ) {
    super()
    seshes.on('changed', () => this.scheduleChanged())
    index.on('changed', () => this.scheduleChanged())
  }

  entries(): ListEntry[] {
    return buildListEntries({
      seshes: this.seshes.all(),
      statusOf: (seshId) => this.seshes.statusOf(seshId),
      transcripts: this.index.conversations(),
      isWorktree: this.isWorktree,
    })
  }

  private scheduleChanged(): void {
    this.timer ??= setTimeout(() => {
      this.timer = undefined
      const entries = this.entries()
      const sent = JSON.stringify(entries)
      if (sent === this.lastSent) return
      this.lastSent = sent
      this.emit('changed', entries)
    }, this.coalesceMs)
  }
}
