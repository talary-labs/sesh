import { isSameOrInside } from '../folders'

/** Whether a bookmark with these folders applies to a sesh in `seshFolder`: no folders means everywhere. */
export function appliesTo(folders: readonly string[], seshFolder: string): boolean {
  return folders.length === 0 || folders.some((folder) => isSameOrInside(seshFolder, folder))
}
