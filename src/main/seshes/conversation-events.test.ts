import { appendFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Sesh } from '../../shared/sesh'
import { useTempDir } from '../test/temp-dir'
import { ConversationWatcher, sessionStartConversation, switchConversation } from './conversation-events'

const tempDir = useTempDir()

const startupLine = (id: string): string =>
  JSON.stringify({ session_id: id, transcript_path: '', hook_event_name: 'SessionStart', source: 'startup' }) + '\n'

describe('sessionStartConversation', () => {
  it('reads the conversation id the hook received', () => {
    expect(sessionStartConversation({ session_id: 'c2', hook_event_name: 'SessionStart', source: 'clear' })).toBe('c2')
  })

  it('ignores anything without a conversation id', () => {
    expect(sessionStartConversation({ hook_event_name: 'SessionStart' })).toBeUndefined()
    expect(sessionStartConversation({ hook_event_name: 'SessionStart', session_id: '' })).toBeUndefined()
    expect(sessionStartConversation(null)).toBeUndefined()
  })

  it('ignores other hook events, such as the end of the conversation /clear left', () => {
    expect(sessionStartConversation({ session_id: 'c1', hook_event_name: 'SessionEnd' })).toBeUndefined()
  })
})

describe('switchConversation', () => {
  const sesh: Sesh = {
    id: 's1',
    folder: '/work',
    conversationId: 'c2',
    pastConversationIds: ['c1'],
    createdAt: '',
    lastActiveAt: '',
    open: true,
  }

  it('holds the new conversation and keeps the old ones, newest first', () => {
    expect(switchConversation(sesh, 'c3')).toMatchObject({ conversationId: 'c3', pastConversationIds: ['c2', 'c1'] })
  })

  it('does not list the current conversation as a past one when going back to it', () => {
    expect(switchConversation(sesh, 'c1')).toMatchObject({ conversationId: 'c1', pastConversationIds: ['c2'] })
  })

  it('changes nothing for the same conversation', () => {
    expect(switchConversation(sesh, 'c2')).toBe(sesh)
  })
})

describe('ConversationWatcher', () => {
  function setup(): { watcher: ConversationWatcher; eventsFile: string; conversations: string[] } {
    const eventsFile = path.join(tempDir(), 'events.jsonl')
    writeFileSync(eventsFile, '')
    const watcher = new ConversationWatcher({ eventsFile, conversationId: 'c1' })
    const conversations: string[] = []
    watcher.on('conversation', (id) => conversations.push(id))
    return { watcher, eventsFile, conversations }
  }

  it('does not switch for the startup event of the conversation it already holds', () => {
    const { watcher, eventsFile, conversations } = setup()
    appendFileSync(eventsFile, startupLine('c1'))
    watcher.poll()
    expect(conversations).toEqual([])
  })

  it('switches when the agent starts a new conversation, and back', () => {
    const { watcher, eventsFile, conversations } = setup()
    appendFileSync(eventsFile, startupLine('c1'))
    watcher.poll()
    appendFileSync(
      eventsFile,
      JSON.stringify({ session_id: 'c2', hook_event_name: 'SessionStart', source: 'clear' }) + '\n',
    )
    watcher.poll()
    appendFileSync(
      eventsFile,
      JSON.stringify({ session_id: 'c1', hook_event_name: 'SessionStart', source: 'resume' }) + '\n',
    )
    watcher.poll()
    expect(conversations).toEqual(['c2', 'c1'])
  })

  it('reports every hook event it reads', () => {
    const { watcher, eventsFile } = setup()
    const names: string[] = []
    watcher.on('event', ({ name }) => names.push(name))
    appendFileSync(eventsFile, '{"hook_event_name":"UserPromptSubmit"}\n{"hook_event_name":"Stop"}\n{"no":"name"}\n')
    watcher.poll()
    expect(names).toEqual(['UserPromptSubmit', 'Stop'])
  })
})
