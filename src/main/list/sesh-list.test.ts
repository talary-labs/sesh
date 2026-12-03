import { EventEmitter } from 'node:events'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Sesh } from '../../shared/sesh'
import type { ListEntry } from '../../shared/sesh-list'
import type { IndexedTranscript } from '../conversations/conversation-index'
import { SeshList } from './sesh-list'

afterEach(() => {
  vi.useRealTimers()
})

class FakeSeshes extends EventEmitter<{ changed: [] }> {
  seshes: Sesh[] = []
  all = (): Sesh[] => this.seshes
  statusOf = (): undefined => undefined
}

class FakeIndex extends EventEmitter<{ changed: [] }> {
  transcripts: IndexedTranscript[] = []
  conversations = (): IndexedTranscript[] => this.transcripts
}

function transcript(id: string, lastMessageAt: string): IndexedTranscript {
  const summary = { cwd: '/work', firstPrompt: id, lastMessageAt }
  return { conversationId: id, file: `/p/${id}.jsonl`, size: 1, mtimeMs: 1, offset: 1, summary }
}

describe('SeshList', () => {
  it('sends the list once for a burst of changes, and not at all when nothing it shows changed', () => {
    vi.useFakeTimers()
    const seshes = new FakeSeshes()
    const index = new FakeIndex()
    const list = new SeshList(seshes as never, index as never, 50)
    const sent: ListEntry[][] = []
    list.on('changed', (entries) => sent.push(entries))

    index.transcripts = [transcript('a', '2026-11-01T10:00:00.000Z')]
    index.emit('changed')
    seshes.emit('changed')
    index.emit('changed')
    vi.advanceTimersByTime(50)
    expect(sent).toHaveLength(1)
    expect(sent[0]?.map((entry) => entry.folder)).toEqual(['/work'])

    // New tool output: the transcript changed, but nothing the list shows did.
    index.emit('changed')
    vi.advanceTimersByTime(50)
    expect(sent).toHaveLength(1)

    index.transcripts = [transcript('a', '2026-11-01T11:00:00.000Z')]
    index.emit('changed')
    vi.advanceTimersByTime(50)
    expect(sent).toHaveLength(2)
  })
})
