import { describe, expect, it } from 'vitest'
import type { HostSesh } from '../protocol'
import { memoryText, trayModel, type TraySesh } from './tray-model'
import { menuItems, withDot } from './tray-view'

const GB = 1024 ** 3
const MB = 1024 ** 2

function sesh(id: string, change: Partial<TraySesh> = {}): TraySesh {
  const base: HostSesh = {
    id,
    title: `Title ${id}`,
    folder: `/work/${id}`,
    conversationId: `c-${id}`,
    eventsFile: `/data/${id}.jsonl`,
    muted: false,
    activity: 'idle',
  }
  return { ...base, ...change }
}

describe('trayModel', () => {
  it('lists each running sesh with its activity, folder and memory, then the actions', () => {
    const look = trayModel({
      seshes: [
        sesh('api', { activity: 'working', bytes: 640 * MB }),
        sesh('vault', { activity: 'question', bytes: 3 * GB }),
      ],
      updateWaiting: false,
      platform: 'win32',
    })
    expect(look.tooltip).toBe('sesh: 2 seshes running · 3.6 GB')
    expect(look.dot).toBe(true)
    expect(look.entries.map((entry) => ('label' in entry ? entry.label : '---'))).toEqual([
      'sesh: 2 seshes running · 3.6 GB',
      '● Title api · api · working · 640 MB',
      '? Title vault · vault · waiting for you · 3.0 GB (large)',
      '---',
      'Open sesh',
      'Stop all seshes',
      'Quit sesh (stop all seshes)',
    ])
    expect(
      menuItems(look.entries)
        .filter(({ seshId }) => seshId === 'api')
        .map(({ item }) => item),
    ).toEqual(['open-sesh', 'stop-sesh'])
  })

  it('puts Open sesh first on Linux, offers the update, and has no dot while nothing waits for the user', () => {
    const look = trayModel({ seshes: [sesh('a', { activity: 'background' })], updateWaiting: true, platform: 'linux' })
    expect(look.dot).toBe(false)
    expect(look.entries[0]).toEqual({ kind: 'item', item: 'open', label: 'Open sesh' })
    expect(menuItems(look.entries).map(({ item }) => item)).toContain('restart-host')
    expect(look.entries[2]).toEqual({ kind: 'header', label: 'sesh: 1 sesh running' })
  })

  it('says when nothing runs, and offers no Stop all then', () => {
    const look = trayModel({ seshes: [], updateWaiting: false, platform: 'win32' })
    expect(look.tooltip).toBe('sesh: No seshes running')
    expect(menuItems(look.entries).map(({ item }) => item)).toEqual(['open', 'quit'])
  })

  it('marks memory over 2 GB as large', () => {
    expect(memoryText(2 * GB)).toBe('2.0 GB')
    expect(memoryText(2.5 * GB)).toBe('2.5 GB (large)')
    expect(memoryText(100)).toBe('1 MB')
  })
})

describe('withDot', () => {
  it('draws an opaque orange dot in the bottom right corner only', () => {
    const size = 16
    const dotted = withDot(Buffer.alloc(size * size * 4), size, size)
    const pixel = (x: number, y: number): number[] => [...dotted.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)]
    expect(pixel(size - 3, size - 3)).toEqual([0x1a, 0x8c, 0xff, 0xff])
    expect(pixel(0, 0)).toEqual([0, 0, 0, 0])
  })
})
