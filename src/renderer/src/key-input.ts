/** The parts of a keyboard event that shortcut and clipboard rules look at. */
export type KeyInput = Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'> & {
  /** The Windows virtual key; kept despite its deprecation, as it is all a key sent by a tool may carry. */
  keyCode?: number
}

/** Ctrl held, with or without Shift, and no other modifier. */
export function isCtrl(event: KeyInput): boolean {
  return event.ctrlKey && !event.altKey && !event.metaKey
}

/** The index `step` places from `index` in a list of `count`, wrapping round at either end. */
export function wrapIndex(index: number, step: number, count: number): number {
  return (index + step + count) % count
}
