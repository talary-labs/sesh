import { describe, expect, it } from 'vitest'
import type { ConversationStatus, Sesh } from '../../shared/sesh'
import type { IndexedTranscript } from '../conversations/conversation-index'
import type { TranscriptSummary } from '../conversations/transcript-summary'
import { buildListEntries, entryIds } from './list-entries'

function sesh(id: string, fields: Partial<Sesh> = {}): Sesh {
  return {
    id,
    folder: '/work/support',
    conversationId: `c-${id}`,
    pastConversationIds: [],
    createdAt: '2026-11-01T09:00:00.000Z',
    lastActiveAt: '2026-11-01T09:00:00.000Z',
    open: false,
    ...fields,
  }
}

function transcript(conversationId: string, summary: TranscriptSummary): IndexedTranscript {
  return { conversationId, file: `/p/${conversationId}.jsonl`, size: 1, mtimeMs: 1, offset: 1, summary }
}

const prompted = (time: string, fields: TranscriptSummary = {}): TranscriptSummary => ({
  cwd: '/work/vault',
  firstPrompt: 'why does the nightly export fail',
  lastMessageAt: time,
  ...fields,
})

function build(seshes: Sesh[], transcripts: IndexedTranscript[], statuses: Record<string, ConversationStatus> = {}) {
  return buildListEntries({ seshes, statusOf: (id) => statuses[id], transcripts })
}

describe('buildListEntries', () => {
  it('lists conversations no sesh holds, under their own folder, leaving out ones with no message', () => {
    const entries = build(
      [],
      [
        transcript('outside', prompted('2026-11-02T10:00:00.000Z', { aiTitle: 'Nightly export' })),
        transcript('empty', {}),
        transcript('commands-only', { cwd: '/work/vault', lastMessageAt: '2026-11-02T10:00:00.000Z' }),
        transcript('no-folder', { firstPrompt: 'hi', lastMessageAt: '2026-11-02T10:00:00.000Z' }),
      ],
    )
    expect(entries).toEqual([
      {
        kind: 'conversation',
        conversationId: 'outside',
        folder: '/work/vault',
        title: 'Nightly export',
        firstPrompt: 'why does the nightly export fail',
        lastActiveAt: '2026-11-02T10:00:00.000Z',
      },
    ])
  })

  it('shows one entry per sesh, hiding the conversations it holds and held', () => {
    const replaced = sesh('a', { conversationId: 'c2', pastConversationIds: ['c1'] })
    const entries = build(
      [replaced],
      [
        transcript('c1', prompted('2026-11-03T10:00:00.000Z')),
        transcript('c2', prompted('2026-11-02T10:00:00.000Z', { customTitle: 'Ticket 4821 refund' })),
      ],
    )
    expect(entries).toEqual([
      {
        kind: 'sesh',
        seshId: 'a',
        conversationIds: ['c2', 'c1'],
        folder: '/work/support',
        title: 'Ticket 4821 refund',
        firstPrompt: 'why does the nightly export fail',
        lastActiveAt: '2026-11-03T10:00:00.000Z',
        state: 'closed',
      },
    ])
  })

  it('shows a sesh with no message yet, active since it started, with the title it saved', () => {
    const entries = build([sesh('new', { title: 'Saved title' })], [], { new: { state: 'running' } })
    expect(entries).toEqual([
      {
        kind: 'sesh',
        seshId: 'new',
        conversationIds: ['c-new'],
        folder: '/work/support',
        title: 'Saved title',
        lastActiveAt: '2026-11-01T09:00:00.000Z',
        state: 'running',
      },
    ])
  })

  it("shows a title the user gave the sesh over the transcript's title", () => {
    const given = sesh('named', { title: 'Release notes', titleGiven: true })
    const made = sesh('made', { title: 'Saved title' })
    const entries = build(
      [given, made],
      [
        transcript('c-named', prompted('2026-11-02T10:00:00.000Z', { aiTitle: 'Writing release notes' })),
        transcript('c-made', prompted('2026-11-02T10:00:00.000Z', { aiTitle: 'Nightly export' })),
      ],
    )
    expect(entries.map((entry) => entry.title)).toEqual(['Release notes', 'Nightly export'])
  })

  it('keeps a closed sesh with no message yet: reopening it starts its conversation afresh', () => {
    const entries = build([sesh('quiet')], [])
    expect(entries).toEqual([
      {
        kind: 'sesh',
        seshId: 'quiet',
        conversationIds: ['c-quiet'],
        folder: '/work/support',
        lastActiveAt: '2026-11-01T09:00:00.000Z',
        state: 'closed',
      },
    ])
  })

  it("carries a sesh's colour once it has one", () => {
    const entries = build([sesh('coloured', { colour: 4 }), sesh('old')], [])
    expect(entries.map((entry) => (entry.kind === 'sesh' ? entry.colour : undefined))).toEqual([4, undefined])
    expect(entries[1]).not.toHaveProperty('colour')
  })

  it('tells running, ended and closed seshes apart', () => {
    const entries = build([sesh('running'), sesh('ended'), sesh('closed')], [], {
      running: { state: 'running' },
      ended: { state: 'ended', exitCode: 0, unexpected: false },
    })
    expect(entries.map((entry) => (entry.kind === 'sesh' ? entry.state : entry.kind))).toEqual([
      'running',
      'ended',
      'closed',
    ])
  })

  it('marks entries whose folder is a git worktree', () => {
    const entries = buildListEntries({
      seshes: [sesh('tree', { folder: '/work/repo-feature' }), sesh('repo', { folder: '/work/repo' })],
      statusOf: () => undefined,
      transcripts: [transcript('outside', prompted('2026-11-02T10:00:00.000Z', { cwd: '/work/repo-feature' }))],
      isWorktree: (folder) => folder === '/work/repo-feature',
    })
    expect(entries.map((entry) => [entry.folder, entry.worktree])).toEqual([
      ['/work/repo-feature', true],
      ['/work/repo', undefined],
      ['/work/repo-feature', true],
    ])
    expect(entries[1]).not.toHaveProperty('worktree')
  })
})

describe('entryIds', () => {
  it('collects sesh ids, the conversations seshes hold and held, and other conversations', () => {
    const entries = build(
      [sesh('a', { conversationId: 'c2', pastConversationIds: ['c1'] })],
      [transcript('outside', prompted('2026-11-02T10:00:00.000Z'))],
    )
    expect([...entryIds(entries)].sort()).toEqual(['a', 'c1', 'c2', 'outside'])
  })
})
