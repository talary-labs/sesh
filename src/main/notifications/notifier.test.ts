import { describe, expect, it, vi } from 'vitest'
import type { Sesh } from '../../shared/sesh'
import { NotificationHistory } from './notification-history'
import { Notifier, transcriptTail, type NotifierOptions, type Toast } from './notifier'
import { useTempDir } from '../test/temp-dir'

const tempDir = useTempDir()

const SESH: Sesh = {
  id: 's1',
  folder: '/work/app',
  title: 'Fix the login',
  conversationId: 'c1',
  pastConversationIds: [],
  createdAt: '',
  lastActiveAt: '',
  open: true,
  colour: 2,
}

const assistantLine = (text: string): string =>
  JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text }] } })

function setup(change: Partial<NotifierOptions> = {}, sesh: Sesh = SESH) {
  const history = new NotificationHistory(tempDir(), vi.fn())
  const shown: { toast: Toast; click: () => void }[] = []
  const goTo = vi.fn()
  const options: NotifierOptions = {
    history,
    toaster: { show: (toast, click) => shown.push({ toast, click }) },
    seshOf: (seshId) => (seshId === sesh.id ? sesh : undefined),
    isLookingAt: () => false,
    doNotDisturb: () => false,
    transcriptTail: () => Promise.resolve([assistantLine('From the transcript.')]),
    goTo,
    previewDelayMs: 0,
    ...change,
  }
  return { notifier: new Notifier(options), history, shown, goTo }
}

describe('Notifier', () => {
  it('names the sesh, says what happened and previews the last message', async () => {
    const { notifier, history, shown } = setup()
    await notifier.notify('s1', {
      kind: 'done',
      event: { name: 'Stop', record: { last_assistant_message: 'All 42 tests pass.\nShall I commit?' } },
    })
    expect(shown.map(({ toast }) => toast)).toEqual([
      {
        seshId: 's1',
        title: 'Fix the login',
        body: 'Finished its turn in /work/app\nAll 42 tests pass. Shall I commit?',
      },
    ])
    expect(history.list()).toMatchObject([
      { seshId: 's1', title: 'Fix the login', folder: '/work/app', colour: 2, kind: 'done', read: false },
    ])
  })

  it('reads the transcript when the event has no message, then the notification message', async () => {
    const { notifier, history } = setup()
    await notifier.notify('s1', { kind: 'done', event: { name: 'Stop', record: {} } })
    expect(history.list()[0]?.preview).toBe('From the transcript.')

    const empty = setup({ transcriptTail: () => Promise.reject(new Error('gone')) })
    await empty.notifier.notify('s1', {
      kind: 'permission',
      event: { name: 'Notification', record: { message: 'Claude needs your permission to use Bash' } },
    })
    expect(empty.history.list()[0]?.preview).toBe('Claude needs your permission to use Bash')
  })

  it('uses the folder name while the sesh has no title, and says how it ended', async () => {
    const { notifier, shown } = setup({ transcriptTail: () => Promise.resolve([]) }, { ...SESH, title: undefined })
    await notifier.notify('s1', { kind: 'ended', exitCode: 3 })
    expect(shown[0]?.toast).toMatchObject({
      title: 'app',
      body: 'Conversation ended unexpectedly in /work/app\nClaude Code stopped with exit code 3.',
    })
  })

  it('previews a question the agent ended its turn with', async () => {
    const { notifier, shown } = setup({ transcriptTail: () => Promise.reject(new Error('not read')) })
    await notifier.notify('s1', {
      kind: 'question',
      event: { name: 'Stop', record: { last_assistant_message: 'Option 2 fits.\nShall I build it?' } },
    })
    expect(shown[0]?.toast.body).toMatch(/Option 2 fits. Shall I build it\?$/)
  })

  it('says nothing about the sesh the user looks at', async () => {
    const { notifier, history, shown } = setup({ isLookingAt: () => true })
    await notifier.notify('s1', { kind: 'question' })
    expect(history.list()).toEqual([])
    expect(shown).toEqual([])
  })

  it('keeps notifications during Do not disturb in the history only', async () => {
    const asked: string[] = []
    const quiet = setup({ doNotDisturb: (seshId) => asked.push(seshId) > 0 })
    await quiet.notifier.notify('s1', { kind: 'done' })
    expect(asked).toEqual(['s1'])
    expect(quiet.shown).toEqual([])
    expect(quiet.history.list()).toHaveLength(1)
  })

  it('notes a page opened in the background in the history, with no desktop notification', () => {
    const { notifier, history, shown } = setup()
    notifier.note('s1', 'opened', 'https://example.com/')
    notifier.note('gone', 'held', 'https://example.com/')
    expect(shown).toEqual([])
    expect(history.list()).toMatchObject([
      { seshId: 's1', kind: 'opened', preview: 'https://example.com/', read: false },
    ])
  })

  it('goes to the sesh and marks the notification read on a click', async () => {
    const { notifier, history, shown, goTo } = setup()
    await notifier.notify('s1', { kind: 'question' })
    shown[0]?.click()
    expect(goTo).toHaveBeenCalledWith('s1')
    expect(history.list()[0]?.read).toBe(true)
  })
})

describe('transcriptTail', () => {
  it('looks for no file outside the projects folder', async () => {
    expect(await transcriptTail(tempDir(), '../../secrets')).toEqual([])
  })
})

describe('Notifier rechecks and previews', () => {
  it('says nothing when the user switched to the sesh, it closed, or sesh quit while the preview was read', async () => {
    let looking = false
    const switched = setup({
      isLookingAt: () => looking,
      transcriptTail: () => {
        looking = true
        return Promise.resolve([])
      },
    })
    await switched.notifier.notify('s1', { kind: 'question' })
    expect(switched.history.list()).toEqual([])

    const closed = setup({}, { ...SESH, open: false })
    await closed.notifier.notify('s1', { kind: 'done' })
    expect(closed.history.list()).toEqual([])

    const quitting = setup()
    const pending = quitting.notifier.notify('s1', { kind: 'question' })
    quitting.notifier.stop()
    await pending
    expect(quitting.history.list()).toEqual([])
  })

  it('shows the error of a failed turn and the exit code of an ended conversation, not old text', async () => {
    const { notifier, history } = setup()
    await notifier.notify('s1', {
      kind: 'failed',
      event: { name: 'StopFailure', record: { error: 'rate_limit', last_assistant_message: 'API Error: Rate limit.' } },
    })
    await notifier.notify('s1', { kind: 'ended', exitCode: 1 })
    expect(history.list().map(({ preview }) => preview)).toEqual([
      'Claude Code stopped with exit code 1.',
      'API Error: Rate limit.',
    ])
  })

  it('names the tool asked for rather than an earlier one', async () => {
    const answered = JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }] },
    })
    const result = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result' }] } })
    const { notifier, history } = setup({ transcriptTail: () => Promise.resolve([answered, result]) })
    await notifier.notify('s1', {
      kind: 'permission',
      event: { name: 'PermissionRequest', record: { tool_name: 'Write' } },
    })
    expect(history.list()[0]?.preview).toBe('Write')
  })

  it('shows names as one plain line', async () => {
    const { notifier, shown } = setup({}, { ...SESH, title: 'Fix\nthe ‮login' })
    await notifier.notify('s1', { kind: 'done', event: { name: 'Stop', record: { last_assistant_message: 'x' } } })
    expect(shown[0]?.toast.title).toBe('Fix the login')
  })
})
