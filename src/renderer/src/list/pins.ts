import { folderKey } from '../../../shared/folders'
import type { Pin } from '../../../shared/pins'
import type { KeyInput } from '../key-input'

/** The type of the data a dragged pin carries (its folder), so drops from elsewhere are ignored. */
export const PIN_DRAG_TYPE = 'application/x-sesh-pin'

/** What a key does on a focused pin. */
export type PinKeyAction = 'move-up' | 'move-down' | 'unpin'

/** The folder keys of the pinned folders, so a folder group can show whether it is pinned. */
export function pinnedKeys(pins: Pin[]): Set<string> {
  return new Set(pins.filter((pin) => !pin.onlyConversations).map((pin) => folderKey(pin.folder)))
}

/** Alt+Up and Alt+Down move a focused pin, Delete unpins it. */
export function pinKeyAction(event: KeyInput): PinKeyAction | undefined {
  const onlyAlt = event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey
  const none = !event.altKey && !event.ctrlKey && !event.shiftKey && !event.metaKey
  if (onlyAlt && event.key === 'ArrowUp') return 'move-up'
  if (onlyAlt && event.key === 'ArrowDown') return 'move-down'
  if (none && event.key === 'Delete') return 'unpin'
  return undefined
}

/**
 * Where a pin dragged from `from` lands when dropped before the pin at `before` (or at the end, when `before` is the
 * number of pins), as a place in the list once the pin has been taken out of it.
 */
export function dropIndex(from: number, before: number): number {
  return before > from ? before - 1 : before
}

/**
 * Where a pin dragged over the pin at `index` would land, as the `before` of {@link dropIndex}: before it over its top
 * half, after it over its bottom half.
 */
export function dropBefore(index: number, pointerY: number, top: number, height: number): number {
  return pointerY < top + height / 2 ? index : index + 1
}

/** Whether dropping the pin at `from` before the pin at `before` moves it, so a drop next to itself shows no line. */
export function dropMoves(from: number, before: number): boolean {
  return before !== from && before !== from + 1
}
