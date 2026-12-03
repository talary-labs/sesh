import type { Unsubscribe } from '../../shared/ipc'

/**
 * Keeps one value in step with the main process: subscribes to its changes first, then asks for its current value. An
 * answer that arrives after a change is older than that change, and is dropped. Returns how to stop.
 */
export function syncFromMain<T>(
  subscribe: (listener: (value: T) => void) => Unsubscribe,
  fetch: () => Promise<T>,
  set: (value: T) => void,
): Unsubscribe {
  let changed = false
  const unsubscribe = subscribe((value) => {
    changed = true
    set(value)
  })
  void fetch().then((value) => {
    if (!changed) set(value)
  })
  return unsubscribe
}
