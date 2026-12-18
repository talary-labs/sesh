import type { BrowserId } from '../../../shared/browsers'
import { isRecord } from '../../persistence/json-file'

/** The native messaging host's name, as the extension connects to it and the browsers' registrations name it. */
export const HOST_NAME = 'app.sesh.tabs'

/** The first version of the extension's messages that opens a page in the background when asked. */
export const BACKGROUND_OPEN_VERSION = 2

/** The browsers the extension runs in. */
export type ExtensionBrowser = Extract<BrowserId, 'edge' | 'chrome'>

/** The colours a browser tab group can have. */
export const GROUP_COLOURS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange'] as const

export type GroupColour = (typeof GROUP_COLOURS)[number]

/** A tab's group id when it is in no group, as the browsers write it. */
export const NO_GROUP = -1

/** One browser tab, as the extension reports it. Never page contents. */
export interface ExtensionTab {
  /** The browser's own id for the tab, the same while the browser runs. */
  id: number
  title: string
  url: string
  /** Whether it is the tab its window shows. */
  active: boolean
  /** The tab group it is in, or `NO_GROUP`. */
  groupId: number
  /** When the user last looked at it, in milliseconds since 1970, where the browser says. */
  lastAccessed?: number
}

/** One named tab group of a window. */
export interface ExtensionGroup {
  /** The browser's own id for the group, the same while the browser runs. */
  id: number
  title: string
  color: GroupColour
  /** Whether the group is collapsed in its window's tab strip. */
  collapsed: boolean
}

/** One browser window with its tabs, in the browser's order, and its tab groups. */
export interface ExtensionWindow {
  /** The browser's own id for the window, the same while the browser runs. */
  id: number
  /** Whether it is the browser's window with the keyboard. */
  focused: boolean
  tabs: ExtensionTab[]
  groups: ExtensionGroup[]
}

/**
 * What the extension sends: who it is, every window's tabs after each change, and what came of opening a page. Its
 * `instance` names one run of one browser profile, as the browser's ids are only unique within that.
 */
export type ExtensionMessage =
  | { type: 'hello'; version: number; browser: ExtensionBrowser; instance: string }
  | { type: 'tabs'; windows: ExtensionWindow[]; skipped: number }
  | { type: 'opened'; requestId: number; windowId: number; tabId: number; groupId: number }
  | { type: 'open-failed'; requestId: number }
  | { type: 'move-tab'; tabId: number; seshId: string }
  | { type: 'grouped'; requestId: number; groupId: number }
  | { type: 'group-failed'; requestId: number }
  | { type: 'restored'; requestId: number; windowId: number; groupId: number }
  | { type: 'restore-failed'; requestId: number }

/** A new group's name and colour. */
export interface GroupLook {
  title: string
  color: GroupColour
}

/**
 * A group to bring back: its look, its tabs' addresses in order, and when its browser run was last seen, so only tabs
 * closed after that are restored with their history.
 */
export interface GroupToRestore {
  group: GroupLook
  urls: string[]
  /** In milliseconds since 1970. */
  closedAfter?: number
}

/** An open sesh as the extension's Move to sesh menu lists it. */
export interface MenuSesh {
  id: string
  name: string
  color: GroupColour
}

/**
 * What sesh sends: ask for the tabs again; select or close one tab; open a page in an existing group, or in a new
 * window in a new group, in the background when asked, or take back an open or a restore sesh gave up on; rename, recolour, collapse or expand a group; put a tab
 * in a group, or in a new one in its window; list the open seshes; or bring a group back in a new window.
 */
export type SeshMessage =
  | { type: 'sync' }
  | { type: 'show-tab'; tabId: number }
  | { type: 'close-tab'; tabId: number }
  | { type: 'open'; requestId: number; url: string; groupId: number; background?: true }
  | { type: 'open'; requestId: number; url: string; group: GroupLook; background?: true }
  | { type: 'cancel-open'; requestId: number }
  | { type: 'update-group'; groupId: number; title: string; color: GroupColour }
  | { type: 'collapse-group'; groupId: number; collapsed: boolean }
  | { type: 'group-tab'; requestId: number; tabId: number; groupId: number }
  | { type: 'group-tab'; requestId: number; tabId: number; group: GroupLook }
  | { type: 'seshes'; seshes: MenuSesh[] }
  | ({ type: 'restore-group'; requestId: number } & GroupToRestore)

/** Limits that keep a misbehaving sender from filling sesh's memory; far above any real browser. */
export const MAX_FRAME_BYTES = 8 * 1024 * 1024
const MAX_WINDOWS = 500
const MAX_TABS = 5000
const MAX_TITLE_LENGTH = 1000
export const MAX_URL_LENGTH = 8000
const INSTANCE = /^[a-z0-9]{8,32}$/
const MAX_SESH_ID_LENGTH = 100

/** One message as a native messaging frame: its length as 4 bytes, little endian, then the message as UTF-8 JSON. */
export function frame(message: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(message), 'utf8')
  const length = Buffer.alloc(4)
  length.writeUInt32LE(body.length)
  return Buffer.concat([length, body])
}

/** Splits a byte stream into native messaging frames. Throws on a frame longer than `MAX_FRAME_BYTES`. */
export class FrameReader {
  private buffered = Buffer.alloc(0)

  /** Takes the next bytes and returns the messages they complete, parsed as JSON; a frame that is not JSON is skipped. */
  push(chunk: Buffer): unknown[] {
    this.buffered = Buffer.concat([this.buffered, chunk])
    const messages: unknown[] = []
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32LE(0)
      if (length > MAX_FRAME_BYTES) throw new Error(`a message of ${length} bytes is too long`)
      if (this.buffered.length < 4 + length) break
      const body = this.buffered.subarray(4, 4 + length).toString('utf8')
      this.buffered = this.buffered.subarray(4 + length)
      try {
        messages.push(JSON.parse(body))
      } catch {
        // Not JSON: nothing in it can be used.
      }
    }
    return messages
  }
}

/** The message in a parsed frame, or undefined when it is not one this version understands. */
export function parseExtensionMessage(value: unknown): ExtensionMessage | undefined {
  if (!isRecord(value)) return undefined
  switch (value.type) {
    case 'hello': {
      const { version, browser, instance } = value
      if (typeof version !== 'number' || (browser !== 'edge' && browser !== 'chrome')) return undefined
      if (typeof instance !== 'string' || !INSTANCE.test(instance)) return undefined
      return { type: 'hello', version, browser, instance }
    }
    case 'tabs': {
      if (!Array.isArray(value.windows) || value.windows.length > MAX_WINDOWS) return undefined
      // A window, tab or group sesh cannot read is left out, so the rest of the report still counts.
      const read = value.windows.map(parseWindow)
      const windows = read.flatMap((window) => (window ? [window.window] : []))
      const skipped = read.reduce((count, window) => count + (window ? window.skipped : 1), 0)
      if (windows.reduce((count, window) => count + window.tabs.length, 0) > MAX_TABS) return undefined
      return { type: 'tabs', windows, skipped }
    }
    case 'opened': {
      const { requestId, windowId, tabId, groupId } = value
      if (!isId(requestId) || !isId(windowId) || !isId(tabId) || !isId(groupId)) return undefined
      return { type: 'opened', requestId, windowId, tabId, groupId }
    }
    case 'open-failed':
    case 'group-failed':
    case 'restore-failed':
      return isId(value.requestId) ? { type: value.type, requestId: value.requestId } : undefined
    case 'restored': {
      const { requestId, windowId, groupId } = value
      if (!isId(requestId) || !isId(windowId) || !isId(groupId)) return undefined
      return { type: 'restored', requestId, windowId, groupId }
    }
    case 'grouped': {
      const { requestId, groupId } = value
      return isId(requestId) && isId(groupId) ? { type: 'grouped', requestId, groupId } : undefined
    }
    case 'move-tab': {
      const { tabId, seshId } = value
      if (!isId(tabId) || typeof seshId !== 'string') return undefined
      if (seshId.length === 0 || seshId.length > MAX_SESH_ID_LENGTH) return undefined
      return { type: 'move-tab', tabId, seshId }
    }
    default:
      return undefined
  }
}

/** A window with the tabs and groups that could be read, and how many could not. */
function parseWindow(value: unknown): { window: ExtensionWindow; skipped: number } | undefined {
  if (!isRecord(value) || !isId(value.id) || typeof value.focused !== 'boolean') return undefined
  if (!Array.isArray(value.tabs) || !Array.isArray(value.groups)) return undefined
  const tabs = value.tabs.map(parseTab)
  const groups = value.groups.map(parseGroup)
  const readTabs = tabs.filter((tab): tab is ExtensionTab => tab !== undefined)
  const readGroups = groups.filter((group): group is ExtensionGroup => group !== undefined)
  return {
    window: { id: value.id, focused: value.focused, tabs: readTabs, groups: readGroups },
    skipped: tabs.length - readTabs.length + groups.length - readGroups.length,
  }
}

function parseTab(value: unknown): ExtensionTab | undefined {
  if (!isRecord(value) || !isId(value.id) || typeof value.active !== 'boolean') return undefined
  const { title, url, groupId, lastAccessed } = value
  if (typeof title !== 'string' || typeof url !== 'string') return undefined
  if (groupId !== NO_GROUP && !isId(groupId)) return undefined
  return {
    id: value.id,
    title: title.slice(0, MAX_TITLE_LENGTH),
    url: url.slice(0, MAX_URL_LENGTH),
    active: value.active,
    groupId,
    ...(typeof lastAccessed === 'number' && Number.isFinite(lastAccessed) ? { lastAccessed } : {}),
  }
}

function parseGroup(value: unknown): ExtensionGroup | undefined {
  if (!isRecord(value) || !isId(value.id) || typeof value.title !== 'string') return undefined
  const color = GROUP_COLOURS.find((colour) => colour === value.color) ?? 'grey'
  return { id: value.id, title: value.title.slice(0, MAX_TITLE_LENGTH), color, collapsed: value.collapsed === true }
}

function isId(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0
}
