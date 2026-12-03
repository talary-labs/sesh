import { folderKey } from '../folders'
import type { BookmarkRef } from './types'

/** A key that names one bookmark wherever it comes from, such as for the values the owner used last. */
export function refKey(ref: BookmarkRef): string {
  if (ref.source === 'own') return `own:${ref.id}`
  if (ref.source === 'folder') return `folder:${folderKey(ref.folder)}:${ref.name.toLocaleLowerCase()}`
  return `favourite:${ref.address}`
}

export function sameRef(a: BookmarkRef, b: BookmarkRef): boolean {
  return refKey(a) === refKey(b)
}
