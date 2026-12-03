import { folderKey } from '../../../shared/folders'
import type { ListEntry } from '../../../shared/sesh-list'
import { updateListLayout } from '../actions'
import { hideIds } from './list-view'
import { useAppStore } from '../store'

/** Hiding and unhiding in the session list. Kept with the list's layout, so they last across restarts. */

/** The collapse key of a folder's group in the Hidden section, apart from its group in the folder groups. */
export function hiddenGroupKey(key: string): string {
  return `hidden:${key}`
}

export function hideEntry(entry: ListEntry): void {
  const id = entry.kind === 'sesh' ? entry.seshId : entry.conversationId
  const hidden = layout().hiddenEntries
  if (!hidden.includes(id)) updateListLayout({ hiddenEntries: [...hidden, id] })
}

/** Puts an entry back in its folder group, whichever of its ids hid it. */
export function unhideEntry(entry: ListEntry): void {
  const ids = new Set(hideIds(entry))
  updateListLayout({ hiddenEntries: layout().hiddenEntries.filter((id) => !ids.has(id)) })
}

/** Hides a folder by its folder key, with every entry in it now and later. */
export function hideFolder(key: string): void {
  const hidden = layout().hiddenFolders
  if (!hidden.includes(key)) updateListLayout({ hiddenFolders: [...hidden, key] })
}

/** Puts a folder back by its folder key, with every entry in it that was hidden on its own. */
export function unhideFolder(key: string): void {
  const { hiddenFolders, hiddenEntries } = layout()
  const inFolder = new Set(
    useAppStore
      .getState()
      .listEntries.filter((entry) => folderKey(entry.folder) === key)
      .flatMap(hideIds),
  )
  updateListLayout({
    hiddenFolders: hiddenFolders.filter((folder) => folder !== key),
    hiddenEntries: hiddenEntries.filter((id) => !inFolder.has(id)),
  })
}

function layout(): { hiddenFolders: string[]; hiddenEntries: string[] } {
  return useAppStore.getState().listLayout ?? { hiddenFolders: [], hiddenEntries: [] }
}
