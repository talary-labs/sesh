import { describe, expect, it } from 'vitest'
import {
  FIRST_PROMPT_LENGTH,
  addToSummary,
  hasPrompt,
  isSummaryLine,
  summaryTitle,
  type TranscriptSummary,
} from './transcript-summary'

const CWD = '/home/me/support'

function user(content: unknown, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { type: 'user', cwd: CWD, timestamp: '2026-11-01T10:00:00.000Z', message: { role: 'user', content }, ...extra }
}

function summarize(...records: unknown[]): TranscriptSummary {
  const summary: TranscriptSummary = {}
  for (const record of records) addToSummary(summary, record)
  return summary
}

describe('transcript summary', () => {
  it('takes the folder, the first prompt and the newest message time', () => {
    const summary = summarize(
      user('why does the nightly export fail'),
      { type: 'assistant', cwd: CWD, timestamp: '2026-11-01T10:00:05.000Z', message: { content: [] } },
      user('and the weekly one?', { timestamp: '2026-11-01T10:02:00.000Z' }),
    )
    expect(summary).toEqual({
      cwd: CWD,
      firstPrompt: 'why does the nightly export fail',
      lastMessageAt: '2026-11-01T10:02:00.000Z',
    })
    expect(hasPrompt(summary)).toBe(true)
  })

  it('takes the latest folder, where a conversation resumed in another folder carries on', () => {
    const summary = summarize(
      user('started in docker-shell', { cwd: '/home/me/docker-shell' }),
      user('resumed here', { cwd: '/home/me/sesh', timestamp: '2026-11-02T10:00:00.000Z' }),
    )
    expect(summary.cwd).toBe('/home/me/sesh')
    expect(summary.firstPrompt).toBe('started in docker-shell')
  })

  it('keeps the newest time even when records arrive out of order', () => {
    const summary = summarize(
      user('first', { timestamp: '2026-11-01T10:05:00.000Z' }),
      user('second', { timestamp: '2026-11-01T10:01:00.000Z' }),
    )
    expect(summary.lastMessageAt).toBe('2026-11-01T10:05:00.000Z')
  })

  it('skips tool results, messages the agent added, subagent messages and slash commands', () => {
    const summary = summarize(
      user([{ type: 'tool_result', content: 'ok' }]),
      user([{ type: 'text', text: 'Caveat: the messages below were generated' }], { isMeta: true }),
      user('subagent task', { isSidechain: true }),
      user('<command-name>/model</command-name>\n<command-args></command-args>'),
      user('<local-command-stdout>Set model</local-command-stdout>'),
    )
    expect(summary.firstPrompt).toBeUndefined()
    expect(hasPrompt(summary)).toBe(false)
    expect(summary.cwd).toBe(CWD)
  })

  it('reads text blocks and counts an image-only message as a prompt', () => {
    expect(summarize(user([{ type: 'text', text: 'look at\nthis' }, { type: 'image' }])).firstPrompt).toBe(
      'look at this',
    )
    const imageOnly = summarize(user([{ type: 'image', source: {} }]))
    expect(imageOnly.firstPrompt).toBe('')
    expect(hasPrompt(imageOnly)).toBe(true)
  })

  it('puts a long first prompt on one line and shortens it', () => {
    const summary = summarize(user(`  line one\n\n${'x'.repeat(500)}`))
    expect(summary.firstPrompt?.startsWith('line one x')).toBe(true)
    expect(summary.firstPrompt).toHaveLength(FIRST_PROMPT_LENGTH)
  })

  it('prefers a title the user set over one the agent generated, whatever the order', () => {
    const summary = summarize(
      { type: 'custom-title', customTitle: 'Refund ticket' },
      { type: 'ai-title', aiTitle: 'Investigate refund' },
    )
    expect(summaryTitle(summary)).toBe('Refund ticket')
    expect(summaryTitle(summarize({ type: 'ai-title', aiTitle: 'Investigate refund' }))).toBe('Investigate refund')
  })

  it('ignores records it does not know and values of the wrong type', () => {
    const summary = summarize(
      null,
      'text',
      { type: 'attachment', cwd: '/elsewhere', timestamp: '2030-01-01T00:00:00.000Z' },
      { type: 'user', cwd: 42, timestamp: 7, message: 'not an object' },
    )
    expect(summary).toEqual({})
  })

  it('lets only lines that may matter through the quick check', () => {
    expect(isSummaryLine('{"type":"user","message":{}}')).toBe(true)
    expect(isSummaryLine('{"type":"assistant"}')).toBe(true)
    expect(isSummaryLine('{"type":"ai-title","aiTitle":"x"}')).toBe(true)
    expect(isSummaryLine('{"type":"attachment"}')).toBe(false)
    expect(isSummaryLine('{"type":"queue-operation","content":"hi"}')).toBe(false)
  })
})
