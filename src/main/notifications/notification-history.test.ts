import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { useTempDir } from '../test/temp-dir'
import { HISTORY_SIZE, NotificationHistory, type NewNotification } from './notification-history'

const tempDir = useTempDir()

function moment(seshId: string, preview = 'Done.'): NewNotification {
  return { seshId, title: `Sesh ${seshId}`, folder: '/work', kind: 'done', preview, at: '2026-11-13T10:00:00.000Z' }
}

describe('NotificationHistory', () => {
  it('keeps notifications newest first, unread, across restarts', () => {
    const dir = tempDir()
    const history = new NotificationHistory(dir, vi.fn())
    const changes = vi.fn()
    history.on('changed', changes)
    history.add(moment('a', 'first'))
    history.add(moment('b', 'second'))
    history.flush()
    expect(changes).toHaveBeenCalledTimes(2)
    const kept = new NotificationHistory(dir, vi.fn()).list()
    expect(kept.map(({ preview }) => preview)).toEqual(['second', 'first'])
    expect(kept.every(({ read, done }) => !read && !done)).toBe(true)
  })

  it('keeps only the most recent ones', () => {
    const history = new NotificationHistory(tempDir(), vi.fn())
    for (let index = 0; index <= HISTORY_SIZE; index++) history.add(moment('a', String(index)))
    expect(history.list()).toHaveLength(HISTORY_SIZE)
    expect(history.list().at(-1)?.preview).toBe('1')
  })

  it('reads by notification and by sesh, marks done and clears the done ones', () => {
    const dir = tempDir()
    const history = new NotificationHistory(dir, vi.fn())
    const first = history.add(moment('a'))
    const second = history.add(moment('a'))
    const other = history.add(moment('b'))
    history.markRead(first.id)
    expect(history.list().find(({ id }) => id === first.id)?.read).toBe(true)
    history.markSeshRead('a')
    expect(history.list().find(({ id }) => id === second.id)?.read).toBe(true)
    expect(history.list().find(({ id }) => id === other.id)?.read).toBe(false)

    history.markDone(other.id)
    expect(history.list().find(({ id }) => id === other.id)).toMatchObject({ read: true, done: true })
    history.clearDone()
    expect(history.list().map(({ id }) => id)).toEqual([second.id, first.id])
    history.markAllDone()
    history.clearDone()
    history.flush()
    expect(new NotificationHistory(dir, vi.fn()).list()).toEqual([])
  })

  it('marks done and clears one sesh only when given its id', () => {
    const history = new NotificationHistory(tempDir(), vi.fn())
    const mine = history.add(moment('a'))
    const other = history.add(moment('b'))
    history.markAllDone('a')
    expect(history.list().find(({ id }) => id === mine.id)).toMatchObject({ read: true, done: true })
    expect(history.list().find(({ id }) => id === other.id)).toMatchObject({ read: false, done: false })
    history.markDone(other.id)
    history.clearDone('a')
    expect(history.list().map(({ id }) => id)).toEqual([other.id])
  })

  it('drops saved entries it cannot use', () => {
    const dir = tempDir()
    const good = { ...moment('a'), id: 'n1', read: false, done: false }
    writeFileSync(
      path.join(dir, 'notifications.json'),
      JSON.stringify({ version: 1, notifications: [good, { ...good, kind: 'party' }, 'x'] }),
    )
    expect(new NotificationHistory(dir, vi.fn()).list()).toEqual([good])
  })
})
