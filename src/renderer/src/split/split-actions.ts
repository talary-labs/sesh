import { SPLIT_FULL_TEXT, otherLayout, sharesFit, type JoinPlace, type Split } from '../../../shared/splits'
import { ask, showSesh } from '../actions'
import { shownSplit, useAppStore } from '../store'
import { wrapIndex } from '../key-input'
import type { SeshDrag, Zone } from './drop-zones'

/** The data type of a sesh dragged from its Active entry, and of a pane dragged by its header. */
export const SESH_DRAG_TYPE = 'application/x-sesh-sesh'
export const PANE_DRAG_TYPE = 'application/x-sesh-pane'

/** Marks a drag as a sesh's, and says so to the app a moment later, once the browser has its picture of the row. */
export function startSeshDrag(dataTransfer: DataTransfer, drag: SeshDrag): void {
  dataTransfer.setData(drag.from === 'pane' ? PANE_DRAG_TYPE : SESH_DRAG_TYPE, drag.seshId)
  dataTransfer.effectAllowed = 'move'
  setTimeout(() => setSeshDrag(drag))
}

export function endSeshDrag(): void {
  // After the timer of a drag that ended at once.
  setTimeout(() => setSeshDrag(null))
}

/** Says here and to every other window that a sesh or pane is dragged, or with null that the drag ended. */
export function setSeshDrag(drag: SeshDrag | null): void {
  const state = useAppStore.getState()
  if (drag === null && state.seshDrag === null) return
  state.setSeshDrag(drag)
  // Other windows show their drop zones too: a sesh can be dropped on a split that floats.
  void window.sesh.splits.setDrag(drag).catch(() => undefined)
}

/** Floats the shown split in a window of its own, or docks this window's split back when it floats. */
export function toggleFloatingSplit(): void {
  const state = useAppStore.getState()
  const split = shownSplit(state)
  if (state.ownSplitId !== null) dockSplit(state.ownSplitId)
  else if (split) floatSplit(split.id)
}

/** Floats a split in a window of its own, the pane with the keyboard keeping it there. */
export function floatSplit(splitId: string): void {
  const { shownSeshId } = useAppStore.getState()
  void ask(() => window.sesh.splits.float(splitId, shownSeshId))
}

export function dockSplit(splitId: string): void {
  void ask(() => window.sesh.splits.dock(splitId))
}

/** Puts a sesh beside another in a split, and shows it there with the keyboard when `show`. */
export async function joinSplit(seshId: string, targetSeshId: string, place: JoinPlace, show = true): Promise<void> {
  const result = await ask(() => window.sesh.splits.join(seshId, targetSeshId, place))
  if (result === 'full') useAppStore.getState().addNotices([`${SPLIT_FULL_TEXT}.`])
  else if (result && show) showSesh(seshId, { focus: true })
}

/** Shows a sesh beside the shown one: after the pane with the keyboard. */
export function showBesideShown(seshId: string): void {
  const { shownSeshId } = useAppStore.getState()
  if (shownSeshId !== null) void joinSplit(seshId, shownSeshId, 'after')
}

/** Adds a sesh to a split as its last pane, without changing what is shown. */
export function addToSplit(seshId: string, split: Split): void {
  const last = split.seshIds[split.seshIds.length - 1]
  if (last !== undefined) void joinSplit(seshId, last, 'after', false)
}

export function leaveSplit(seshId: string): void {
  void ask(() => window.sesh.splits.leave(seshId))
}

/** Does what a zone of the shown area says, for the dragged sesh. */
export function dropOnZone(seshId: string, action: Zone['action']): void {
  if (action.kind === 'join') void joinSplit(seshId, action.targetSeshId, action.place)
  else {
    void ask(() => window.sesh.splits.swap(seshId, action.otherSeshId))
    showSesh(seshId, { focus: true })
  }
}

/** Lets a sesh's pane fill its split, with the keyboard; the other panes stay in the split, hidden. */
export function maximisePane(seshId: string): void {
  void ask(() => window.sesh.splits.setMaximised(seshId, true))
  showSesh(seshId, { focus: true })
}

/** Shows every pane of a sesh's split again, as they were. */
export function showAllPanes(seshId: string): void {
  void ask(() => window.sesh.splits.setMaximised(seshId, false))
}

/** Maximises the pane with the keyboard, or shows every pane again when it is maximised. */
export function toggleMaximised(): void {
  const state = useAppStore.getState()
  const split = shownSplit(state)
  if (!split || state.shownSeshId === null) return
  if (split.maximised === undefined) maximisePane(state.shownSeshId)
  else showAllPanes(state.shownSeshId)
}

/** Switches the shown split between columns and tiled. */
export function toggleSplitLayout(): void {
  const split = shownSplit(useAppStore.getState())
  if (split) void ask(() => window.sesh.splits.setLayout(split.id, otherLayout(split.layout)))
}

/** Sets a split's sizes at once, and has the main process keep them. */
export function setSplitShares(split: Split, rowShares: number[], columnShares: number[][]): void {
  const { splits, setSplits } = useAppStore.getState()
  const now = splits.find((current) => current.id === split.id)
  // Sizes measured for a shape the split no longer has, as when a sesh joined during the drag, would reset it.
  if (!now || !sharesFit(now, rowShares, columnShares)) return
  setSplits(splits.map((current) => (current.id === split.id ? { ...current, rowShares, columnShares } : current)))
  void ask(() => window.sesh.splits.setShares(split.id, rowShares, columnShares))
}

/** Gives the keyboard to the next (1) or previous (-1) pane of the shown split. */
export function showNeighbourPane(step: 1 | -1): void {
  const state = useAppStore.getState()
  const split = shownSplit(state)
  if (!split || state.shownSeshId === null) return
  const next = split.seshIds[wrapIndex(split.seshIds.indexOf(state.shownSeshId), step, split.seshIds.length)]
  if (next) showSesh(next, { focus: false })
}
