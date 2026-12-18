// What the extension tells sesh, kept apart from the browser's APIs so sesh's tests can check it.

/** The native messaging host sesh registers for this extension. */
export const HOST_NAME = 'app.sesh.tabs'

/** 2: opens a page in the background when sesh asks. */
export const PROTOCOL_VERSION = 2

/** A tab's group id when it is in no group. */
export const NO_GROUP = -1

/** The browser this runs in, from its user agent: Edge names itself "Edg/", Chrome does not. */
export function browserOf(userAgent) {
  return /\bEdg\//.test(userAgent) ? 'edge' : 'chrome'
}

/**
 * Every normal, non-private window with its tabs and tab groups, as sesh reads them: ids, titles, addresses, which tab
 * is selected and which group each is in, never page contents.
 */
export function snapshotOf(windows, groups) {
  return windows
    .filter((window) => window.type === 'normal' && !window.incognito && window.id !== undefined)
    .map((window) => ({
      id: window.id,
      focused: Boolean(window.focused),
      tabs: (window.tabs ?? [])
        .filter((tab) => tab.id !== undefined)
        .sort((a, b) => a.index - b.index)
        .map((tab) => ({
          id: tab.id,
          title: tab.title ?? '',
          url: tab.url ?? tab.pendingUrl ?? '',
          active: Boolean(tab.active),
          groupId: tab.groupId ?? NO_GROUP,
          ...(typeof tab.lastAccessed === 'number' ? { lastAccessed: tab.lastAccessed } : {}),
        })),
      groups: groups
        .filter((group) => group.windowId === window.id)
        .map((group) => ({
          id: group.id,
          title: group.title ?? '',
          color: group.color,
          collapsed: Boolean(group.collapsed),
        })),
    }))
}

/** A new name for this run of this browser profile, as the browser's ids are only unique within one. */
export function newInstance() {
  return crypto.randomUUID().replaceAll('-', '').slice(0, 16)
}

/**
 * Pages opened for sesh, by request id within one connection to sesh, so an open sesh gave up on is taken back: whatever
 * finishes after its cancel (or after the connection to sesh went) is closed, and so is what finished shortly before a
 * cancel came. A new connection's ids never meet an earlier connection's.
 */
export class Opens {
  #connection = 0
  #running = new Set()
  #cancelled = new Set()
  #done = new Map()

  /** A new connection to sesh, whose request ids start afresh. */
  connected() {
    this.#connection += 1
  }

  /** Starts an open; returns its key, to finish it with. */
  start(requestId) {
    const key = `${this.#connection}:${requestId}`
    this.#running.add(key)
    return key
  }

  /** Records what an open made; returns false when sesh gave up on it, so it is to be closed. */
  finish(key, made) {
    this.#running.delete(key)
    if (this.#cancelled.delete(key)) return false
    this.#done.set(key, made)
    // Only the latest few are kept: a cancel comes within moments of the answer it crossed.
    for (const old of [...this.#done.keys()].slice(0, -20)) this.#done.delete(old)
    return true
  }

  /** Sesh gave up on an open of this connection: returns what it made, to close, or marks it to be closed when done. */
  cancel(requestId) {
    const key = `${this.#connection}:${requestId}`
    const made = this.#done.get(key)
    this.#done.delete(key)
    if (made) return made
    if (this.#running.has(key)) this.#cancelled.add(key)
    return undefined
  }

  /** The connection to sesh went: every open still running is given up on. */
  cancelRunning() {
    for (const key of this.#running) this.#cancelled.add(key)
  }
}

const COLOURS = ['grey', 'blue', 'red', 'yellow', 'green', 'pink', 'purple', 'cyan', 'orange']

function isId(value) {
  return Number.isSafeInteger(value) && value >= 0
}

function lookOf(value) {
  return typeof value?.title === 'string' && COLOURS.includes(value.color)
    ? { title: value.title.slice(0, 200), color: value.color }
    : undefined
}

const MAX_SESHES = 200
const MAX_RESTORED_TABS = 100

function isWebAddress(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value)
}
const MAX_SESH_ID_LENGTH = 100

function seshOf(value) {
  const look = lookOf({ title: value?.name, color: value?.color })
  const { id } = value ?? {}
  if (!look || typeof id !== 'string' || id.length === 0 || id.length > MAX_SESH_ID_LENGTH) return undefined
  return { id, name: look.title, color: look.color }
}

/**
 * What a message from sesh asks for: send the tabs again, select or close a tab, open a web page in a group or in a
 * new window with a new group (in the background when asked), take back an open sesh gave up on, bring back a closed group's pages, rename,
 * recolour, collapse or expand a group, put a tab in a group, or list the open seshes; undefined for anything else.
 */
export function requestOf(message) {
  switch (message?.type) {
    case 'sync':
      return { type: 'sync' }
    case 'show-tab':
    case 'close-tab':
      return isId(message.tabId) ? { type: message.type, tabId: message.tabId } : undefined
    case 'cancel-open':
      return isId(message.requestId) ? { type: 'cancel-open', requestId: message.requestId } : undefined
    case 'open': {
      const { requestId, url } = message
      if (!isId(requestId) || typeof url !== 'string' || !/^https?:\/\//i.test(url)) return undefined
      const quietly = message.background === true ? { background: true } : {}
      if (isId(message.groupId)) return { type: 'open', requestId, url, groupId: message.groupId, ...quietly }
      const group = lookOf(message.group)
      return group ? { type: 'open', requestId, url, group, ...quietly } : undefined
    }
    case 'update-group': {
      const look = lookOf(message)
      return isId(message.groupId) && look ? { type: 'update-group', groupId: message.groupId, ...look } : undefined
    }
    case 'collapse-group':
      return isId(message.groupId) && typeof message.collapsed === 'boolean'
        ? { type: 'collapse-group', groupId: message.groupId, collapsed: message.collapsed }
        : undefined
    case 'group-tab': {
      const { requestId, tabId } = message
      if (!isId(requestId) || !isId(tabId)) return undefined
      if (isId(message.groupId)) return { type: 'group-tab', requestId, tabId, groupId: message.groupId }
      const group = lookOf(message.group)
      return group ? { type: 'group-tab', requestId, tabId, group } : undefined
    }
    case 'restore-group': {
      const { requestId, urls } = message
      const group = lookOf(message.group)
      if (!isId(requestId) || !group || !Array.isArray(urls) || urls.length === 0 || urls.length > MAX_RESTORED_TABS) {
        return undefined
      }
      if (!urls.every(isWebAddress)) return undefined
      const { closedAfter } = message
      return {
        type: 'restore-group',
        requestId,
        group,
        urls,
        ...(Number.isFinite(closedAfter) && closedAfter >= 0 ? { closedAfter } : {}),
      }
    }
    case 'seshes': {
      if (!Array.isArray(message.seshes)) return undefined
      const seshes = message.seshes.slice(0, MAX_SESHES).map(seshOf)
      return seshes.every(Boolean) ? { type: 'seshes', seshes } : undefined
    }
    default:
      return undefined
  }
}

/**
 * For each address of a group to bring back, the recently closed tab to restore on it, where the browser lists one
 * closed after `closedAfter`: the most recent unused one, a closed tab or a tab of a closed window.
 */
export function restorePlan(urls, recentlyClosed, closedAfter) {
  const closed = recentlyClosed
    // The browser writes when an entry closed in seconds.
    .filter((entry) => closedAfter === undefined || entry.lastModified * 1000 >= closedAfter)
    .flatMap((entry) => (entry.tab ? [entry.tab] : (entry.window?.tabs ?? [])))
  const used = new Set()
  return urls.map((url) => {
    const tab = closed.find(
      (candidate) => candidate.url === url && candidate.sessionId && !used.has(candidate.sessionId),
    )
    if (!tab) return { url }
    used.add(tab.sessionId)
    return { url, sessionId: tab.sessionId }
  })
}

/** The answer to a request from sesh this extension cannot take, so sesh need not wait for one; undefined when none. */
export function failureOf(message) {
  const failure = { open: 'open-failed', 'group-tab': 'group-failed', 'restore-group': 'restore-failed' }[message?.type]
  return failure && isId(message.requestId) ? { type: failure, requestId: message.requestId } : undefined
}

/** The Move to sesh menu's parent item id; each sesh's item is `MENU_ITEM_PREFIX` and its id. */
export const MENU_PARENT = 'move-to-sesh'
export const MENU_ITEM_PREFIX = 'sesh:'

/** The pages Move to sesh is offered on: web pages only. */
export const WEB_PAGES = ['http://*/*', 'https://*/*']

/** The right-click menu items for the open seshes: none when there are none. */
export function menuItemsOf(seshes) {
  if (seshes.length === 0) return []
  const shared = { contexts: ['page'], documentUrlPatterns: WEB_PAGES }
  return [
    { id: MENU_PARENT, title: 'Move to sesh', ...shared },
    ...seshes.map(({ id, name }) => ({
      id: `${MENU_ITEM_PREFIX}${id}`,
      parentId: MENU_PARENT,
      title: name,
      ...shared,
    })),
  ]
}

/** The sesh a clicked menu item stands for, or undefined for any other item. */
export function seshOfMenuItem(menuItemId) {
  return typeof menuItemId === 'string' && menuItemId.startsWith(MENU_ITEM_PREFIX)
    ? menuItemId.slice(MENU_ITEM_PREFIX.length)
    : undefined
}
