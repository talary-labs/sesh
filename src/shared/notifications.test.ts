import { describe, expect, it } from 'vitest'
import { notificationsFor, unreadCount, type SeshNotification } from './notifications'

function notification(id: string, seshId: string, read = false): SeshNotification {
  return { id, seshId, title: seshId, folder: '/work', kind: 'done', preview: '', at: '', read, done: false }
}

describe('notificationsFor', () => {
  const all = [notification('1', 'a'), notification('2', 'b'), notification('3', 'a', true)]

  it('keeps every notification when no sesh is given', () => {
    expect(notificationsFor(all, undefined)).toEqual(all)
  })

  it("keeps only the sesh's notifications, and so counts only its unread ones", () => {
    const mine = notificationsFor(all, 'a')
    expect(mine.map(({ id }) => id)).toEqual(['1', '3'])
    expect(unreadCount(mine)).toBe(1)
  })
})
