import { folderName } from './folders'
import type { Sesh } from './sesh'

/**
 * How a sesh is named wherever it is shown: its conversation's title, with its folder's name beside it, or the folder's
 * name alone until the conversation has a title.
 */
export function seshNames(sesh: Pick<Sesh, 'title' | 'folder'>): { name: string; folder?: string } {
  const folder = folderName(sesh.folder)
  return sesh.title ? { name: sesh.title, folder } : { name: folder }
}

/** The names on one line, for window titles and labels: "Ticket 4821 refund · support". */
export function seshLabel(sesh: Pick<Sesh, 'title' | 'folder'>): string {
  const { name, folder } = seshNames(sesh)
  return folder ? `${name} · ${folder}` : name
}
