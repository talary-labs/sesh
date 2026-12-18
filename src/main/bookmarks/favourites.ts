import { readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { BROWSERS, type BrowserId } from '../../shared/browsers'
import type { Favourite } from '../../shared/bookmarks/types'
import { isRecord } from '../persistence/json-file'
import { browserUserDataDir, hasSingleProfile, readLocalState, type BrowserDataOptions } from '../web/find-browser'

/** What the root folders of the favourites are called, as each browser names them. */
const ROOT_NAMES: Record<string, { edge: string; other: string }> = {
  bookmark_bar: { edge: 'Favourites bar', other: 'Bookmarks bar' },
  other: { edge: 'Other favourites', other: 'Other bookmarks' },
  synced: { edge: 'Mobile favourites', other: 'Mobile bookmarks' },
}

const MAX_FILE_BYTES = 50 * 1024 * 1024
const MAX_FAVOURITES = 20_000

/** The favourites of one browser profile, or why they could not be read. */
export interface FavouritesRead {
  browser: BrowserId
  profile: string
  items: Favourite[]
  problem?: string
}

/**
 * Reads the favourites of the browsers sesh opens pages in, from the profile a new window opens in. Read live, kept
 * until the file changes, never written.
 */
export class Favourites {
  private readonly cache = new Map<string, { size: number; mtimeMs: number; read: FavouritesRead }>()

  constructor(
    private readonly places: BrowserDataOptions = { platform: process.platform, env: process.env, home: homedir() },
  ) {}

  read(browser: BrowserId): FavouritesRead {
    const name = BROWSERS[browser].name
    const dataDir = browserUserDataDir(browser, this.places)
    if (!dataDir) return { browser, profile: '', items: [], problem: `${name} favourites cannot be read here.` }
    const profile = hasSingleProfile(browser) ? '' : lastUsedProfile(dataDir)
    const file = path.join(dataDir, profile, 'Bookmarks')
    const shownProfile = profile || 'the only profile'
    let stats
    try {
      stats = statSync(file)
    } catch {
      return {
        browser,
        profile: shownProfile,
        items: [],
        problem: `${name} has no favourites in ${profileText(profile)}.`,
      }
    }
    const cached = this.cache.get(file)
    if (cached && cached.size === stats.size && cached.mtimeMs === stats.mtimeMs) return cached.read
    const read = this.parse(browser, shownProfile, file, stats.size)
    this.cache.set(file, { size: stats.size, mtimeMs: stats.mtimeMs, read })
    return read
  }

  private parse(browser: BrowserId, profile: string, file: string, size: number): FavouritesRead {
    const name = BROWSERS[browser].name
    const failed = (reason: string): FavouritesRead => ({
      browser,
      profile,
      items: [],
      problem: `${name} favourites could not be read: ${reason}`,
    })
    if (size > MAX_FILE_BYTES) return failed('the file is too large.')
    let value: unknown
    try {
      value = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    } catch (error) {
      return failed(error instanceof SyntaxError ? 'the file is not valid JSON.' : String(error))
    }
    const roots = isRecord(value) && isRecord(value.roots) ? value.roots : undefined
    if (!roots) return failed('the file has no favourites in it.')
    return { browser, profile, items: flattenRoots(roots, browser === 'edge') }
  }
}

/** Every web address in the favourites tree, with the folders it sits in. */
export function flattenRoots(roots: Record<string, unknown>, edgeNames: boolean): Favourite[] {
  const items: Favourite[] = []
  const walk = (node: unknown, folders: string[]): void => {
    if (items.length >= MAX_FAVOURITES || !isRecord(node)) return
    if (node.type === 'url' && typeof node.url === 'string' && /^https?:\/\//i.test(node.url)) {
      const name = typeof node.name === 'string' && node.name.trim() ? node.name.trim() : node.url
      items.push({ name, address: node.url, folderPath: folders.join(' / ') })
      return
    }
    if (!Array.isArray(node.children)) return
    const label = typeof node.name === 'string' ? node.name : ''
    for (const child of node.children) walk(child, label ? [...folders, label] : folders)
  }
  for (const [key, root] of Object.entries(roots)) {
    const names = ROOT_NAMES[key]
    if (!names || !isRecord(root) || !Array.isArray(root.children)) continue
    const rootName = edgeNames ? names.edge : names.other
    for (const child of root.children) walk(child, [rootName])
  }
  return items
}

/** The profile folder a new window opens in: `Local State`'s last used one, else `Default`. */
export function lastUsedProfile(dataDir: string): string {
  const state = readLocalState(dataDir)
  const lastUsed = state && isRecord(state.profile) ? state.profile.last_used : undefined
  return typeof lastUsed === 'string' && lastUsed && !/[\\/]|\.\./.test(lastUsed) ? lastUsed : 'Default'
}

function profileText(profile: string): string {
  return profile ? `profile ${profile}` : 'its profile'
}
