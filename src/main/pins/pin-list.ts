import { folderKey } from '../../shared/folders'

/**
 * Changes to the ordered list of pinned folders. Folders are compared by `folderKey`, so the same folder written two
 * ways is one pin. Each returns a new list and leaves the one it was given alone.
 */

/** Adds `folder` at the end, unless it is pinned already. */
export function addPin(folders: readonly string[], folder: string): string[] {
  return indexOfPin(folders, folder) === -1 ? [...folders, folder] : [...folders]
}

export function removePin(folders: readonly string[], folder: string): string[] {
  const key = folderKey(folder)
  return folders.filter((pinned) => folderKey(pinned) !== key)
}

/** Moves a pinned folder to `toIndex`, brought into the list's range. A folder that is not pinned changes nothing. */
export function movePin(folders: readonly string[], folder: string, toIndex: number): string[] {
  const rest = [...folders]
  const from = indexOfPin(rest, folder)
  if (from === -1) return rest
  const moved = rest.splice(from, 1)
  rest.splice(Math.min(Math.max(0, Math.trunc(toIndex)), rest.length), 0, ...moved)
  return rest
}

function indexOfPin(folders: readonly string[], folder: string): number {
  const key = folderKey(folder)
  return folders.findIndex((pinned) => folderKey(pinned) === key)
}
