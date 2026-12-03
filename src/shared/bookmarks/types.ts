import type { BrowserId } from '../browsers'

/** One of the owner's own bookmarks: a name and a web address, which may hold blanks such as `{ticket}`. */
export interface Bookmark {
  id: string
  name: string
  address: string
  tags: string[]
  /** The folders it belongs to; empty means it applies to every sesh. */
  folders: string[]
  /** Its place among the pinned bookmarks, from 1; missing when it is not pinned. */
  pin?: number
}

/** What the owner fills in to add or change a bookmark. `id` is missing for a new one. */
export interface BookmarkDraft {
  id?: string
  name: string
  address: string
  tags: string[]
  folders: string[]
  pinned: boolean
}

/** A bookmark from a folder's own bookmarks file, which sesh never changes. */
export interface FolderBookmark {
  /** The folder holding the file. */
  folder: string
  name: string
  address: string
  tags: string[]
}

/** A favourite of the browser sesh opens pages in. */
export interface Favourite {
  name: string
  address: string
  /** Where it sits in the favourites, such as "Favourites bar / Monitoring". */
  folderPath: string
}

/** Which bookmark to open. */
export type BookmarkRef =
  | { source: 'own'; id: string }
  | { source: 'folder'; folder: string; name: string }
  | { source: 'favourite'; address: string; name: string }

/** One bookmark as the search box lists it. */
export interface BookmarkItem {
  ref: BookmarkRef
  name: string
  address: string
  tags: string[]
  /** The blanks in its address, in order, with their defaults. */
  blanks: Blank[]
  /** Words searched besides the name and tags: folder names, or a favourite's folders. */
  places: string[]
  /** The values used last time it was opened by the owner, by blank name. */
  lastValues: Record<string, string>
  /** When the owner last opened it, in milliseconds; 0 when never. */
  openedAt: number
}

/** A blank in a smart address. */
export interface Blank {
  name: string
  default?: string
}

/** A heading in the search box with its bookmarks. */
export interface BookmarkSection {
  /** `folder` for one folder's bookmarks, `everywhere` for those with no folder. */
  kind: 'folder' | 'everywhere'
  /** The folder's base name, or "Everywhere". */
  title: string
  /** The folder's full path, for a folder section. */
  folder?: string
  items: BookmarkItem[]
}

/** The browser favourites for the search box, or one line saying why there are none. */
export interface FavouritesSection {
  browser: BrowserId
  browserName: string
  items: BookmarkItem[]
  problem?: string
}

/** Everything the search box shows for one sesh. */
export interface SeshBookmarks {
  sections: BookmarkSection[]
  favourites: FavouritesSection
}

/** A folder's bookmarks file, as the Bookmarks window shows it. */
export interface FolderBookmarksFile {
  folder: string
  file: string
  bookmarks: FolderBookmark[]
  /** Entries left out, with why; also names hidden by one of the owner's own. */
  leftOut: { name?: string; reason: string }[]
  /** Why the whole file could not be read, if it could not. */
  problem?: string
}

/** What the Bookmarks window lists. */
export interface BookmarksOverview {
  own: Bookmark[]
  folderFiles: FolderBookmarksFile[]
}

/** The outcome of saving a bookmark: the saved one, or what is wrong with which field. */
export type SaveBookmarkResult =
  | { outcome: 'saved'; bookmark: Bookmark }
  | { outcome: 'problem'; field: 'name' | 'address' | 'tags' | 'pinned' | 'folders'; message: string }

/** The outcome of opening a bookmark for the owner. */
export type OpenBookmarkResult =
  | { outcome: 'opened' }
  /** Blanks without a value; the search box asks for them. */
  | { outcome: 'missing'; blanks: string[] }
  | { outcome: 'problem'; message: string }

/** Most bookmarks that can be pinned to the + menu. */
export const MAX_PINNED = 6
