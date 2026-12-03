import { parseTemplate } from '../../../shared/bookmarks/template'
import type { Bookmark, BookmarkDraft } from '../../../shared/bookmarks/types'
import { useAppStore } from '../store'

/** A bookmark not filled in yet, with the address and name it starts from. */
export function emptyDraft(address = '', name = ''): BookmarkDraft {
  return { name, address, tags: [], folders: [], pinned: false }
}

/** A saved bookmark as the form edits it. */
export function draftOf(bookmark: Bookmark): BookmarkDraft {
  const { id, name, address, tags, folders, pin } = bookmark
  return { id, name, address, tags, folders, pinned: pin !== undefined }
}

/** Opens a pinned bookmark in a sesh: a plain one at once, a smart address by asking for its blanks. */
export async function openPinnedBookmark(seshId: string, bookmark: Bookmark): Promise<void> {
  const { openDialog, addNotices } = useAppStore.getState()
  const parsed = parseTemplate(bookmark.address)
  const ref = { source: 'own' as const, id: bookmark.id }
  if ('template' in parsed && parsed.template.blanks.length > 0) {
    openDialog({ kind: 'bookmark-search', seshId, start: ref })
    return
  }
  const result = await window.sesh.bookmarks.open(seshId, ref, {})
  if (result.outcome === 'problem') addNotices([result.message])
}

/** Opens the form to save a page of a sesh as a bookmark. */
export function saveAsBookmark(address: string, title: string | undefined, seshFolder: string | undefined): void {
  useAppStore.getState().openDialog({
    kind: 'bookmark-form',
    draft: emptyDraft(address, title ?? ''),
    ...(seshFolder ? { seshFolder } : {}),
  })
}
