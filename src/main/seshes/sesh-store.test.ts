import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { Sesh } from '../../shared/sesh'
import { useTempDir } from '../test/temp-dir'
import { SeshStore } from './sesh-store'

const tempDir = useTempDir()

const sesh: Sesh = {
  id: 's1',
  folder: '/work/support',
  conversationId: 'c1',
  pastConversationIds: [],
  createdAt: '2026-11-08T10:00:00.000Z',
  lastActiveAt: '2026-11-08T10:00:00.000Z',
  open: true,
}

function store(report = vi.fn()): SeshStore {
  return new SeshStore(tempDir(), report)
}

const seshFile = (): string => path.join(tempDir(), 'seshes.json')

describe('SeshStore', () => {
  it('keeps seshes for next time', () => {
    store().add(sesh)
    expect(store().get('s1')).toEqual(sesh)
  })

  it('updates a sesh and saves it', () => {
    const seshes = store()
    seshes.add(sesh)
    seshes.update('s1', (s) => ({ ...s, title: 'Ticket 4821 refund', open: false }))
    expect(store().get('s1')).toEqual({ ...sesh, title: 'Ticket 4821 refund', open: false })
  })

  it('updates every sesh at once', () => {
    const seshes = store()
    seshes.add(sesh)
    seshes.add({ ...sesh, id: 's2' })
    seshes.updateAll((s) => ({ ...s, open: false }))
    expect(
      store()
        .all()
        .map((s) => s.open),
    ).toEqual([false, false])
  })

  it('keeps a wait that has not run out, and drops one that has or cannot be read, keeping the record', () => {
    const live = { until: Date.now() + 60_000, startedAt: Date.now(), reason: 'CI run' }
    const records = [
      { ...sesh, wait: live },
      { ...sesh, id: 's2', wait: { until: Date.now() - 1, startedAt: 0 } },
      { ...sesh, id: 's3', wait: { until: 'soon' } },
    ]
    writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: records }))
    const seshes = store()
    expect(seshes.get('s1')?.wait).toEqual(live)
    expect(seshes.get('s2')).toEqual({ ...sesh, id: 's2' })
    expect(seshes.get('s3')).toEqual({ ...sesh, id: 's3' })
  })

  it('keeps a colour, and loads a version 1 file written before it', () => {
    writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: [sesh] }))
    const seshes = store()
    expect(seshes.get('s1')).toEqual(sesh)
    seshes.update('s1', (s) => ({ ...s, colour: 3 }))
    expect(store().get('s1')).toMatchObject({ colour: 3 })
  })

  it('loads a record that still says whether its web windows panel was hidden, and drops that field', () => {
    for (const webPanelHidden of [true, 'yes']) {
      writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: [{ ...sesh, webPanelHidden }] }))
      expect(store().get('s1')).toEqual(sesh)
    }
  })

  it("keeps a sesh's Do not disturb, and reads a muted record as on until turned off", () => {
    const records = [
      { ...sesh, doNotDisturb: { since: 1000, until: 2000 } },
      { ...sesh, id: 's2', muted: true },
      { ...sesh, id: 's3', muted: false },
      { ...sesh, id: 's4', doNotDisturb: { since: 'yesterday' } },
    ]
    writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: records }))
    const before = Date.now()
    const seshes = store()
    expect(seshes.get('s1')?.doNotDisturb).toEqual({ since: 1000, until: 2000 })
    expect(seshes.get('s2')?.doNotDisturb?.since).toBeGreaterThanOrEqual(before)
    expect(seshes.get('s2')?.doNotDisturb).not.toHaveProperty('until')
    for (const id of ['s2', 's3', 's4']) expect(seshes.get(id)).not.toHaveProperty('muted')
    expect(seshes.get('s3')).not.toHaveProperty('doNotDisturb')
    expect(seshes.get('s4')).toEqual({ ...sesh, id: 's4' })
  })

  it('keeps whether the user gave the title, and loads a record written before that', () => {
    writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: [{ ...sesh, title: 'Old title' }] }))
    const seshes = store()
    expect(seshes.get('s1')?.titleGiven).toBeUndefined()
    seshes.update('s1', (s) => ({ ...s, title: 'Release notes', titleGiven: true }))
    expect(store().get('s1')).toMatchObject({ title: 'Release notes', titleGiven: true })
  })

  it('keeps when a sesh was reopened, and leaves out a record whose time is not text', () => {
    const report = vi.fn()
    writeFileSync(
      seshFile(),
      JSON.stringify({
        version: 1,
        seshes: [
          { ...sesh, openedAt: '2026-11-16T10:00:00.000Z' },
          { ...sesh, id: 's2', openedAt: 5 },
        ],
      }),
    )
    expect(store(report).all()).toEqual([{ ...sesh, openedAt: '2026-11-16T10:00:00.000Z' }])
  })

  it('leaves out a record with a broken colour', () => {
    const report = vi.fn()
    writeFileSync(
      seshFile(),
      JSON.stringify({
        version: 1,
        seshes: [
          { ...sesh, colour: -1 },
          { ...sesh, id: 's2', colour: 'red' },
        ],
      }),
    )
    expect(store(report).all()).toEqual([])
    expect(report).toHaveBeenCalledOnce()
  })

  it('ignores updates to unknown seshes', () => {
    expect(store().update('nope', (s) => s)).toBeUndefined()
  })

  it('writes atomically, leaving no temp file behind', () => {
    store().add(sesh)
    expect(readdirSync(tempDir())).toEqual(['seshes.json'])
  })

  it('sets an unreadable file aside, starts empty and says so', () => {
    writeFileSync(seshFile(), 'garbage')
    const report = vi.fn()
    expect(store(report).all()).toEqual([])
    expect(readdirSync(tempDir()).some((name) => name.startsWith('seshes.json.unreadable-'))).toBe(true)
    expect(report).toHaveBeenCalledOnce()
  })

  it('keeps the readable seshes when one record is broken, with a copy of the file as it was', () => {
    const broken = { ...sesh, id: 's2', pastConversationIds: 'c0' }
    writeFileSync(seshFile(), JSON.stringify({ version: 1, seshes: [sesh, broken] }))
    const report = vi.fn()
    expect(store(report).all()).toEqual([sesh])
    expect(report).toHaveBeenCalledWith(expect.stringContaining('1 saved sesh could not be read'))
    const copy = readdirSync(tempDir()).find((name) => name.startsWith('seshes.json.unreadable-'))
    expect(copy && JSON.parse(readFileSync(path.join(tempDir(), copy), 'utf8'))).toMatchObject({
      seshes: [sesh, broken],
    })
  })

  it('never overwrites seshes saved by a newer sesh', () => {
    const newer = JSON.stringify({ version: 2, seshes: [{ id: 'future' }] })
    writeFileSync(seshFile(), newer)
    const report = vi.fn()
    const seshes = store(report)
    expect(seshes.all()).toEqual([])
    expect(report).toHaveBeenCalledWith(expect.stringContaining('newer version of sesh'))
    seshes.add(sesh)
    expect(readFileSync(seshFile(), 'utf8')).toBe(newer)
  })
})
