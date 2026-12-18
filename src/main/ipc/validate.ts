import path from 'node:path'
import type { PagePin } from '../../shared/pages'
import {
  MAX_PANES,
  isJoinPlace,
  isSplitLayout,
  type JoinPlace,
  type SeshDrag,
  type SplitLayout,
} from '../../shared/splits'
import { SUGGESTION_ANSWERS, type SuggestionAnswer } from '../../shared/bookmarks/suggestions'
import type { BookmarkDraft, BookmarkRef } from '../../shared/bookmarks/types'
import { isDoNotDisturbDuration, type DoNotDisturbDuration } from '../../shared/do-not-disturb'
import type { CloseAnswer, ZoomStep } from '../../shared/ipc'
import { normalisePanels, type SavedPanelPlace } from '../../shared/list-panels'
import { isMarkdownPath } from '../../shared/markdown'
import { isRemoteOrDevicePath } from '../../shared/remote-paths'
import type { ListLayoutPatch } from '../../shared/sesh-list'
import type { SettingsPatch } from '../../shared/settings'
import { isRecord } from '../persistence/json-file'
import { SETTING_FIELDS, isSettingName } from '../settings/setting-fields'

/** Thrown for input from the renderer that breaks the IPC contract. */
export class InvalidInputError extends Error {}

/** Longest accepted values, well above anything real, so a broken renderer cannot send huge strings. */
export const MAX_ID_LENGTH = 100
export const MAX_PATH_LENGTH = 4096
export const MAX_URL_LENGTH = 8192
const MAX_TEXT_LENGTH = 1_000_000
const MAX_TERMINAL_SIZE = 1000
/** More collapsed groups than anyone has folders. */
const MAX_COLLAPSED_FOLDERS = 10_000
/** More hidden entries than anyone has conversations. */
const MAX_HIDDEN_ENTRIES = 100_000

export function text(value: unknown, name: string, maxLength = MAX_TEXT_LENGTH): string {
  if (typeof value !== 'string' || value.length > maxLength) throw new InvalidInputError(`${name} must be a string`)
  return value
}

/** A full path to a Markdown file on this computer: never a network or device path, which a link could name. */
export function markdownPath(value: unknown, name: string): string {
  const filePath = text(value, name, MAX_PATH_LENGTH)
  if (!path.isAbsolute(filePath) || !isMarkdownPath(filePath) || isRemoteOrDevicePath(filePath)) {
    throw new InvalidInputError(`${name} must be the full path of a Markdown file on this computer`)
  }
  return filePath
}

export function bool(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') throw new InvalidInputError(`${name} must be true or false`)
  return value
}

export function terminalSize(value: unknown, name: string): number {
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > MAX_TERMINAL_SIZE) {
    throw new InvalidInputError(`${name} must be a whole number from 1 to ${MAX_TERMINAL_SIZE}`)
  }
  return value as number
}

/** A place in a list: a whole number from 0. A place past the end is the caller's to bring into range. */
export function joinPlace(value: unknown): JoinPlace {
  if (!isJoinPlace(value)) throw new InvalidInputError('place must be before, after or bottom')
  return value
}

/** A drag of a sesh or pane, of the sesh `openSeshId` accepts. */
export function seshDrag(value: unknown, openSeshId: (seshId: unknown) => string): SeshDrag {
  if (!isRecord(value) || (value.from !== 'active' && value.from !== 'pane')) {
    throw new InvalidInputError('drag must name a sesh and where it is dragged from')
  }
  return { seshId: openSeshId(value.seshId), from: value.from }
}

export function splitLayout(value: unknown): SplitLayout {
  if (!isSplitLayout(value)) throw new InvalidInputError('layout must be columns or tiled')
  return value
}

/** A list of at most six positive shares. */
export function shares(value: unknown, name: string): number[] {
  const valid =
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= MAX_PANES &&
    value.every((share) => typeof share === 'number' && Number.isFinite(share) && share > 0)
  if (!valid) throw new InvalidInputError(`${name} must be a list of 1 to ${MAX_PANES} positive numbers`)
  return value as number[]
}

/** The shares of the panes of one or two rows. */
export function rowsOfShares(value: unknown, name: string): number[][] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 2) {
    throw new InvalidInputError(`${name} must be a list of 1 or 2 rows`)
  }
  return value.map((row) => shares(row, name))
}

/** A pin of the Pages panel: a site or a page, by its key. */
export function pagePin(value: unknown): PagePin {
  if (!isRecord(value) || (value.kind !== 'site' && value.kind !== 'page')) {
    throw new InvalidInputError('pin must be of a site or a page')
  }
  return { kind: value.kind, key: text(value.key, 'key', MAX_URL_LENGTH) }
}

export function listIndex(value: unknown, name: string): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0)
    throw new InvalidInputError(`${name} must be a whole number from 0`)
  return value as number
}

export function doNotDisturbDuration(value: unknown): DoNotDisturbDuration {
  if (!isDoNotDisturbDuration(value)) throw new InvalidInputError('duration is not one Do not disturb offers')
  return value
}

export function closeAnswer(value: unknown): CloseAnswer {
  if (value !== 'keep' && value !== 'stop') throw new InvalidInputError('answer must be keep or stop')
  return value
}

export function zoomStep(value: unknown): ZoomStep {
  if (value !== 1 && value !== -1 && value !== 0) throw new InvalidInputError('zoom step must be 1, -1 or 0')
  return value
}

/** Only web links leave sesh, never file:, javascript: or custom schemes. */
export function webUrl(value: unknown): string {
  const raw = text(value, 'url', MAX_URL_LENGTH)
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new InvalidInputError('url is not a valid address')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new InvalidInputError('only web links can be opened')
  return url.toString()
}

/** Checks the types of a settings change. Values out of range are the store's to bring into range. */
export function settingsPatch(value: unknown): SettingsPatch {
  if (!isRecord(value)) throw new InvalidInputError('settings must be an object')
  const patch: Record<string, unknown> = {}
  for (const [name, field] of Object.entries(value)) {
    if (!isSettingName(name)) throw new InvalidInputError(`unknown setting ${name}`)
    const { is, expected, maxLength } = SETTING_FIELDS[name]
    if (!is(field) || (typeof field === 'string' && field.length > (maxLength ?? MAX_TEXT_LENGTH))) {
      throw new InvalidInputError(`${name} must be ${expected}`)
    }
    patch[name] = field
  }
  return patch
}

/**
 * Reads a list layout change. Strict (for input from the renderer), a field of the wrong type or an unknown field is
 * refused. Lenient (for a saved file), such fields are left out. A width out of range is the store's to bring into
 * range.
 */
export function listLayoutPatch(value: unknown, strict = true): ListLayoutPatch {
  if (!isRecord(value)) throw new InvalidInputError('list layout must be an object')
  const patch: ListLayoutPatch = {}
  for (const [key, field] of Object.entries(value)) {
    try {
      readLayoutField(patch, key, field)
    } catch (error) {
      if (strict || !(error instanceof InvalidInputError)) throw error
    }
  }
  return patch
}

function readLayoutField(patch: ListLayoutPatch, key: string, field: unknown): void {
  switch (key) {
    case 'width':
      if (typeof field !== 'number' || !Number.isFinite(field)) throw new InvalidInputError('width must be a number')
      patch.width = field
      break
    case 'hidden':
      patch.hidden = bool(field, key)
      break
    case 'collapsed':
      patch.collapsed = bool(field, key)
      break
    case 'collapsedFolders':
      if (!Array.isArray(field) || field.length > MAX_COLLAPSED_FOLDERS) {
        throw new InvalidInputError('collapsedFolders must be a list of folders')
      }
      patch.collapsedFolders = field.map((folder) => text(folder, 'folder', MAX_PATH_LENGTH))
      break
    case 'hiddenFolders':
      if (!Array.isArray(field) || field.length > MAX_COLLAPSED_FOLDERS) {
        throw new InvalidInputError('hiddenFolders must be a list of folders')
      }
      patch.hiddenFolders = field.map((folder) => text(folder, 'folder', MAX_PATH_LENGTH))
      break
    case 'hiddenEntries':
      if (!Array.isArray(field) || field.length > MAX_HIDDEN_ENTRIES) {
        throw new InvalidInputError('hiddenEntries must be a list of ids')
      }
      patch.hiddenEntries = field.map((id) => text(id, 'id', MAX_ID_LENGTH))
      break
    case 'panels':
      patch.panels = normalisePanels(panelPlaces(field))
      break
    case 'hiddenExpanded':
      patch.hiddenExpanded = bool(field, key)
      break
    case 'hiddenSize':
      if (typeof field !== 'number' || !Number.isFinite(field))
        throw new InvalidInputError('hiddenSize must be a number')
      patch.hiddenSize = field
      break
    default:
      throw new InvalidInputError(`unknown list layout field ${key}`)
  }
}

/** Most places and panels per place a layout may hold; far above the three panels there are. */
const MAX_PANEL_PLACES = 10

/** Checks the shape of the panel places only; which panels they name is up to `normalisePanels`. */
function panelPlaces(value: unknown): SavedPanelPlace[] {
  if (!Array.isArray(value) || value.length > MAX_PANEL_PLACES) throw new InvalidInputError('panels must be a list')
  return value.map((place) => {
    if (!isRecord(place) || !Array.isArray(place.panels) || place.panels.length > MAX_PANEL_PLACES) {
      throw new InvalidInputError('each panel place must list its panels')
    }
    const { shown, size } = place
    return {
      panels: place.panels.map((id) => text(id, 'panel', MAX_ID_LENGTH)),
      shown: shown === undefined ? undefined : text(shown, 'shown panel', MAX_ID_LENGTH),
      size: typeof size === 'number' ? size : undefined,
    }
  })
}

/** Most tags, folders and blank values a bookmark request carries; well above what the UI sends. */
const MAX_BOOKMARK_LIST = 100

/** A list of strings, each at most `maxLength` long. */
function strings(value: unknown, name: string, maxLength: number): string[] {
  if (!Array.isArray(value) || value.length > MAX_BOOKMARK_LIST) throw new InvalidInputError(`${name} must be a list`)
  return value.map((item) => text(item, name, maxLength))
}

/** A bookmark as the owner filled it in. Its content is checked by the bookmark store. */
export function bookmarkDraft(value: unknown): BookmarkDraft {
  if (!isRecord(value)) throw new InvalidInputError('bookmark must be an object')
  const { id, name, address, tags, folders, pinned } = value
  return {
    ...(id === undefined ? {} : { id: text(id, 'id', MAX_ID_LENGTH) }),
    name: text(name, 'name', MAX_URL_LENGTH),
    address: text(address, 'address', MAX_URL_LENGTH),
    tags: bookmarkTags(tags),
    folders: strings(folders, 'folders', MAX_PATH_LENGTH),
    pinned: bool(pinned, 'pinned'),
  }
}

/** A bookmark's tags. */
export function bookmarkTags(value: unknown): string[] {
  return strings(value, 'tags', MAX_URL_LENGTH)
}

export function bookmarkRef(value: unknown): BookmarkRef {
  if (!isRecord(value)) throw new InvalidInputError('bookmark must be an object')
  if (value.source === 'own') return { source: 'own', id: text(value.id, 'id', MAX_ID_LENGTH) }
  if (value.source === 'folder') {
    return {
      source: 'folder',
      folder: text(value.folder, 'folder', MAX_PATH_LENGTH),
      name: text(value.name, 'name', MAX_URL_LENGTH),
    }
  }
  if (value.source === 'favourite') {
    return {
      source: 'favourite',
      address: text(value.address, 'address', MAX_URL_LENGTH),
      name: text(value.name, 'name', MAX_URL_LENGTH),
    }
  }
  throw new InvalidInputError('bookmark source must be own, folder or favourite')
}

export function suggestionAnswer(value: unknown): SuggestionAnswer {
  if (!SUGGESTION_ANSWERS.includes(value as SuggestionAnswer)) {
    throw new InvalidInputError(`answer must be one of ${SUGGESTION_ANSWERS.join(', ')}`)
  }
  return value as SuggestionAnswer
}

/** Blank values by blank name. */
export function blankValues(value: unknown): Record<string, string> {
  if (!isRecord(value) || Object.keys(value).length > MAX_BOOKMARK_LIST) {
    throw new InvalidInputError('values must be an object')
  }
  const values: Record<string, string> = {}
  for (const [name, item] of Object.entries(value))
    values[text(name, 'blank', MAX_ID_LENGTH)] = text(item, name, MAX_URL_LENGTH)
  return values
}
