import { describe, expect, it } from 'vitest'
import type { Pin } from '../../../shared/pins'
import type { Sesh } from '../../../shared/sesh'
import type { ListEntry, ListLayout } from '../../../shared/sesh-list'
import type { MenuTarget } from './ListMenu'
import { keptWhileListHidden, menuItems } from './menu-items'

const LAYOUT = { hiddenFolders: [] as string[] } as unknown as ListLayout

const group = { key: '/work/api', folder: '/work/api', name: 'api' }

const conversation: ListEntry = {
  kind: 'conversation',
  conversationId: 'c1',
  folder: '/work/api',
  lastActiveAt: '2026-11-16T10:00:00.000Z',
}

const sesh = {
  id: 's1',
  folder: '/work/api',
  conversationId: 'c-new',
  pastConversationIds: ['c-old'],
} as Sesh

function labels(target: MenuTarget, pins: Pin[] = []): string[] {
  return menuItems(target, LAYOUT, pins, 'File Explorer').map((item) => item.label)
}

describe('menuItems', () => {
  it('offers Pin folder on a folder in Active, Conversations and Hidden, with opening it', () => {
    expect(labels({ kind: 'group', group, section: 'active' })).toEqual([
      'Pin folder',
      'Start a sesh here',
      'Open in File Explorer',
    ])
    expect(labels({ kind: 'group', group, section: 'folders' })).toEqual([
      'Pin folder',
      'Hide',
      'Start a sesh here',
      'Open in File Explorer',
    ])
    expect(labels({ kind: 'group', group, section: 'hidden' })).toEqual([
      'Pin folder',
      'Unhide',
      'Start a sesh here',
      'Open in File Explorer',
    ])
  })

  it('offers Unpin folder on a pinned folder in any section', () => {
    const pins: Pin[] = [{ folder: '/work/api', missing: false }]
    expect(labels({ kind: 'group', group, section: 'pinned' }, pins)[0]).toBe('Unpin folder')
    expect(labels({ kind: 'group', group, section: 'active' }, pins)[0]).toBe('Unpin folder')
  })

  it('offers Pin folder and Unpin its conversations on a folder in Pinned for its conversations only', () => {
    const pins: Pin[] = [{ folder: '/work/api', missing: false, conversationIds: ['c1'], onlyConversations: true }]
    expect(labels({ kind: 'group', group, section: 'pinned' }, pins)).toEqual([
      'Pin folder',
      'Unpin its conversations',
      'Start a sesh here',
      'Open in File Explorer',
    ])
  })

  it('offers Pin conversation or Unpin conversation on a row, with opening its folder', () => {
    expect(labels({ kind: 'entry', entry: conversation, section: 'folders' })).toEqual([
      'Hide',
      'Pin conversation',
      'Open folder in File Explorer',
    ])
    const pins: Pin[] = [{ folder: '/work/api', missing: false, conversationIds: ['c1'], onlyConversations: true }]
    expect(labels({ kind: 'entry', entry: conversation, section: 'hidden' }, pins)).toEqual([
      'Unhide',
      'Unpin conversation',
      'Open folder in File Explorer',
    ])
  })

  it('offers pinning an open sesh in Active, pinned when a conversation it held is', () => {
    expect(labels({ kind: 'sesh', sesh, section: 'active' })).toEqual([
      'Pin conversation',
      'Open folder in File Explorer',
    ])
    const pins: Pin[] = [{ folder: '/work/api', missing: false, conversationIds: ['c-old'], onlyConversations: true }]
    expect(labels({ kind: 'sesh', sesh, section: 'active' }, pins)[0]).toBe('Unpin conversation')
  })

  it("offers ending an open sesh's declared wait", () => {
    const waiting = { ...sesh, wait: { until: Date.now() + 60_000, startedAt: Date.now() } }
    expect(labels({ kind: 'sesh', sesh: waiting, section: 'active' })[0]).toBe('End the wait')
  })

  it('names the file manager it is given', () => {
    const items = menuItems({ kind: 'group', group, section: 'folders' }, LAYOUT, [], 'the file manager')
    expect(items.at(-1)?.label).toBe('Open in the file manager')
  })
})

describe('keptWhileListHidden', () => {
  it('keeps a menu on the Active panel only, as hiding the list hides the rest', () => {
    expect(keptWhileListHidden({ kind: 'sesh', sesh, section: 'active' })).toBe(true)
    expect(keptWhileListHidden({ kind: 'group', group, section: 'active' })).toBe(true)
    expect(keptWhileListHidden({ kind: 'group', group, section: 'pinned' })).toBe(false)
    expect(keptWhileListHidden({ kind: 'entry', entry: conversation, section: 'folders' })).toBe(false)
  })
})
