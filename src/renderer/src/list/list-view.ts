import { folderKey, folderName } from '../../../shared/folders'
import type { Split } from '../../../shared/splits'
import type { Pin } from '../../../shared/pins'
import type { OpenSesh, Sesh } from '../../../shared/sesh'
import type { ListEntry } from '../../../shared/sesh-list'

/** The entries of one folder, as the list shows them. */
export interface FolderGroup {
  /** The folder's key (see `folderKey`): the same folder written two ways is one group. */
  key: string
  /** The folder as its newest entry writes it. */
  folder: string
  /** The folder's last part, shown as the group's name. */
  name: string
  /** Newest activity first. */
  entries: ListEntry[]
  /** The newest activity of any entry in the group. */
  lastActiveAt: string
  /** Whether the folder is a git worktree. */
  worktree: boolean
}

/** What the user has hidden from the folder groups (see `ListLayout`). */
export interface HiddenSets {
  /** Folder keys. */
  folders: ReadonlySet<string>
  /** Sesh ids and conversation ids. */
  entries: ReadonlySet<string>
}

export interface ListFilter {
  /** Search text; blank shows everything. */
  query: string
}

/** The collapse key of a folder's pin, apart from its group under Conversations. */
export function pinnedGroupKey(key: string): string {
  return `pinned:${key}`
}

/** The collapse key of a folder's group in the Active section, apart from its group under Conversations. */
export function activeGroupKey(key: string): string {
  return `active:${key}`
}

/** The open seshes of one folder, as the Active section shows them when grouped by folder. */
export interface ActiveGroup {
  /** The folder's key (see `folderKey`). */
  key: string
  /** The folder as its first opened sesh writes it. */
  folder: string
  name: string
  worktree: boolean
  /** In the order they were opened. */
  seshes: OpenSesh[]
}

/** The ids that hide an entry: its own, and for a sesh the conversations it holds and held. */
export function hideIds(entry: ListEntry): string[] {
  return entry.kind === 'sesh' ? [entry.seshId, ...entry.conversationIds] : [entry.conversationId]
}

/** Whether an entry was hidden itself, apart from its folder. */
function entryHidden(entry: ListEntry, hidden: HiddenSets): boolean {
  return hideIds(entry).some((id) => hidden.entries.has(id))
}

/** Splits entries into those the folder groups show and those the Hidden section shows. */
export function splitHidden(entries: ListEntry[], hidden: HiddenSets): { shown: ListEntry[]; hidden: ListEntry[] } {
  const shown: ListEntry[] = []
  const hiddenEntries: ListEntry[] = []
  for (const entry of entries) {
    const isHidden = hidden.folders.has(folderKey(entry.folder)) || entryHidden(entry, hidden)
    ;(isHidden ? hiddenEntries : shown).push(entry)
  }
  return { shown, hidden: hiddenEntries }
}

/** Groups entries by folder: newest activity first within a group, and groups by their newest activity. */
export function groupByFolder(entries: ListEntry[]): FolderGroup[] {
  const byFolder = new Map<string, { folder: string; entries: ListEntry[] }>()
  for (const entry of entries) {
    const key = folderKey(entry.folder)
    const group = byFolder.get(key) ?? { folder: entry.folder, entries: [] }
    group.entries.push(entry)
    byFolder.set(key, group)
  }
  return [...byFolder].map(([key, group]) => makeGroup(key, group.folder, group.entries)).sort(newestFirst)
}

/** The conversations an entry is or holds: a sesh's current one first, then those it held. */
export function conversationIdsOf(entry: ListEntry): string[] {
  return entry.kind === 'sesh' ? entry.conversationIds : [entry.conversationId]
}

/** The conversations an open sesh holds and held, its current one first. */
export function seshConversationIds(sesh: Sesh): string[] {
  return [sesh.conversationId, ...sesh.pastConversationIds]
}

/** The pinned conversation an entry is or holds, if any, from the ids of every pinned conversation. */
export function pinnedConversationOf(entry: ListEntry, pinnedIds: ReadonlySet<string>): string | undefined {
  return conversationIdsOf(entry).find((id) => pinnedIds.has(id))
}

/**
 * Whether a sesh or conversation is pinned, by its conversation ids (current first): pinned when any of them is, with
 * that one's id; else the id that pinning it would pin, if it has a conversation yet.
 */
export type ConversationPin = { pinned: true; id: string } | { pinned: false; id: string | undefined }

/** The pin state of the conversations `ids`, current first, from the ids of every pinned conversation. */
export function conversationPin(ids: readonly string[], pinnedIds: ReadonlySet<string>): ConversationPin {
  const pinned = ids.find((id) => pinnedIds.has(id))
  return pinned !== undefined ? { pinned: true, id: pinned } : { pinned: false, id: ids.find(Boolean) }
}

/** The ids of every pinned conversation. */
export function pinnedConversationIds(pins: Pin[]): Set<string> {
  return new Set(pins.flatMap((pin) => pin.conversationIds ?? []))
}

/**
 * One group per pin, in the pins' order, holding every entry in the pinned folder apart from those hidden one by one;
 * a folder in Pinned only for its pinned conversations holds only those, hidden or not, as they were pinned. Hiding the
 * whole folder does not empty its pin. A pinned conversation that is no longer listed has no row.
 */
export function pinGroups(pins: Pin[], entries: ListEntry[], hiddenEntries: ReadonlySet<string>): FolderGroup[] {
  const byFolder = new Map<string, ListEntry[]>()
  for (const entry of entries) {
    const key = folderKey(entry.folder)
    byFolder.set(key, [...(byFolder.get(key) ?? []), entry])
  }
  return pins.map((pin) => {
    const key = folderKey(pin.folder)
    const inFolder = byFolder.get(key) ?? []
    const pinnedIds = new Set(pin.conversationIds)
    const shown = pin.onlyConversations
      ? inFolder.filter((entry) => pinnedConversationOf(entry, pinnedIds) !== undefined)
      : inFolder.filter((entry) => !hideIds(entry).some((id) => hiddenEntries.has(id)))
    return { ...makeGroup(key, pin.folder, shown), folder: pin.folder, name: folderName(pin.folder) }
  })
}

/**
 * The open seshes grouped by folder, keeping their order: each group where its first sesh is, its seshes in order.
 * Whether a folder is a worktree comes from the list entries.
 */
export function activeGroups(seshes: OpenSesh[], entries: ListEntry[]): ActiveGroup[] {
  const worktrees = new Set(entries.filter((entry) => entry.worktree).map((entry) => folderKey(entry.folder)))
  const groups = new Map<string, ActiveGroup>()
  for (const open of seshes) {
    const key = folderKey(open.sesh.folder)
    const group = groups.get(key)
    if (group) group.seshes.push(open)
    else {
      const { folder } = open.sesh
      groups.set(key, { key, folder, name: folderName(folder), worktree: worktrees.has(key), seshes: [open] })
    }
  }
  return [...groups.values()]
}

/**
 * When an open sesh was last active: its newest message, or when it started when it has none, from its list entry, or
 * when the user reopened it, whichever is newer.
 */
function seshActivity(open: OpenSesh, entry: ListEntry | undefined): string {
  const opened = open.sesh.openedAt ?? open.sesh.createdAt
  const written = entry?.lastActiveAt ?? ''
  return written > opened ? written : opened
}

/**
 * The open seshes newest activity first, ties in open order. With `held`, the order holds still instead: the held
 * seshes in that order, and any opened since at the top, or `grouped` at the top of their folder's group.
 */
export function byRecent(
  seshes: OpenSesh[],
  entries: ListEntry[],
  held: readonly string[] | null,
  grouped = false,
  splits: readonly Split[] = [],
): OpenSesh[] {
  const sorted = byRecentAlone(seshes, entries, held, grouped)
  return splits.length === 0 ? sorted : splitsTogether(sorted, splits, grouped)
}

/** The seshes of a split in the Active section, in pane order: those of them that are drawn. */
export interface ActiveSplit {
  split: Split
  seshes: OpenSesh[]
}

/** The splits that have a sesh among `seshes`, in the order their first sesh comes there. */
export function activeSplits(seshes: OpenSesh[], splits: readonly Split[]): ActiveSplit[] {
  const byId = new Map(seshes.map((open) => [open.sesh.id, open]))
  const place = new Map(seshes.map((open, index) => [open.sesh.id, index]))
  const first = (split: Split): number => Math.min(...split.seshIds.map((id) => place.get(id) ?? Infinity))
  return splits
    .map((split) => ({ split, seshes: split.seshIds.flatMap((id) => byId.get(id) ?? []) }))
    .filter((active) => active.seshes.length > 0)
    .sort((a, b) => first(a.split) - first(b.split))
}

/** The seshes that are in no split. */
export function outsideSplits(seshes: OpenSesh[], splits: readonly Split[]): OpenSesh[] {
  const inSplit = new Set(splits.flatMap((split) => split.seshIds))
  return seshes.filter(({ sesh }) => !inSplit.has(sesh.id))
}

/**
 * `sorted` with each split's seshes next to each other in pane order, at the place of the first of them; `grouped`,
 * every split comes before the seshes in no split.
 */
function splitsTogether(sorted: OpenSesh[], splits: readonly Split[], grouped: boolean): OpenSesh[] {
  const active = activeSplits(sorted, splits)
  if (grouped) return [...active.flatMap((split) => split.seshes), ...outsideSplits(sorted, splits)]
  const blockOf = new Map(active.flatMap((block) => block.seshes.map((open) => [open.sesh.id, block] as const)))
  const placed = new Set<ActiveSplit>()
  return sorted.flatMap((open) => {
    const block = blockOf.get(open.sesh.id)
    if (!block) return [open]
    if (placed.has(block)) return []
    placed.add(block)
    return block.seshes
  })
}

function byRecentAlone(
  seshes: OpenSesh[],
  entries: ListEntry[],
  held: readonly string[] | null,
  grouped: boolean,
): OpenSesh[] {
  if (held) {
    const place = new Map(held.map((id, index) => [id, index]))
    const kept = seshes.filter(({ sesh }) => place.has(sesh.id))
    kept.sort((a, b) => (place.get(a.sesh.id) ?? 0) - (place.get(b.sesh.id) ?? 0))
    const opened = byRecentAlone(
      seshes.filter(({ sesh }) => !place.has(sesh.id)),
      entries,
      null,
      false,
    )
    const order = [...kept]
    // Oldest first, so each one lands above those opened after it.
    for (const open of opened.reverse()) {
      const key = folderKey(open.sesh.folder)
      const group = grouped ? order.findIndex(({ sesh }) => folderKey(sesh.folder) === key) : -1
      order.splice(Math.max(group, 0), 0, open)
    }
    return order
  }
  const bySesh = new Map(entries.flatMap((entry) => (entry.kind === 'sesh' ? [[entry.seshId, entry] as const] : [])))
  const activity = new Map(seshes.map((open) => [open.sesh.id, seshActivity(open, bySesh.get(open.sesh.id))]))
  return [...seshes].sort((a, b) => compareDesc(activity.get(a.sesh.id) ?? '', activity.get(b.sesh.id) ?? ''))
}

/** The open seshes' ids as the Active section draws them, one list or group by group. */
export function activeOrder(
  seshes: OpenSesh[],
  entries: ListEntry[],
  grouped: boolean,
  held: readonly string[] | null,
  splits: readonly Split[] = [],
): string[] {
  const sorted = byRecent(seshes, entries, held, grouped, splits)
  const drawn = grouped
    ? [
        ...activeSplits(sorted, splits).flatMap((split) => split.seshes),
        ...activeGroups(outsideSplits(sorted, splits), entries).flatMap((group) => group.seshes),
      ]
    : sorted
  return drawn.map(({ sesh }) => sesh.id)
}

/**
 * Narrows the groups to entries matching the filter, keeping the groups' order and dropping groups left empty. Search
 * matches the folder path or what the entry shows (its title, or its first message), ignoring case.
 */
export function filterGroups(groups: FolderGroup[], filter: ListFilter): FolderGroup[] {
  if (filter.query.trim() === '') return groups
  return groups.flatMap((group) => {
    const narrowed = filterGroupEntries(group, filter)
    return narrowed.entries.length > 0 ? [narrowed] : []
  })
}

/** Narrows one group's entries as `filterGroups` does, keeping the group even when nothing in it matches. */
export function filterGroupEntries(group: FolderGroup, { query }: ListFilter): FolderGroup {
  const text = query.trim().toLowerCase()
  if (text === '' || group.folder.toLowerCase().includes(text)) return group
  const entries = group.entries.filter((entry) =>
    searchableText(entry).some((value) => value.toLowerCase().includes(text)),
  )
  return { ...group, entries }
}

/**
 * The open seshes that match the filter, in their order. A sesh matches on its folder, or on the title and first message
 * of its list entry, or on its own title while the list has no entry for it yet.
 */
export function filterOpenSeshes(seshes: OpenSesh[], entries: ListEntry[], { query }: ListFilter): OpenSesh[] {
  const text = query.trim().toLowerCase()
  if (text === '') return seshes
  const listed = new Map(entries.flatMap((entry) => (entry.kind === 'sesh' ? [[entry.seshId, entry] as const] : [])))
  return seshes.filter(({ sesh }) => {
    const entry = listed.get(sesh.id)
    const values = [sesh.folder, ...(entry ? searchableText(entry) : sesh.title ? [sesh.title] : [])]
    return values.some((value) => value.toLowerCase().includes(text))
  })
}

/** How many entries the groups hold. */
export function entryCount(groups: readonly { entries: readonly unknown[] }[]): number {
  return groups.reduce((sum, group) => sum + group.entries.length, 0)
}

/** What an entry is called in the list: its title, else the start of its first message. */
export function entryLabel(entry: ListEntry): string {
  if (entry.title) return entry.title
  if (entry.firstPrompt) return entry.firstPrompt
  return entry.kind === 'sesh' ? 'New conversation' : 'Untitled conversation'
}

/** A key that stays the same for an entry while the list updates. */
export function entryKey(entry: ListEntry): string {
  return entry.kind === 'sesh' ? `sesh:${entry.seshId}` : `conversation:${entry.conversationId}`
}

/** Whether two entries show the same, so a row need not be drawn again. */
export function sameEntry(a: ListEntry, b: ListEntry): boolean {
  return (
    entryKey(a) === entryKey(b) &&
    a.folder === b.folder &&
    a.title === b.title &&
    a.firstPrompt === b.firstPrompt &&
    a.lastActiveAt === b.lastActiveAt &&
    a.worktree === b.worktree &&
    (a.kind === 'sesh' ? a.state : '') === (b.kind === 'sesh' ? b.state : '') &&
    (a.kind === 'sesh' ? a.conversationIds.join(' ') : '') === (b.kind === 'sesh' ? b.conversationIds.join(' ') : '') &&
    (a.kind === 'sesh' ? a.colour : undefined) === (b.kind === 'sesh' ? b.colour : undefined)
  )
}

/** Whether two groups show the same, so a group need not be drawn again. */
export function sameGroup(a: FolderGroup, b: FolderGroup): boolean {
  return (
    a.key === b.key &&
    a.folder === b.folder &&
    a.worktree === b.worktree &&
    a.entries.length === b.entries.length &&
    a.entries.every((entry, index) => {
      const other = b.entries[index]
      return other !== undefined && sameEntry(entry, other)
    })
  )
}

/** Every entry of the groups as one list, newest activity first, as the groups order their own entries. */
export function flatEntries(groups: readonly FolderGroup[]): ListEntry[] {
  return groups.flatMap((group) => group.entries).sort(newestEntryFirst)
}

function newestEntryFirst(a: ListEntry, b: ListEntry): number {
  return compareDesc(a.lastActiveAt, b.lastActiveAt) || compare(entryKey(a), entryKey(b))
}

function makeGroup(key: string, folder: string, entries: ListEntry[]): FolderGroup {
  const sorted = [...entries].sort(newestEntryFirst)
  // The folder as the newest entry writes it.
  const shownFolder = sorted[0]?.folder ?? folder
  return {
    key,
    folder: shownFolder,
    name: folderName(shownFolder),
    entries: sorted,
    lastActiveAt: sorted[0]?.lastActiveAt ?? '',
    worktree: sorted.some((entry) => entry.worktree === true),
  }
}

function searchableText(entry: ListEntry): string[] {
  return [entry.title, entry.firstPrompt].filter((value): value is string => value !== undefined)
}

function newestFirst(a: FolderGroup, b: FolderGroup): number {
  return compareDesc(a.lastActiveAt, b.lastActiveAt) || compare(a.key, b.key)
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

function compareDesc(a: string, b: string): number {
  return compare(b, a)
}
