import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import type { HostSesh, HostFrame, HostTerminalInfo, SeshesFrame } from '../protocol'
import { TrayController } from './tray-controller'
import type { TrayLook } from './tray-model'

class FakeSeshes extends EventEmitter<{ changed: [] }> {
  seshes: HostSesh[] = []
  state: SeshesFrame | undefined = undefined
  readonly stoppedIds: string[] = []

  list(): HostSesh[] {
    return this.seshes
  }

  stopped(seshId: string): void {
    this.stoppedIds.push(seshId)
  }
}

function setup(running: string[], activity: HostSesh['activity'] = 'idle', apps = 0) {
  const seshes = new FakeSeshes()
  seshes.seshes = running
    .filter((tabId) => !tabId.includes('/'))
    .map((id) => ({ id, title: id, folder: `/w/${id}`, conversationId: id, eventsFile: '', muted: false, activity }))
  const terminals = {
    infos: running.map((tabId): HostTerminalInfo => ({ tabId, meta: {} })),
    stoppedTabs: [] as string[],
    list() {
      return this.infos
    },
    pids() {
      return new Map(running.map((tabId, index) => [tabId, 100 + index]))
    },
    stop(tabId: string) {
      this.stoppedTabs.push(tabId)
    },
  }
  const sent: HostFrame[] = []
  const launched: string[][] = []
  const looks: (TrayLook | 'hidden')[] = []
  let confirm = true
  const tray = new TrayController({
    terminals,
    seshes,
    apps: { appCount: () => apps, sendToApps: (frame) => sent.push(frame) },
    view: { show: (look) => looks.push(look), hide: () => looks.push('hidden') },
    launchApp: (args) => launched.push(args),
    confirmStop: () => Promise.resolve(confirm),
    measure: (roots) => Promise.resolve(new Map(roots.map((pid) => [pid, pid * 1024 * 1024]))),
    platform: 'win32',
  })
  return { tray, terminals, seshes, sent, launched, looks, refuse: () => (confirm = false) }
}

describe('TrayController', () => {
  it('shows the running seshes, with their memory once measured, and hides when nothing needs it', async () => {
    const { tray, looks, terminals } = setup(['a', 'a/t1'])
    tray.refresh()
    await tray.poll()
    const last = looks.at(-1)
    if (!last || last === 'hidden') throw new Error('no tray shown')
    // 100 MB for the conversation and 101 MB for its terminal.
    expect(last.tooltip).toBe('sesh: 1 sesh running · 201 MB')
    terminals.infos = []
    tray.refresh()
    expect(looks.at(-1)).toBe('hidden')
  })

  it('shows the tray again only when what it shows changed', async () => {
    const { tray, looks } = setup(['a'])
    tray.refresh()
    tray.refresh()
    expect(looks).toHaveLength(1)
    await tray.poll()
    await tray.poll()
    expect(looks).toHaveLength(2)
  })

  it('stops one sesh, every terminal of it, and says it is stopped', async () => {
    const { tray, terminals, seshes } = setup(['a', 'a/t1', 'b'])
    await tray.choose('stop-sesh', 'a')
    expect(terminals.stoppedTabs).toEqual(['a', 'a/t1'])
    expect(seshes.stoppedIds).toEqual(['a'])
  })

  it('asks before quitting while an agent works, and quits only on yes', async () => {
    const refused = setup(['a'], 'working', 1)
    refused.refuse()
    await refused.tray.choose('quit')
    expect(refused.terminals.stoppedTabs).toEqual([])
    const confirmed = setup(['a'], 'working', 1)
    await confirmed.tray.choose('quit')
    expect(confirmed.terminals.stoppedTabs).toEqual(['a'])
    expect(confirmed.sent).toContainEqual({ t: 'command', name: 'quit' })
  })

  it('opens sesh in the connected app, else starts it, on one sesh when asked', async () => {
    const connected = setup(['a'], 'idle', 1)
    await connected.tray.choose('open-sesh', 'a')
    expect(connected.sent).toEqual([{ t: 'command', name: 'show', seshId: 'a' }])
    const closed = setup(['a'])
    await closed.tray.choose('open-sesh', 'a')
    await closed.tray.choose('restart-host')
    expect(closed.launched).toEqual([['--show-sesh=a'], ['--restart-host']])
  })

  it('sends the memory to connected apps', async () => {
    const { tray, sent } = setup(['a'], 'idle', 1)
    tray.refresh()
    await tray.poll()
    expect(sent).toContainEqual({ t: 'usage', bytes: { a: 100 * 1024 * 1024 } })
  })
})
