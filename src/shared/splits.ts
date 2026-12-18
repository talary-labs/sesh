/** A split holds this many seshes at most. */
export const MAX_PANES = 6

/** Shown to the user when a sesh cannot join a full split. */
export const SPLIT_FULL_TEXT = `A split holds ${MAX_PANES} seshes at most`

/** `columns`: every pane side by side. `tiled`: two rows, the bottom row filling the width. */
export type SplitLayout = 'columns' | 'tiled'

/** Where a sesh joins, relative to the sesh it is dropped on: beside it, or last in a tiled split. */
export type JoinPlace = 'before' | 'after' | 'bottom'

/** What is being dragged to make or change a split: a sesh from its Active entry, or a pane by its header. */
export interface SeshDrag {
  seshId: string
  from: 'active' | 'pane'
}

/** Two to six open seshes shown together. */
export interface Split {
  id: string
  /** Pane order: left to right, the top row first. */
  seshIds: string[]
  layout: SplitLayout
  /** The share of the height of each row, summing to 1. */
  rowShares: number[]
  /** For each row, the share of the width of each of its panes, summing to 1. */
  columnShares: number[][]
  /** Set while one pane fills the split and the others are hidden: the sesh shown when it was maximised or last shown. */
  maximised?: string
}

/** The least share a pane or a row keeps, so a saved size can never hide one. */
const MIN_SHARE = 0.05

export function isSplitLayout(value: unknown): value is SplitLayout {
  return value === 'columns' || value === 'tiled'
}

export function isJoinPlace(value: unknown): value is JoinPlace {
  return value === 'before' || value === 'after' || value === 'bottom'
}

/** How many panes each row holds: one row in columns; tiled, the top row holds half, rounded up. */
export function rowsOf(count: number, layout: SplitLayout): number[] {
  if (layout === 'columns' || count < 2) return [count]
  return [Math.ceil(count / 2), Math.floor(count / 2)]
}

export function otherLayout(layout: SplitLayout): SplitLayout {
  return layout === 'columns' ? 'tiled' : 'columns'
}

/** What a layout looks like for a number of panes, such as "three over two", for buttons and tooltips. */
export function layoutText(count: number, layout: SplitLayout): string {
  const words = ['', 'one', 'two', 'three', 'four', 'five', 'six']
  const [top = 0, bottom = 0] = rowsOf(count, layout)
  return bottom === 0 ? `${words[top]} columns` : `${words[top]} over ${words[bottom]}`
}

export function splitOf(splits: readonly Split[], seshId: string): Split | undefined {
  return splits.find((split) => split.seshIds.includes(seshId))
}

/** The seshes in view when a sesh is shown: its split's, or the sesh alone, also while its split is maximised. */
export function shownWith(splits: readonly Split[], seshId: string): string[] {
  const split = splitOf(splits, seshId)
  return !split || split.maximised !== undefined ? [seshId] : split.seshIds
}

/**
 * The splits with one pane filling its split (`on`), or with every pane of that sesh's split in view again. The
 * layout and the sizes stay as they are.
 */
export function withMaximised(splits: readonly Split[], seshId: string, on: boolean): Split[] {
  return splits.map((split) => {
    if (!split.seshIds.includes(seshId)) return split
    const { maximised: _was, ...rest } = split
    return on ? { ...rest, maximised: seshId } : rest
  })
}

/** The splits after a sesh was shown: a maximised split then shows that sesh maximised. */
export function maximisedFollows(splits: readonly Split[], seshId: string): Split[] {
  const split = splitOf(splits, seshId)
  return split?.maximised === undefined || split.maximised === seshId
    ? [...splits]
    : withMaximised(splits, seshId, true)
}

function equalShares(count: number): number[] {
  return Array.from({ length: count }, () => 1 / count)
}

/** A split of these seshes with every pane and row the same size; `maximised` stays while that sesh is one of them. */
function evenSplit(id: string, seshIds: string[], layout: SplitLayout, maximised?: string): Split {
  const rows = rowsOf(seshIds.length, layout)
  return {
    id,
    seshIds,
    layout,
    rowShares: equalShares(rows.length),
    columnShares: rows.map(equalShares),
    ...(maximised !== undefined && seshIds.includes(maximised) ? { maximised } : {}),
  }
}

/** Shares that are positive numbers of the wanted count, kept above the least share and summing to 1; else equal. */
function cleanShares(shares: unknown, count: number): number[] {
  if (!Array.isArray(shares) || shares.length !== count) return equalShares(count)
  if (!shares.every((share) => typeof share === 'number' && Number.isFinite(share) && share > 0)) {
    return equalShares(count)
  }
  const least = Math.min(MIN_SHARE, 1 / count)
  const total = (shares as number[]).reduce((sum, share) => sum + share, 0)
  const raised = (shares as number[]).map((share) => Math.max(share / total, least))
  const raisedTotal = raised.reduce((sum, share) => sum + share, 0)
  return raised.map((share) => share / raisedTotal)
}

/** Whether sizes are of a split's shape: one share per row, and per row one share per pane. */
export function sharesFit(split: Split, rowShares: readonly number[], columnShares: readonly number[][]): boolean {
  const rows = rowsOf(split.seshIds.length, split.layout)
  if (rowShares.length !== rows.length || columnShares.length !== rows.length) return false
  return rows.every((count, row) => columnShares[row]?.length === count)
}

/** The split with these sizes, made valid for its shape. Sizes of the wrong shape become equal. */
export function withShares(split: Split, rowShares: unknown, columnShares: unknown): Split {
  const rows = rowsOf(split.seshIds.length, split.layout)
  const columns = Array.isArray(columnShares) ? (columnShares as unknown[]) : []
  return {
    ...split,
    rowShares: cleanShares(rowShares, rows.length),
    columnShares: rows.map((count, row) => cleanShares(columns[row], count)),
  }
}

export function withLayout(splits: readonly Split[], splitId: string, layout: SplitLayout): Split[] {
  return splits.map((split) =>
    split.id === splitId ? evenSplit(split.id, split.seshIds, layout, split.maximised) : split,
  )
}

/** The splits without a sesh. Its split keeps its order and layout, and ends when one sesh is left. */
export function leaveSplit(splits: readonly Split[], seshId: string): Split[] {
  return splits.flatMap((split) => {
    if (!split.seshIds.includes(seshId)) return [split]
    const left = split.seshIds.filter((id) => id !== seshId)
    return left.length < 2 ? [] : [evenSplit(split.id, left, split.layout, split.maximised)]
  })
}

/** The splits with only open seshes in them. */
export function withoutClosed(splits: readonly Split[], openIds: ReadonlySet<string>): Split[] {
  let current = [...splits]
  for (const seshId of splits.flatMap((split) => split.seshIds)) {
    if (!openIds.has(seshId)) current = leaveSplit(current, seshId)
  }
  return current
}

/** Whether a sesh can join the split of `targetSeshId`: not when that split is full of other seshes. */
export function canJoin(splits: readonly Split[], seshId: string, targetSeshId: string): boolean {
  const target = splitOf(splits, targetSeshId)
  return !target || target.seshIds.filter((id) => id !== seshId).length < MAX_PANES
}

/**
 * Puts a sesh beside `targetSeshId`, making a split of the two or adding it to the target's split. The sesh leaves
 * the split it was in first. Returns `'full'` when the target's split holds six other seshes, and the splits unchanged
 * when the two are the same sesh.
 */
export function joinSplit(
  splits: readonly Split[],
  seshId: string,
  targetSeshId: string,
  place: JoinPlace,
  newId: () => string,
): Split[] | 'full' {
  if (seshId === targetSeshId) return [...splits]
  if (!canJoin(splits, seshId, targetSeshId)) return 'full'
  const without = leaveSplit(splits, seshId)
  const target = splitOf(without, targetSeshId)
  if (!target) {
    const seshIds = place === 'before' ? [seshId, targetSeshId] : [targetSeshId, seshId]
    return [...without, evenSplit(newId(), seshIds, place === 'bottom' ? 'tiled' : 'columns')]
  }
  const seshIds = [...target.seshIds]
  if (place === 'bottom') seshIds.push(seshId)
  else seshIds.splice(seshIds.indexOf(targetSeshId) + (place === 'after' ? 1 : 0), 0, seshId)
  const joined = evenSplit(target.id, seshIds, place === 'bottom' ? 'tiled' : target.layout)
  return without.map((split) => (split.id === target.id ? joined : split))
}

/** Two seshes of one split change places. The places keep their sizes. */
export function swapPanes(splits: readonly Split[], seshId: string, otherSeshId: string): Split[] {
  return splits.map((split) => {
    const from = split.seshIds.indexOf(seshId)
    const to = split.seshIds.indexOf(otherSeshId)
    if (from === -1 || to === -1 || from === to) return split
    const seshIds = [...split.seshIds]
    seshIds[from] = otherSeshId
    seshIds[to] = seshId
    return { ...split, seshIds }
  })
}

/**
 * A split as read from a saved file, or undefined when it cannot be one. Sizes that do not fit become equal. It keeps
 * the id it was saved with, or gets `id` when it has none.
 */
export function parseSplit(value: unknown, id: string): Split | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const saved = value as Record<string, unknown>
  const seshIds = saved.seshIds
  if (!Array.isArray(seshIds) || seshIds.length < 2 || seshIds.length > MAX_PANES) return undefined
  if (!seshIds.every((seshId) => typeof seshId === 'string') || new Set(seshIds).size !== seshIds.length) {
    return undefined
  }
  if (!isSplitLayout(saved.layout)) return undefined
  const maximised = typeof saved.maximised === 'string' ? saved.maximised : undefined
  const ownId = typeof saved.id === 'string' && saved.id !== '' ? saved.id : id
  const split = evenSplit(ownId, seshIds, saved.layout, maximised)
  return withShares(split, saved.rowShares, saved.columnShares)
}
