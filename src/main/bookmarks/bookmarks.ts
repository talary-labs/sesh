import { BROWSERS, type BrowserId } from '../../shared/browsers'
import { appliesTo } from '../../shared/bookmarks/applies'
import { refKey, sameRef } from '../../shared/bookmarks/ref'
import { isSecretValue } from '../../shared/bookmarks/secrets'
import {
  dotValues,
  escapeBraces,
  fillTemplate,
  missingBlanks,
  parseTemplate,
  templateHost,
  templateMatches,
  withDefaults,
} from '../../shared/bookmarks/template'
import type {
  Bookmark,
  BookmarkItem,
  BookmarkRef,
  BookmarkSection,
  BookmarksOverview,
  Favourite,
  FavouritesSection,
  FolderBookmark,
  FolderBookmarksFile,
  OpenBookmarkResult,
  SeshBookmarks,
} from '../../shared/bookmarks/types'
import { sameName } from '../../shared/bookmarks/validate'
import { folderKey, folderName, isSameOrInside } from '../../shared/folders'
import type { OpenWebResult } from '../../shared/web'
import { webAddress } from '../../shared/web-address'
import type { BookmarkStore } from './bookmark-store'
import type { Favourites } from './favourites'
import type { FolderBookmarks } from './folder-bookmarks'
import type { RecentStore, RecentUse } from './recent-store'

export interface BookmarksOptions {
  store: Pick<BookmarkStore, 'list'>
  recent: Pick<RecentStore, 'get' | 'record'>
  folderFiles: Pick<FolderBookmarks, 'filesFor'>
  favourites: Pick<Favourites, 'read'>
  /** The folder of an open sesh. */
  folderOf(seshId: string): string | undefined
  /** The folders of the open seshes. */
  openFolders(): string[]
  /** The browser the sesh's pages open in. */
  browser(): BrowserId
  web: { open(seshId: string, address: string): Promise<OpenWebResult> }
}

/** A bookmark that applies to a sesh, as the agent's list shows it. */
export interface ApplicableBookmark {
  item: BookmarkItem
  /** The section title it is listed under. */
  section: string
  /** The folder of that section, if it is one. */
  folder?: string
}

/** The one place the owner's UI and the agent find, list and open bookmarks for a sesh. */
export class Bookmarks {
  constructor(private readonly options: BookmarksOptions) {}

  /** What the search box shows for an open sesh. */
  forSesh(seshId: string): SeshBookmarks {
    const folder = this.options.folderOf(seshId)
    return {
      sections: folder === undefined ? [] : this.sectionsFor(folder),
      favourites: this.favouritesSection(),
    }
  }

  /** What can be opened with no sesh shown: the owner's bookmarks that apply everywhere, and the favourites. */
  withoutSesh(): SeshBookmarks {
    const everywhere = this.options.store
      .list()
      .filter((bookmark) => bookmark.folders.length === 0)
      .map((bookmark) => this.ownItem(bookmark))
    return {
      sections: everywhere.length > 0 ? [{ kind: 'everywhere', title: 'Everywhere', items: everywhere }] : [],
      favourites: this.favouritesSection(),
    }
  }

  /** The bookmarks that apply to a sesh in `seshFolder`, in the order the search box lists them. */
  applicable(seshFolder: string): ApplicableBookmark[] {
    return this.sectionsFor(seshFolder).flatMap((section) =>
      section.items.map((item) => ({
        item,
        section: section.title,
        ...(section.folder ? { folder: section.folder } : {}),
      })),
    )
  }

  /** The browser's favourites, with the profile they are read from. */
  favourites(): {
    browser: BrowserId
    browserName: string
    profile: string
    items: Favourite[]
    problem?: string
  } {
    const browser = this.options.browser()
    const read = this.options.favourites.read(browser)
    return {
      browser,
      browserName: BROWSERS[browser].name,
      profile: read.profile,
      items: read.items,
      ...(read.problem ? { problem: read.problem } : {}),
    }
  }

  /** Whether a bookmark that applies to an open sesh opens this address, with any values in its blanks. */
  covers(seshId: string, address: string): boolean {
    const folder = this.options.folderOf(seshId)
    return folder !== undefined && this.applicable(folder).some(({ item }) => templateMatches(item.address, address))
  }

  /** The owner's bookmarks and the folder files of the open seshes, for the Bookmarks window. */
  overview(): BookmarksOverview {
    const own = this.options.store.list()
    const files = new Map<string, FolderBookmarksFile>()
    for (const folder of this.options.openFolders()) {
      for (const file of this.options.folderFiles.filesFor(folder)) files.set(folderKey(file.file), file)
    }
    const folderFiles = [...files.values()].map((file) => {
      const hidden = file.bookmarks.filter((b) => own.some((o) => sameName(o.name, b.name)))
      if (hidden.length === 0) return file
      return {
        ...file,
        bookmarks: file.bookmarks.filter((b) => !hidden.includes(b)),
        leftOut: [
          ...file.leftOut,
          ...hidden.map(({ name }) => ({ name, reason: 'Hidden by your own bookmark of the same name.' })),
        ],
      }
    })
    return { own, folderFiles }
  }

  /**
   * Opens a bookmark for the owner in an open sesh, with blank values they gave, then the defaults. Blanks still empty
   * are answered as missing, so the search box can ask for them.
   */
  async open(seshId: string, ref: BookmarkRef, values: Record<string, string>): Promise<OpenBookmarkResult> {
    const folder = this.options.folderOf(seshId)
    if (folder === undefined) return { outcome: 'problem', message: 'This sesh is no longer open.' }
    const item =
      ref.source === 'favourite'
        ? favouriteItem({ name: ref.name, address: ref.address, folderPath: '' }, undefined)
        : this.applicable(folder).find(({ item }) => sameRef(item.ref, ref))?.item
    if (!item) return { outcome: 'problem', message: 'This bookmark does not apply to this sesh, or is gone.' }
    const filled = fillBookmark(item, values)
    if ('missing' in filled) return { outcome: 'missing', blanks: filled.missing }
    if ('problem' in filled) return { outcome: 'problem', message: filled.problem }
    const result = await this.options.web.open(seshId, filled.address)
    if (result.outcome === 'problem') return { outcome: 'problem', message: result.problem.message }
    const kept = Object.entries(filled.values).filter(([name, value]) => !isSecretValue(name, value))
    this.options.recent.record(refKey(ref), Object.fromEntries(kept))
    return { outcome: 'opened' }
  }

  private sectionsFor(seshFolder: string): BookmarkSection[] {
    const own = this.options.store.list()
    const groups = new Map<string, BookmarkSection>()
    const groupFor = (folder: string): BookmarkSection => {
      const key = folderKey(folder)
      let group = groups.get(key)
      if (!group) {
        group = { kind: 'folder', title: folderName(folder), folder, items: [] }
        groups.set(key, group)
      }
      return group
    }
    const everywhere: BookmarkSection = { kind: 'everywhere', title: 'Everywhere', items: [] }
    for (const bookmark of own) {
      if (bookmark.folders.length === 0) {
        everywhere.items.push(this.ownItem(bookmark))
      } else if (appliesTo(bookmark.folders, seshFolder)) {
        groupFor(nearest(bookmark.folders, seshFolder)).items.push(this.ownItem(bookmark))
      }
    }
    const taken = own.map(({ name }) => name)
    for (const file of this.options.folderFiles.filesFor(seshFolder)) {
      for (const bookmark of file.bookmarks) {
        if (taken.some((name) => sameName(name, bookmark.name))) continue
        taken.push(bookmark.name)
        groupFor(file.folder).items.push(this.folderItem(bookmark))
      }
    }
    const folders = [...groups.values()]
      .filter((group) => group.items.length > 0)
      .sort((a, b) => folderKey(b.folder ?? '').length - folderKey(a.folder ?? '').length)
    return [...folders, ...(everywhere.items.length > 0 ? [everywhere] : [])]
  }

  private favouritesSection(): FavouritesSection {
    const { browser, browserName, items, problem } = this.favourites()
    return {
      browser,
      browserName,
      items: items.map((favourite) => favouriteItem(favourite, this.options.recent.get(favouriteKey(favourite)))),
      ...(problem ? { problem } : {}),
    }
  }

  private ownItem(bookmark: Bookmark): BookmarkItem {
    const ref: BookmarkRef = { source: 'own', id: bookmark.id }
    return item(
      ref,
      bookmark.name,
      bookmark.address,
      bookmark.tags,
      bookmark.folders.map(folderName),
      this.recentOf(ref),
    )
  }

  private folderItem(bookmark: FolderBookmark): BookmarkItem {
    const ref: BookmarkRef = { source: 'folder', folder: bookmark.folder, name: bookmark.name }
    return item(ref, bookmark.name, bookmark.address, bookmark.tags, [folderName(bookmark.folder)], this.recentOf(ref))
  }

  private recentOf(ref: BookmarkRef): RecentUse | undefined {
    return this.options.recent.get(refKey(ref))
  }
}

/** A bookmark's address filled with values then defaults, or the blanks still empty, or why it cannot be. */
export function fillBookmark(
  item: Pick<BookmarkItem, 'address'>,
  values: Record<string, string>,
): { address: string; values: Record<string, string> } | { missing: string[] } | { problem: string } {
  const parsed = parseTemplate(item.address)
  if ('problem' in parsed) return { problem: parsed.problem }
  const filled = withDefaults(parsed.template, values)
  const missing = missingBlanks(parsed.template, filled)
  if (missing.length > 0) return { missing }
  const dots = dotValues(parsed.template, filled)
  if (dots.length > 0) return { problem: `A blank cannot be "." or "..": ${dots.join(', ')}.` }
  const address = fillTemplate(parsed.template, filled)
  const checked = webAddress(address)
  if (!checked || new URL(checked).host !== templateHost(parsed.template)) {
    return { problem: "The filled address is not a web address on the bookmark's site." }
  }
  return { address: checked, values: filled }
}

function favouriteKey(favourite: Favourite): string {
  return refKey({ source: 'favourite', address: favourite.address, name: favourite.name })
}

function item(
  ref: BookmarkRef,
  name: string,
  address: string,
  tags: string[],
  places: string[],
  recent: RecentUse | undefined,
): BookmarkItem {
  const parsed = parseTemplate(address)
  return {
    ref,
    name,
    address,
    tags,
    blanks: 'template' in parsed ? parsed.template.blanks : [],
    places,
    lastValues: recent?.values ?? {},
    openedAt: recent?.openedAt ?? 0,
  }
}

/** A favourite as a search result; braces in its address are literal, never blanks. */
export function favouriteItem(favourite: Favourite, recent: { openedAt: number } | undefined): BookmarkItem {
  return {
    ref: { source: 'favourite', address: favourite.address, name: favourite.name },
    name: favourite.name,
    address: escapeBraces(favourite.address),
    tags: [],
    blanks: [],
    places: favourite.folderPath ? favourite.folderPath.split(' / ') : [],
    lastValues: {},
    openedAt: recent?.openedAt ?? 0,
  }
}

/** Of the folders a sesh folder lies in, the one closest to it. */
function nearest(folders: readonly string[], seshFolder: string): string {
  const inside = folders.filter((folder) => isSameOrInside(seshFolder, folder))
  return inside.sort((a, b) => folderKey(b).length - folderKey(a).length)[0] ?? folders[0] ?? seshFolder
}
