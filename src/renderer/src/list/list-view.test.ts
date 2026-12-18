import { describe, expect, it } from 'vitest'
import type { OpenSesh } from '../../../shared/sesh'
import type { ListEntry } from '../../../shared/sesh-list'
import type { Split } from '../../../shared/splits'
import {
  activeGroups,
  activeOrder,
  activeSplits,
  outsideSplits,
  byRecent,
  conversationPin,
  entryCount,
  entryLabel,
  filterGroupEntries,
  filterGroups,
  filterOpenSeshes,
  flatEntries,
  groupByFolder,
  pinGroups,
  pinnedConversationIds,
  pinnedConversationOf,
  sameEntry,
  sameGroup,
  splitHidden,
} from './list-view'

function sesh(id: string, folder: string, lastActiveAt: string, fields: Partial<ListEntry> = {}): ListEntry {
  return {
    kind: 'sesh',
    seshId: id,
    conversationIds: [`c-${id}`],
    folder,
    lastActiveAt,
    state: 'closed',
    ...fields,
  } as ListEntry
}

function conversation(id: string, folder: string, lastActiveAt: string, fields: Partial<ListEntry> = {}): ListEntry {
  return { kind: 'conversation', conversationId: id, folder, lastActiveAt, ...fields } as ListEntry
}

const ids = (entries: ListEntry[]): string[] =>
  entries.map((entry) => (entry.kind === 'sesh' ? entry.seshId : entry.conversationId))

const entries: ListEntry[] = [
  sesh('refund', '/work/support', '2026-11-08T10:00:00Z', { title: 'Ticket 4821 refund', state: 'running' }),
  sesh('login', '/work/support', '2026-11-08T11:00:00Z', { title: 'Login loop' }),
  conversation('notes', '/work/vault', '2026-11-08T12:00:00Z', { firstPrompt: 'add notes on refunds' }),
  sesh('api-top', '/work/api', '2026-11-01T09:00:00Z', { state: 'ended' }),
  sesh('api-sub', '/work/api/services', '2026-11-02T09:00:00Z', { state: 'running' }),
  conversation('billing', '/work/billing-service', '2026-10-01T09:00:00Z', { title: 'Invoices' }),
]

describe('groupByFolder', () => {
  it('groups by exact folder, newest group and newest entry first', () => {
    const groups = groupByFolder(entries)
    expect(groups.map((group) => group.folder)).toEqual([
      '/work/vault',
      '/work/support',
      '/work/api/services',
      '/work/api',
      '/work/billing-service',
    ])
    expect(groups[1]).toMatchObject({ name: 'support', lastActiveAt: '2026-11-08T11:00:00Z' })
    expect(ids(groups[1]?.entries ?? [])).toEqual(['login', 'refund'])
  })

  it('moves a group up when one of its entries gets newer activity', () => {
    const updated = entries.map((entry) =>
      entry.kind === 'sesh' && entry.seshId === 'refund' ? { ...entry, lastActiveAt: '2026-11-08T13:00:00Z' } : entry,
    )
    const [first] = groupByFolder(updated)
    expect(first?.folder).toBe('/work/support')
    expect(ids(first?.entries ?? [])).toEqual(['refund', 'login'])
  })
})

describe('groupByFolder with folders written differently', () => {
  it('puts the same folder written two ways in one group', () => {
    const groups = groupByFolder([
      sesh('a', '/work/support/', '2026-11-08T10:00:00Z'),
      sesh('b', '/work/support', '2026-11-08T11:00:00Z'),
      sesh('c', 'C:\\Work\\Notes', '2026-11-08T09:00:00Z'),
      sesh('d', 'c:/work/notes/', '2026-11-08T08:00:00Z'),
    ])
    expect(groups.map((group) => [group.folder, group.entries.length])).toEqual([
      ['/work/support', 2],
      ['C:\\Work\\Notes', 2],
    ])
  })
})

describe('sameGroup', () => {
  it('tells whether a group shows anything different', () => {
    const [group] = groupByFolder(entries.slice(0, 2))
    const [again] = groupByFolder(entries.slice(0, 2).map((entry) => ({ ...entry })))
    const [changed] = groupByFolder(
      entries.slice(0, 2).map((entry, index) => (index === 1 ? { ...entry, title: 'Renamed' } : entry)),
    )
    if (!group || !again || !changed) throw new Error('no group')
    expect(sameGroup(group, again)).toBe(true)
    expect(sameGroup(group, changed)).toBe(false)
  })
})

describe('sameEntry', () => {
  it('tells apart entries whose conversations or worktree differ, which the row menu acts on', () => {
    const entry = sesh('a', '/work/repo', '2026-11-08T10:00:00Z')
    expect(sameEntry(entry, { ...entry })).toBe(true)
    expect(sameEntry(entry, { ...entry, conversationIds: ['c-a', 'c-new'] } as ListEntry)).toBe(false)
    expect(sameEntry(entry, { ...entry, worktree: true })).toBe(false)
  })
})

describe('filterGroups', () => {
  const groups = groupByFolder(entries)

  it('shows everything with no filter', () => {
    expect(filterGroups(groups, { query: '  ' })).toBe(groups)
  })

  it('searches titles and first messages, ignoring case', () => {
    const filtered = filterGroups(groups, { query: 'REFUND' })
    expect(filtered.map((group) => group.folder)).toEqual(['/work/vault', '/work/support'])
    expect(ids(filtered[1]?.entries ?? [])).toEqual(['refund'])
  })

  it('shows every entry of a folder whose path matches', () => {
    const filtered = filterGroups(groups, { query: 'billing' })
    expect(filtered.map((group) => group.folder)).toEqual(['/work/billing-service'])
    expect(filterGroups(groups, { query: '/work/api' }).map((group) => group.folder)).toEqual([
      '/work/api/services',
      '/work/api',
    ])
  })

  it('finds nothing for text that matches nothing', () => {
    expect(filterGroups(groups, { query: 'zebra' })).toEqual([])
  })
})

describe('filterGroupEntries', () => {
  it('keeps the group when nothing in it matches', () => {
    const [support] = groupByFolder(entries.slice(0, 2))
    if (!support) throw new Error('no group')
    expect(filterGroupEntries(support, { query: 'zebra' })).toMatchObject({ folder: '/work/support', entries: [] })
    expect(ids(filterGroupEntries(support, { query: 'login' }).entries)).toEqual(['login'])
  })
})

describe('pinGroups', () => {
  const pins = [
    { folder: '/work/api/', missing: false },
    { folder: '/work/empty', missing: true },
    { folder: '/work/support', missing: false },
  ]

  it('gives one group per pin in pin order, open seshes included, and an empty group for an empty folder', () => {
    const groups = pinGroups(pins, entries, new Set())
    expect(groups.map((group) => [group.folder, group.name, ids(group.entries)])).toEqual([
      ['/work/api/', 'api', ['api-top']],
      ['/work/empty', 'empty', []],
      ['/work/support', 'support', ['login', 'refund']],
    ])
  })

  it('leaves out entries hidden one by one, by any of their ids', () => {
    const groups = pinGroups(pins, entries, new Set(['c-login']))
    expect(ids(groups[2]?.entries ?? [])).toEqual(['refund'])
  })

  it('shows only the pinned conversations of a folder in Pinned for them, and everything of a pinned folder', () => {
    const groups = pinGroups(
      [
        { folder: '/work/support', missing: false, conversationIds: ['c-login'] },
        { folder: '/work/vault', missing: false, conversationIds: ['notes'], onlyConversations: true },
        { folder: '/work/api', missing: false, conversationIds: ['c-gone'], onlyConversations: true },
      ],
      entries,
      new Set(),
    )
    expect(groups.map((group) => ids(group.entries))).toEqual([['login', 'refund'], ['notes'], []])
  })

  it('keeps a hidden conversation in a folder in Pinned for it, as it was pinned', () => {
    const groups = pinGroups(
      [
        { folder: '/work/vault', missing: false, conversationIds: ['notes'], onlyConversations: true },
        { folder: '/work/support', missing: false, conversationIds: ['c-login'] },
      ],
      entries,
      new Set(['notes', 'c-login']),
    )
    expect(groups.map((group) => ids(group.entries))).toEqual([['notes'], ['refund']])
  })
})

describe('pinned conversations', () => {
  it('finds the pinned conversation an entry is or a sesh held', () => {
    const pinned = pinnedConversationIds([
      { folder: '/work/support', missing: false, conversationIds: ['c-old'] },
      { folder: '/work/vault', missing: false, conversationIds: ['notes'], onlyConversations: true },
      { folder: '/work/api', missing: false },
    ])
    const cleared = sesh('refund', '/work/support', '2026-11-08T10:00:00Z', { conversationIds: ['c-new', 'c-old'] })
    expect(pinnedConversationOf(cleared, pinned)).toBe('c-old')
    expect(pinnedConversationOf(conversation('notes', '/work/vault', ''), pinned)).toBe('notes')
    expect(pinnedConversationOf(conversation('other', '/work/vault', ''), pinned)).toBeUndefined()
  })

  it('says whether conversations are pinned, and which one pinning would pin', () => {
    const pinned = new Set(['c-old'])
    expect(conversationPin(['c-new', 'c-old'], pinned)).toEqual({ pinned: true, id: 'c-old' })
    expect(conversationPin(['c-new', 'c-older'], pinned)).toEqual({ pinned: false, id: 'c-new' })
    expect(conversationPin([''], pinned)).toEqual({ pinned: false, id: undefined })
  })
})

describe('activeGroups', () => {
  const open = (id: string, folder: string): OpenSesh =>
    ({ sesh: { id, folder }, status: { state: 'running' }, activity: 'idle' }) as OpenSesh

  it('groups open seshes by folder in the order they were opened, with the worktree mark from the entries', () => {
    const groups = activeGroups(
      [open('a', '/work/support'), open('b', '/work/tree'), open('c', '/work/support/')],
      [sesh('b', '/work/tree', '2026-11-08T10:00:00Z', { worktree: true })],
    )
    expect(groups.map((group) => [group.folder, group.worktree, group.seshes.map(({ sesh }) => sesh.id)])).toEqual([
      ['/work/support', false, ['a', 'c']],
      ['/work/tree', true, ['b']],
    ])
  })
})

describe('filterOpenSeshes', () => {
  const open = (id: string, folder: string, title?: string): OpenSesh =>
    ({ sesh: { id, folder, ...(title ? { title } : {}) }, status: { state: 'running' } }) as OpenSesh
  const seshes = [
    open('refund', '/work/support'),
    open('notes', '/work/vault'),
    open('fresh', '/work/api', 'Fresh one'),
  ]
  const listed = [
    sesh('refund', '/work/support', '', { title: 'Ticket 4821 refund' }),
    sesh('notes', '/work/vault', '', { firstPrompt: 'Write up the meeting' }),
  ]
  const found = (query: string): string[] => filterOpenSeshes(seshes, listed, { query }).map(({ sesh }) => sesh.id)

  it('keeps every open sesh without a search, and matches title, first message and folder ignoring case', () => {
    expect(found('  ')).toEqual(['refund', 'notes', 'fresh'])
    expect(found('REFUND')).toEqual(['refund'])
    expect(found('meeting')).toEqual(['notes'])
    expect(found('vault')).toEqual(['notes'])
  })

  it('uses the sesh’s own title while the list has no entry for it yet', () => {
    expect(found('fresh one')).toEqual(['fresh'])
    expect(found('nothing like it')).toEqual([])
  })
})

describe('flatEntries', () => {
  it('lists every entry of the groups as one list, newest first, whatever its folder', () => {
    expect(ids(flatEntries(groupByFolder(entries)))).toEqual(
      [...entries].sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt)).map((entry) => ids([entry])[0]),
    )
    expect(flatEntries([])).toEqual([])
  })
})

describe('entryCount', () => {
  it('adds up the entries of every group', () => {
    expect(entryCount(groupByFolder(entries))).toBe(entries.length)
    expect(entryCount([])).toBe(0)
  })
})

describe('byRecent and activeOrder', () => {
  const open = (id: string, folder: string, createdAt: string, openedAt?: string): OpenSesh =>
    ({ sesh: { id, folder, createdAt, ...(openedAt ? { openedAt } : {}) } }) as OpenSesh
  const ids = (seshes: OpenSesh[]): string[] => seshes.map(({ sesh }) => sesh.id)
  // Opened a, b, c in that order; b's agent wrote last; c has written nothing.
  const seshes = [
    open('a', '/work/support', '2026-11-08T09:00:00Z'),
    open('b', '/work/vault', '2026-11-08T09:01:00Z'),
    open('c', '/work/support', '2026-11-08T09:02:00Z'),
  ]
  const written = [
    sesh('a', '/work/support', '2026-11-08T09:30:00Z'),
    sesh('b', '/work/vault', '2026-11-08T10:00:00Z'),
    sesh('c', '/work/support', '2026-11-08T09:02:00Z'),
  ]

  it('lists the newest activity first, a message or a start', () => {
    expect(ids(byRecent(seshes, written, null))).toEqual(['b', 'a', 'c'])
    // With nothing written, the last started is first.
    expect(ids(byRecent(seshes, [], null))).toEqual(['c', 'b', 'a'])
  })

  it('counts reopening as activity, and keeps open order for ties', () => {
    const reopened = [...seshes.slice(0, 2), open('c', '/work/support', '2026-11-01T00:00:00Z', '2026-11-08T11:00:00Z')]
    expect(ids(byRecent(reopened, written, null))).toEqual(['c', 'b', 'a'])
    const tied = seshes.map(({ sesh: { id, folder } }) => open(id, folder, '2026-11-08T09:00:00Z'))
    expect(ids(byRecent(tied, [], null))).toEqual(['a', 'b', 'c'])
  })

  it('orders folder groups by their most recent sesh, newest first inside', () => {
    const groups = activeGroups(byRecent(seshes, written, null), written)
    expect(groups.map((group) => [group.folder, ids(group.seshes)])).toEqual([
      ['/work/vault', ['b']],
      ['/work/support', ['a', 'c']],
    ])
    expect(activeOrder(seshes, written, true, null)).toEqual(['b', 'a', 'c'])
    expect(activeOrder(seshes, [], true, null)).toEqual(['c', 'a', 'b'])
  })

  it('puts a sesh opened while held at the top of its folder group when grouped, else at the top', () => {
    const held = ['b', 'a', 'c']
    const more = [
      ...seshes,
      open('d', '/work/support', '2026-11-08T12:00:00Z'),
      open('e', '/new', '2026-11-08T12:01:00Z'),
    ]
    expect(activeOrder(more, written, true, held)).toEqual(['e', 'b', 'd', 'a', 'c'])
    expect(activeOrder(more, written, false, held)).toEqual(['e', 'd', 'b', 'a', 'c'])
  })

  const split = (id: string, ...seshIds: string[]): Split => ({
    id,
    seshIds,
    layout: 'columns',
    rowShares: [1],
    columnShares: [seshIds.map(() => 1 / seshIds.length)],
  })

  it('keeps the seshes of a split together, in pane order, at the place of its most recent sesh', () => {
    // By activity: b, a, c. A split of c then b sits where b is.
    const splits = [split('one', 'c', 'b')]
    expect(ids(byRecent(seshes, written, null, false, splits))).toEqual(['c', 'b', 'a'])
    expect(activeOrder(seshes, written, false, null, splits)).toEqual(['c', 'b', 'a'])
    // A split whose newest sesh is a comes after b.
    expect(activeOrder(seshes, written, false, null, [split('two', 'c', 'a')])).toEqual(['b', 'c', 'a'])
  })

  it('puts the splits first when grouped by folder, and leaves their seshes out of the folder groups', () => {
    const splits = [split('one', 'c', 'b')]
    const sorted = byRecent(seshes, written, null, true, splits)
    expect(ids(sorted)).toEqual(['c', 'b', 'a'])
    expect(activeSplits(sorted, splits).map((block) => ids(block.seshes))).toEqual([['c', 'b']])
    const groups = activeGroups(outsideSplits(sorted, splits), written)
    expect(groups.map((group) => [group.folder, ids(group.seshes)])).toEqual([['/work/support', ['a']]])
    expect(activeOrder(seshes, written, true, null, splits)).toEqual(['c', 'b', 'a'])
  })

  it('narrows a split to the seshes drawn, and leaves out a split with none', () => {
    const splits = [split('one', 'c', 'b'), split('two', 'x', 'y')]
    const matching = seshes.filter(({ sesh: { id } }) => id !== 'b')
    const blocks = activeSplits(byRecent(matching, written, null, false, splits), splits)
    expect(blocks.map((block) => [block.split.id, ids(block.seshes)])).toEqual([['one', ['c']]])
  })

  it('keeps a split together in a held order too', () => {
    const splits = [split('one', 'a', 'c')]
    expect(activeOrder(seshes, written, false, ['b', 'a', 'c'], splits)).toEqual(['b', 'a', 'c'])
    expect(activeOrder(seshes, written, false, ['a', 'b', 'c'], splits)).toEqual(['a', 'c', 'b'])
  })

  it('holds a held order, with seshes opened since at the top and closed ones left out', () => {
    const later = [...seshes.slice(1), open('d', '/work/new', '2026-11-08T12:00:00Z')]
    expect(ids(byRecent(later, written, ['a', 'c', 'b']))).toEqual(['d', 'c', 'b'])
    expect(activeOrder(later, written, false, ['a', 'c', 'b'])).toEqual(['d', 'c', 'b'])
  })
})

describe('entryLabel', () => {
  it('shows the title, else the first message, else a plain name', () => {
    expect(entryLabel(sesh('a', '/w', '', { title: 'T', firstPrompt: 'p' }))).toBe('T')
    expect(entryLabel(conversation('b', '/w', '', { firstPrompt: 'why does the nightly export fail' }))).toBe(
      'why does the nightly export fail',
    )
    expect(entryLabel(sesh('c', '/w', ''))).toBe('New conversation')
    expect(entryLabel(conversation('d', '/w', '', { firstPrompt: '' }))).toBe('Untitled conversation')
  })
})

describe('splitHidden', () => {
  const list = [
    sesh('kept', '/work/support', '2026-11-08T10:00:00Z'),
    sesh('hidden', '/work/support', '2026-11-08T11:00:00Z'),
    sesh('resumed', '/work/notes', '2026-11-08T12:00:00Z', { conversationIds: ['c-new', 'c-hidden-outside'] }),
    conversation('old', '/Work/Archive-Repo', '2026-11-01T10:00:00Z'),
  ]

  it('hides entries by their id, a conversation a sesh holds, or their folder', () => {
    const { shown, hidden } = splitHidden(list, {
      folders: new Set(['/work/archive-repo', '/Work/Archive-Repo']),
      entries: new Set(['hidden', 'c-hidden-outside']),
    })
    expect(ids(shown)).toEqual(['kept'])
    expect(ids(hidden)).toEqual(['hidden', 'resumed', 'old'])
  })

  it('shows everything when nothing is hidden', () => {
    expect(splitHidden(list, { folders: new Set(), entries: new Set() }).hidden).toEqual([])
  })
})

describe('groupByFolder worktrees', () => {
  it('marks a group whose folder is a worktree', () => {
    const groups = groupByFolder([
      sesh('a', '/work/repo-feature', '2026-11-08T10:00:00Z', { worktree: true }),
      sesh('b', '/work/repo', '2026-11-08T09:00:00Z'),
    ])
    expect(groups.map((group) => [group.name, group.worktree])).toEqual([
      ['repo-feature', true],
      ['repo', false],
    ])
  })
})
