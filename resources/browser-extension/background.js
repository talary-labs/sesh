// sesh's browser extension: tells sesh the tabs and tab groups of every window, opens pages in a sesh's group,
// selects, closes, names and collapses what sesh asks, and offers Move to sesh on a web page's right-click menu.
import {
  HOST_NAME,
  Opens,
  PROTOCOL_VERSION,
  browserOf,
  menuItemsOf,
  newInstance,
  failureOf,
  requestOf,
  restorePlan,
  seshOfMenuItem,
  snapshotOf,
} from './snapshot.js'

/** How long after a failed or closed connection the extension tries again, while the browser keeps it running. */
const RETRY_MS = 5000
/** Tab events come in bursts, such as a page loading; one report follows each burst. */
const REPORT_DELAY_MS = 100

let port
let retryTimer
let reportTimer
const opens = new Opens()
/** Menu changes run one at a time, so a rebuild never meets the items of the one before. */
let menuQueue = Promise.resolve()

/** This run of this profile's name, kept for the browser's session so a restarted worker keeps it. */
async function instance() {
  const kept = (await chrome.storage.session.get('instance')).instance
  if (typeof kept === 'string') return kept
  const made = newInstance()
  await chrome.storage.session.set({ instance: made })
  return made
}

async function hello() {
  port?.postMessage({
    type: 'hello',
    version: PROTOCOL_VERSION,
    browser: browserOf(navigator.userAgent),
    instance: await instance(),
  })
}

function connect() {
  if (port) return
  clearTimeout(retryTimer)
  try {
    port = chrome.runtime.connectNative(HOST_NAME)
    opens.connected()
  } catch {
    retrySoon()
    return
  }
  port.onMessage.addListener(onMessage)
  port.onDisconnect.addListener(() => {
    port = undefined
    opens.cancelRunning()
    showMenu([])
    retrySoon()
  })
  void hello()
  reportSoon()
}

function retrySoon() {
  clearTimeout(retryTimer)
  retryTimer = setTimeout(connect, RETRY_MS)
}

function reportSoon() {
  clearTimeout(reportTimer)
  reportTimer = setTimeout(() => void report(), REPORT_DELAY_MS)
}

async function report() {
  if (!port) return
  try {
    const [windows, groups] = await Promise.all([
      chrome.windows.getAll({ populate: true, windowTypes: ['normal'] }),
      chrome.tabGroups.query({}),
    ])
    port?.postMessage({ type: 'tabs', windows: snapshotOf(windows, groups) })
  } catch {
    // The port closed meanwhile; connecting again reports the tabs.
  }
}

/**
 * Opens a page as the last tab of a group, or in a new window in a new group, and tells sesh where. In the background
 * when asked: the tab is not selected, a new window is minimised, and nothing takes the keyboard.
 */
async function open(request) {
  const key = opens.start(request.requestId)
  try {
    let windowId
    let tabId
    let groupId
    if (request.groupId !== undefined) {
      groupId = request.groupId
      windowId = (await chrome.tabGroups.get(groupId)).windowId
      tabId = (await chrome.tabs.create({ windowId, url: request.url, active: !request.background })).id
      await chrome.tabs.group({ groupId, tabIds: [tabId] })
      if (!request.background) await chrome.windows.update(windowId, { focused: true })
    } else {
      const window = await chrome.windows.create(
        request.background ? { url: request.url, state: 'minimized' } : { url: request.url, focused: true },
      )
      windowId = window.id
      tabId = window.tabs[0].id
      groupId = await chrome.tabs.group({ tabIds: [tabId], createProperties: { windowId } })
      await chrome.tabGroups.update(groupId, request.group)
    }
    const made = request.groupId === undefined ? { windowId } : { tabId }
    if (opens.finish(key, made)) {
      port?.postMessage({ type: 'opened', requestId: request.requestId, windowId, tabId, groupId })
    } else await takeBack(made)
  } catch {
    opens.finish(key, undefined)
    port?.postMessage({ type: 'open-failed', requestId: request.requestId })
  }
  reportSoon()
}

/** Closes what an open sesh gave up on made: its new window, or its tab. */
async function takeBack(made) {
  try {
    if (made.windowId !== undefined) await chrome.windows.remove(made.windowId)
    else await chrome.tabs.remove(made.tabId)
  } catch {
    // Closed already.
  }
}

/** Puts a tab in a group sesh names, or in a new group in the tab's window, and tells sesh which group. */
async function groupTab(request) {
  try {
    let groupId
    if (request.groupId !== undefined) {
      groupId = await chrome.tabs.group({ groupId: request.groupId, tabIds: [request.tabId] })
    } else {
      const { windowId } = await chrome.tabs.get(request.tabId)
      groupId = await chrome.tabs.group({ tabIds: [request.tabId], createProperties: { windowId } })
      try {
        await chrome.tabGroups.update(groupId, request.group)
      } catch (error) {
        // An unnamed group would be no sesh's, so the tab goes back out of it.
        await chrome.tabs.ungroup(request.tabId).catch(() => undefined)
        throw error
      }
    }
    port?.postMessage({ type: 'grouped', requestId: request.requestId, groupId })
  } catch {
    port?.postMessage({ type: 'group-failed', requestId: request.requestId })
  }
  reportSoon()
}

/** A tab on `url`: the recently closed one with its history where `sessionId` names it, else a new one. */
async function tabOn({ url, sessionId }, windowId) {
  if (sessionId !== undefined) {
    try {
      const restored = await chrome.sessions.restore(sessionId)
      if (restored?.tab?.id !== undefined) return { tabId: restored.tab.id }
      // A whole window came back: its tab on the address is taken, and the rest of the window goes.
      const tabs = restored?.window?.tabs ?? []
      const tab = tabs.find((candidate) => candidate.url === url) ?? tabs[0]
      if (tab?.id !== undefined) return { tabId: tab.id, leftover: restored.window.id }
    } catch {
      // No longer restorable: a new tab instead.
    }
  }
  const made = windowId === undefined ? undefined : await chrome.tabs.create({ windowId, url, active: false })
  return { tabId: made?.id }
}

/** Closes a window a restore brought back beside the tab it wanted. */
async function closeLeftover(windowId) {
  if (windowId !== undefined) await chrome.windows.remove(windowId).catch(() => undefined)
}

/** Brings a sesh's group back in a new window, its tabs in order, and tells sesh where. */
async function restoreGroup(request) {
  const key = opens.start(request.requestId)
  const made = { tabIds: [] }
  try {
    const plan = restorePlan(request.urls, await chrome.sessions.getRecentlyClosed({}), request.closedAfter)
    const [first, ...rest] = plan
    const firstTab = first.sessionId === undefined ? {} : await tabOn(first, undefined)
    const window = await chrome.windows.create(
      firstTab.tabId === undefined ? { url: first.url, focused: false } : { tabId: firstTab.tabId, focused: false },
    )
    made.windowId = window.id
    made.tabIds.push(firstTab.tabId ?? window.tabs[0].id)
    await closeLeftover(firstTab.leftover)
    for (const step of rest) {
      const { tabId, leftover } = await tabOn(step, window.id)
      if (tabId === undefined) continue
      await chrome.tabs.move(tabId, { windowId: window.id, index: -1 })
      made.tabIds.push(tabId)
      await closeLeftover(leftover)
    }
    const groupId = await chrome.tabs.group({ tabIds: made.tabIds, createProperties: { windowId: window.id } })
    await chrome.tabGroups.update(groupId, request.group)
    if (opens.finish(key, { windowId: window.id })) {
      port?.postMessage({ type: 'restored', requestId: request.requestId, windowId: window.id, groupId })
    } else await takeBack({ windowId: window.id })
  } catch {
    opens.finish(key, undefined)
    // A half-made window would be no sesh's: it goes.
    await closeLeftover(made.windowId)
    port?.postMessage({ type: 'restore-failed', requestId: request.requestId })
  }
  reportSoon()
}

/** Shows Move to sesh with these seshes on web pages' right-click menu, or no menu for none. */
function showMenu(seshes) {
  menuQueue = menuQueue.then(async () => {
    try {
      await chrome.contextMenus.removeAll()
      for (const item of menuItemsOf(seshes)) chrome.contextMenus.create(item, () => void chrome.runtime.lastError)
    } catch {
      // The menu stays as it was until the next list.
    }
  })
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const seshId = seshOfMenuItem(info.menuItemId)
  if (seshId !== undefined && tab?.id !== undefined && tab.id >= 0) {
    port?.postMessage({ type: 'move-tab', tabId: tab.id, seshId })
  }
})

async function onMessage(message) {
  const request = requestOf(message)
  const failure = request ? undefined : failureOf(message)
  if (failure) port?.postMessage(failure)
  try {
    if (request?.type === 'sync') {
      await hello()
      reportSoon()
    } else if (request?.type === 'open') await open(request)
    else if (request?.type === 'cancel-open') {
      const made = opens.cancel(request.requestId)
      if (made) await takeBack(made)
    } else if (request?.type === 'show-tab') {
      const tab = await chrome.tabs.update(request.tabId, { active: true })
      if (tab) await chrome.windows.update(tab.windowId, { focused: true })
    } else if (request?.type === 'close-tab') await chrome.tabs.remove(request.tabId)
    else if (request?.type === 'update-group') {
      await chrome.tabGroups.update(request.groupId, { title: request.title, color: request.color })
    } else if (request?.type === 'collapse-group') {
      await chrome.tabGroups.update(request.groupId, { collapsed: request.collapsed })
    } else if (request?.type === 'group-tab') await groupTab(request)
    else if (request?.type === 'seshes') showMenu(request.seshes)
    else if (request?.type === 'restore-group') await restoreGroup(request)
  } catch {
    // The tab or group closed meanwhile; the next report says so.
  }
}

/** Any change to tabs, groups or windows: connect when not connected, and report the tabs again. */
function changed() {
  connect()
  reportSoon()
}

chrome.tabs.onCreated.addListener(changed)
chrome.tabs.onRemoved.addListener(changed)
chrome.tabs.onUpdated.addListener((_tabId, change) => {
  if (change.title !== undefined || change.url !== undefined || change.groupId !== undefined) changed()
})
chrome.tabs.onActivated.addListener(changed)
chrome.tabs.onMoved.addListener(changed)
chrome.tabs.onAttached.addListener(changed)
chrome.tabs.onDetached.addListener(changed)
chrome.tabs.onReplaced.addListener(changed)
chrome.tabGroups.onCreated.addListener(changed)
chrome.tabGroups.onUpdated.addListener(changed)
chrome.tabGroups.onRemoved.addListener(changed)
chrome.tabGroups.onMoved.addListener(changed)
chrome.windows.onCreated.addListener(changed)
chrome.windows.onRemoved.addListener(changed)
chrome.windows.onFocusChanged.addListener(changed)
chrome.runtime.onStartup.addListener(connect)
chrome.runtime.onInstalled.addListener(connect)
connect()
