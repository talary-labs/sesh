import { MAX_PANES, SPLIT_FULL_TEXT, type JoinPlace, type Split } from '../../../shared/splits'
import type { Rect } from './pane-rects'

/** What is being dragged: a sesh from its Active entry, or a pane by its header. */
export interface SeshDrag {
  seshId: string
  from: 'active' | 'pane'
}

/** A place to drop on the shown sesh or split, and what a drop there does. */
export interface Zone {
  key: string
  rect: Rect
  label: string
  action: { kind: 'join'; targetSeshId: string; place: JoinPlace } | { kind: 'swap'; otherSeshId: string }
}

/** What the shown area offers a drag: places to drop, a reason it cannot be dropped, or nothing. */
export type Zones = { zones: Zone[] } | { refused: string } | null

/** The share of the area's height the bottom zone takes over a split, and over a sesh shown alone. */
const BOTTOM_OVER_SPLIT = 0.2
const BOTTOM_OVER_SESH = 0.3
/** The share of the width each side zone takes over a sesh shown alone. */
const SIDE_OVER_SESH = 0.3

/**
 * The zones for a drag over what the window shows: `shown` are the seshes in view in pane order, `rects` their
 * places, `name` gives a sesh's name for the labels.
 */
export function dropZones(
  shown: readonly string[],
  rects: readonly Rect[],
  drag: SeshDrag,
  name: (seshId: string) => string,
  maximisedPanes?: readonly string[],
): Zones {
  if (maximisedPanes) return maximisedZones(shown, drag, maximisedPanes)
  const inView = shown.includes(drag.seshId)
  if (drag.from === 'pane') {
    if (!inView) return null
    const zones = shown.flatMap((seshId, index): Zone[] => {
      const rect = rects[index]
      if (seshId === drag.seshId || !rect) return []
      return [{ key: `swap-${seshId}`, rect, label: 'Swap places', action: { kind: 'swap', otherSeshId: seshId } }]
    })
    return { zones }
  }
  const [alone] = shown
  if (shown.length === 1 && alone !== undefined) {
    if (inView) return null
    const top = 1 - BOTTOM_OVER_SESH
    const join = (place: JoinPlace): Zone['action'] => ({ kind: 'join', targetSeshId: alone, place })
    return {
      zones: [
        {
          key: 'left',
          rect: { left: 0, top: 0, width: SIDE_OVER_SESH, height: top },
          label: `Put ${name(drag.seshId)} at the left`,
          action: join('before'),
        },
        {
          key: 'right',
          rect: { left: 1 - SIDE_OVER_SESH, top: 0, width: SIDE_OVER_SESH, height: top },
          label: `Put ${name(drag.seshId)} at the right`,
          action: join('after'),
        },
        {
          key: 'bottom',
          rect: { left: 0, top, width: 1, height: BOTTOM_OVER_SESH },
          label: `Put ${name(drag.seshId)} below`,
          action: join('bottom'),
        },
      ],
    }
  }
  if (!inView && shown.length >= MAX_PANES) return { refused: SPLIT_FULL_TEXT }
  const at = shown.indexOf(drag.seshId)
  const last = shown[shown.length - 1]
  const halves = shown.flatMap((seshId, index): Zone[] => {
    const pane = rects[index]
    if (seshId === drag.seshId || !pane) return []
    // Above the bottom zone, so no two zones lie over each other.
    const height = Math.min(pane.height, 1 - (last === drag.seshId ? 0 : BOTTOM_OVER_SPLIT) - pane.top)
    if (height <= 0) return []
    const rect = { ...pane, height }
    const half = rect.width / 2
    const zones: Zone[] = []
    // A half next to the dragged sesh's own pane would leave it where it is.
    if (at === -1 || index !== at + 1) {
      zones.push({
        key: `before-${seshId}`,
        rect: { ...rect, width: half },
        label: `Before ${name(seshId)}`,
        action: { kind: 'join', targetSeshId: seshId, place: 'before' },
      })
    }
    if (at === -1 || index !== at - 1) {
      zones.push({
        key: `after-${seshId}`,
        rect: { ...rect, left: rect.left + half, width: half },
        label: `After ${name(seshId)}`,
        action: { kind: 'join', targetSeshId: seshId, place: 'after' },
      })
    }
    return zones
  })
  const bottom: Zone[] =
    last === undefined || last === drag.seshId
      ? []
      : [
          {
            key: 'bottom',
            rect: { left: 0, top: 1 - BOTTOM_OVER_SPLIT, width: 1, height: BOTTOM_OVER_SPLIT },
            label: 'Across the bottom',
            action: { kind: 'join', targetSeshId: last, place: 'bottom' },
          },
        ]
  return { zones: [...halves, ...bottom] }
}

/** Said in place of the zones while one pane fills the split: the other panes must show to place a sesh among them. */
export const SHOW_ALL_TO_ADD_TEXT = 'Show all panes to add a sesh'
export const SHOW_ALL_TO_MOVE_TEXT = 'Show all panes to move this sesh'

/**
 * What a split with one pane maximised offers a drag: nothing to drop on, and why. `panes` are all its seshes, the
 * hidden ones too.
 */
function maximisedZones(shown: readonly string[], drag: SeshDrag, panes: readonly string[]): Zones {
  if (drag.from === 'pane' || shown.includes(drag.seshId)) return null
  if (panes.includes(drag.seshId)) return { refused: SHOW_ALL_TO_MOVE_TEXT }
  return { refused: panes.length >= MAX_PANES ? SPLIT_FULL_TEXT : SHOW_ALL_TO_ADD_TEXT }
}

/** Where a dragged sesh is in the Active section: over a split's group, over a sesh in no split, or over neither. */
export type ActivePlace = { split: string } | { sesh: string } | null

/**
 * What a drop of a sesh does in the Active section: `join` a split's group, make a `split` with a sesh on its own,
 * `leave` its split, or nothing. `full` is a group with no room.
 */
export type ActiveDrop = 'join' | 'full' | 'split' | 'leave' | 'none'

export function activeDrop(splits: readonly Split[], seshId: string, over: ActivePlace): ActiveDrop {
  const own = splits.find((split) => split.seshIds.includes(seshId))
  if (over === null) return own ? 'leave' : 'none'
  if ('sesh' in over) return over.sesh === seshId ? 'none' : 'split'
  const group = splits.find((split) => split.id === over.split)
  if (!group || group.id === own?.id) return 'none'
  return group.seshIds.length >= MAX_PANES ? 'full' : 'join'
}
