import { appendFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import type { Attention } from '../seshes/sesh-manager'
import { useTempDir } from '../test/temp-dir'
import { until } from '../test/until'
import { HostSeshes, MissedNotifications, seshFor } from './host-seshes'
import type { SeshesFrame } from './protocol'

const tempDir = useTempDir()
const all: HostSeshes[] = []
afterEach(() => {
  for (const seshes of all.splice(0)) seshes.stop()
})

function frame(eventsFile: string, activity: SeshesFrame['seshes'][number]['activity'] = 'working'): SeshesFrame {
  return {
    t: 'seshes',
    seshes: [{ id: 's1', title: 'Fix', folder: '/w', conversationId: 'c1', eventsFile, muted: false, activity }],
    quiet: false,
    claudeHome: '/claude',
    launch: { file: 'sesh', args: [], cwd: '/', env: {} },
    updateWaiting: false,
  }
}

function hook(file: string, record: object): void {
  appendFileSync(file, JSON.stringify(record) + '\n')
}

function setup(): { seshes: HostSeshes; notified: [string, Attention][]; eventsFile: string } {
  const eventsFile = path.join(tempDir(), 'events.jsonl')
  // What happened while the app was there; the host must not tell it again.
  writeFileSync(eventsFile, JSON.stringify({ hook_event_name: 'Stop' }) + '\n')
  const notified: [string, Attention][] = []
  const seshes = new HostSeshes({ notify: (seshId, attention) => notified.push([seshId, attention]) })
  all.push(seshes)
  return { seshes, notified, eventsFile }
}

describe('HostSeshes', () => {
  it('takes the activity from the app while it is connected, and follows nothing then', async () => {
    const { seshes, notified, eventsFile } = setup()
    seshes.appArrived()
    seshes.update(frame(eventsFile, 'question'))
    expect(seshes.get('s1')?.activity).toBe('question')
    hook(eventsFile, { hook_event_name: 'Stop' })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(notified).toEqual([])
  })

  it('follows from where the app left off once it goes, and asks to notify what needs the user', async () => {
    const { seshes, notified, eventsFile } = setup()
    seshes.appArrived()
    seshes.update(frame(eventsFile, 'working'))
    seshes.appLeft()
    hook(eventsFile, { hook_event_name: 'Stop', last_assistant_message: 'All done' })
    await until(() => notified.length === 1)
    expect(notified[0]?.[0]).toBe('s1')
    expect(notified[0]?.[1].kind).toBe('done')
    expect(seshes.get('s1')?.activity).toBe('done')
  })

  it("keeps showing background work through helpers' work, until the conversation ends it", async () => {
    const { seshes, eventsFile } = setup()
    seshes.appArrived()
    seshes.update(frame(eventsFile, 'background'))
    const shown: string[] = []
    seshes.on('changed', () => shown.push(seshes.get('s1')?.activity ?? ''))
    seshes.appLeft()
    hook(eventsFile, { hook_event_name: 'PreToolUse', tool_name: 'Bash', agent_id: 'a1' })
    hook(eventsFile, { hook_event_name: 'SubagentStop', agent_id: 'a1' })
    hook(eventsFile, { hook_event_name: 'SessionEnd' })
    await until(() => seshes.get('s1')?.activity === 'idle')
    expect(shown).toEqual(['idle'])
  })

  it("shows background work again once a helper's question is answered", async () => {
    const { seshes, eventsFile } = setup()
    seshes.appArrived()
    seshes.update(frame(eventsFile, 'background'))
    seshes.appLeft()
    hook(eventsFile, { hook_event_name: 'PermissionRequest', tool_name: 'Bash', agent_id: 'a1' })
    await until(() => seshes.get('s1')?.activity === 'question')
    hook(eventsFile, { hook_event_name: 'PostToolUse', tool_name: 'Bash', agent_id: 'a1' })
    await until(() => seshes.get('s1')?.activity === 'background')
  })

  it('stops following when the app comes back, and shows a stopped sesh idle', async () => {
    const { seshes, notified, eventsFile } = setup()
    seshes.update(frame(eventsFile, 'working'))
    seshes.appLeft()
    seshes.appArrived()
    hook(eventsFile, { hook_event_name: 'Stop' })
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(notified).toEqual([])
    seshes.stopped('s1')
    expect(seshes.get('s1')?.activity).toBe('idle')
  })

  it('forgets the wait of a sesh that stops, also when it was idle', () => {
    const { seshes, eventsFile } = setup()
    const waiting = frame(eventsFile, 'idle')
    waiting.seshes = waiting.seshes.map((sesh) => ({ ...sesh, waitUntil: Date.now() + 60_000 }))
    seshes.update(waiting)
    let changes = 0
    seshes.on('changed', () => changes++)
    seshes.stopped('s1')
    expect(seshes.get('s1')?.waitUntil).toBeUndefined()
    expect(changes).toBe(1)
  })
})

describe('MissedNotifications', () => {
  it('keeps what was given, read or not, until the app takes them once', () => {
    const missed = new MissedNotifications()
    const entry = { seshId: 's1', title: 'Fix', folder: '/w', kind: 'done' as const, preview: 'ok', at: 'now' }
    const first = missed.add(entry)
    missed.add({ ...entry, preview: 'again' })
    missed.markRead(first.id)
    expect(missed.take().map(({ preview, read }) => [preview, read])).toEqual([
      ['ok', true],
      ['again', false],
    ])
    expect(missed.take()).toEqual([])
  })
})

describe('seshFor', () => {
  it('is an open sesh with what the notifier reads', () => {
    const sesh = frame('/e').seshes[0]
    if (!sesh) throw new Error('no sesh')
    expect(seshFor({ ...sesh, muted: true })).toMatchObject({ id: 's1', title: 'Fix', open: true, muted: true })
  })
})
