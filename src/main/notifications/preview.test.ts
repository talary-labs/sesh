import { describe, expect, it } from 'vitest'
import { lastMessageOf, notificationMessageOf, previewText, transcriptPreview } from './preview'

const assistant = (content: unknown): string =>
  JSON.stringify({ type: 'assistant', message: { role: 'assistant', content } })
const user = (text: string): string => JSON.stringify({ type: 'user', message: { role: 'user', content: text } })

describe('previewText', () => {
  it('makes one plain line', () => {
    expect(previewText('  All **42** tests\n\npass.\tShall I\u0007 commit? <b>x</b> ')).toBe(
      'All **42** tests pass. Shall I commit? <b>x</b>',
    )
  })

  it('cuts long text at a word, with a mark', () => {
    const preview = previewText('word '.repeat(200))
    expect(preview.length).toBeLessThanOrEqual(300)
    expect(preview.endsWith('word…')).toBe(true)
  })

  it('cuts a text without spaces where it must', () => {
    expect(previewText('x'.repeat(500))).toBe(`${'x'.repeat(299)}…`)
  })
})

describe('transcriptPreview', () => {
  it('reads the text of the last message for a finished turn', () => {
    const lines = [
      user('run the tests'),
      assistant([{ type: 'text', text: 'Running them.' }]),
      assistant([{ type: 'tool_use', name: 'Bash', input: { command: 'npm test' } }]),
      assistant([{ type: 'text', text: 'All 42 tests pass.' }]),
      JSON.stringify({ type: 'system', subtype: 'turn_duration' }),
    ]
    expect(transcriptPreview(lines, 'done')).toBe('All 42 tests pass.')
  })

  it('reads the questions the agent asks', () => {
    const asked = assistant([
      { type: 'text', text: 'One thing first.' },
      {
        type: 'tool_use',
        name: 'AskUserQuestion',
        input: { questions: [{ question: 'Which database should I use?', options: [] }] },
      },
    ])
    expect(transcriptPreview([asked], 'question')).toBe('Which database should I use?')
  })

  it('reads what the agent wants permission for', () => {
    const lines = [assistant([{ type: 'tool_use', name: 'Bash', input: { command: 'rm -rf out', description: 'x' } }])]
    expect(transcriptPreview(lines, 'permission')).toBe('Bash: rm -rf out')
    expect(transcriptPreview([assistant([{ type: 'tool_use', name: 'Odd', input: {} }])], 'permission')).toBe('Odd')
  })

  it('says nothing about a permission from an older message', () => {
    const lines = [
      assistant([{ type: 'tool_use', name: 'Bash', input: { command: 'ls' } }]),
      assistant([{ type: 'text', text: 'Done.' }]),
    ]
    expect(transcriptPreview(lines, 'permission')).toBeUndefined()
  })

  it('skips lines it cannot read', () => {
    expect(transcriptPreview(['{"assistant" broken', user('hi')], 'done')).toBeUndefined()
  })
})

describe('hook input', () => {
  it('reads the last message and a notification message', () => {
    expect(lastMessageOf({ last_assistant_message: 'Done.' })).toBe('Done.')
    expect(lastMessageOf({ last_assistant_message: 3 })).toBeUndefined()
    expect(notificationMessageOf({ message: 'Claude needs your permission to use Bash' })).toBe(
      'Claude needs your permission to use Bash',
    )
    expect(notificationMessageOf(undefined)).toBeUndefined()
  })
})

describe('transcriptPreview for a waiting message', () => {
  const tool = (name: string, command: string): string => assistant([{ type: 'tool_use', name, input: { command } }])

  it('ignores a message already answered', () => {
    expect(transcriptPreview([tool('Bash', 'ls'), user('result')], 'permission')).toBeUndefined()
  })

  it('reads a permission only for the tool asked about', () => {
    expect(transcriptPreview([tool('Bash', 'rm -rf out')], 'permission', 'Bash')).toBe('Bash: rm -rf out')
    expect(transcriptPreview([tool('Bash', 'rm -rf out')], 'permission', 'Write')).toBeUndefined()
  })
})
