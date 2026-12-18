import { describe, expect, it } from 'vitest'
import type { Pin } from '../../../shared/pins'
import type { Sesh } from '../../../shared/sesh'
import type { ListEntry, ListLayout } from '../../../shared/sesh-list'
import type { Split } from '../../../shared/splits'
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

describe('menuItems for splits', () => {
  const split = (id: string, ...seshIds: string[]): Split => ({
    id,
    seshIds,
    layout: 'columns',
    rowShares: [1],
    columnShares: [[]],
  })
  const items = (seshId: string, splits: Split[], shownSeshId: string | null) =>
    menuItems({ kind: 'sesh', sesh: { ...sesh, id: seshId }, section: 'active' }, LAYOUT, [], 'File Explorer', {
      splits,
      shownSeshId,
      name: (id) => id.toUpperCase(),
    })
  const item = (seshId: string, splits: Split[], shownSeshId: string | null, label: string) =>
    items(seshId, splits, shownSeshId).find((found) => found.label === label)

  it('offers to show a sesh beside the shown one', () => {
    expect(item('b', [], 'a', 'Show beside the shown sesh')?.disabled).toBe(false)
  })

  it('says why a sesh cannot be shown beside the shown one', () => {
    const beside = 'Show beside the shown sesh'
    expect(item('a', [], 'a', beside)?.disabled).toBe(true)
    expect(item('a', [], 'a', beside)?.tooltip).toContain('shown one')
    const inShown = item('b', [split('one', 'a', 'b')], 'a', beside)
    expect(inShown?.disabled).toBe(true)
    expect(inShown?.tooltip).toContain('already in the shown split')
    const six = [split('six', 'a', 'b', 'c', 'd', 'e', 'f')]
    expect(item('g', six, 'a', beside)).toMatchObject({ disabled: true, tooltip: 'A split holds 6 seshes at most' })
    expect(item('b', [], null, beside)?.disabled).toBe(true)
  })

  it('does not offer a hidden pane of the shown split beside the shown sesh while another pane is maximised', () => {
    const maximised = [{ ...split('one', 'a', 'b', 'c'), maximised: 'a' }]
    const hidden = item('b', maximised, 'a', 'Show beside the shown sesh')
    expect(hidden?.disabled).toBe(true)
    expect(hidden?.tooltip).toContain('already in the shown split')
  })

  it('offers to take a sesh out of its split, and to add it to each other split', () => {
    const splits = [split('one', 'a', 'b'), split('two', 'c', 'd'), split('six', 'e', 'f', 'g', 'h', 'i', 'j')]
    const labels = items('a', splits, 'z').map((found) => found.label)
    expect(labels).toContain('Take out of split')
    expect(labels).toContain('Add to the split with C, D')
    expect(labels).not.toContain('Add to the split with A, B')
    expect(item('a', splits, 'z', 'Add to the split with E, F, G, H, I, J')?.disabled).toBe(true)
    expect(items('x', [], 'z').map((found) => found.label)).not.toContain('Take out of split')
  })

  it('offers nothing about splits without them', () => {
    expect(labels({ kind: 'sesh', sesh, section: 'active' })).not.toContain('Show beside the shown sesh')
  })
})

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
