import { contextBridge, ipcRenderer, webUtils, type IpcRendererEvent } from 'electron'
import type {
  EventChannels,
  InvokeArgs,
  InvokeChannel,
  InvokeResult,
  SendChannels,
  SeshApi,
  Unsubscribe,
} from '../shared/ipc'

function invoke<C extends InvokeChannel>(channel: C, ...args: InvokeArgs<C>): Promise<InvokeResult<C>> {
  return ipcRenderer.invoke(channel, ...args) as Promise<InvokeResult<C>>
}

function send<C extends keyof SendChannels>(channel: C, ...args: SendChannels[C]): void {
  ipcRenderer.send(channel, ...args)
}

function on<C extends keyof EventChannels>(channel: C, listener: (...args: EventChannels[C]) => void): Unsubscribe {
  const wrapped = (_event: IpcRendererEvent, ...args: unknown[]): void => listener(...(args as EventChannels[C]))
  ipcRenderer.on(channel, wrapped)
  return () => ipcRenderer.removeListener(channel, wrapped)
}

const api: SeshApi = {
  seshes: {
    list: () => invoke('seshes:list'),
    onMemory: (listener) => on('seshes:memory', listener),
    pickFolder: () => invoke('seshes:pick-folder'),
    start: (folder) => invoke('seshes:start', folder),
    close: (seshId) => invoke('seshes:close', seshId),
    reopen: (seshId, force) => invoke('seshes:reopen', seshId, force),
    adopt: (conversationId, force) => invoke('seshes:adopt', conversationId, force),
    focus: (seshId, takeKeyboard) => invoke('seshes:focus', seshId, takeKeyboard),
    shows: (seshId) => invoke('seshes:shows', seshId),
    setKeepAwake: (seshId, keepAwake) => invoke('seshes:set-keep-awake', seshId, keepAwake),
    endWait: (seshId) => invoke('seshes:end-wait', seshId),
    showTab: (tabId) => invoke('seshes:show-tab', tabId),
    busyTerminals: (seshId) => invoke('seshes:busy-terminals', seshId),
    shown: () => invoke('seshes:shown'),
    retry: (seshId) => invoke('seshes:retry', seshId),
    resume: (seshId) => invoke('seshes:resume', seshId),
    onChanged: (listener) => on('seshes:changed', listener),
    onShowRequested: (listener) => on('seshes:show-requested', listener),
  },
  splits: {
    list: () => invoke('splits:list'),
    join: (seshId, targetSeshId, place) => invoke('splits:join', seshId, targetSeshId, place),
    swap: (seshId, otherSeshId) => invoke('splits:swap', seshId, otherSeshId),
    leave: (seshId) => invoke('splits:leave', seshId),
    setMaximised: (seshId, maximised) => invoke('splits:set-maximised', seshId, maximised),
    float: (splitId, shownSeshId) => invoke('splits:float', splitId, shownSeshId),
    dock: (splitId) => invoke('splits:dock', splitId),
    floating: () => invoke('splits:floating'),
    setDrag: (drag) => invoke('splits:set-drag', drag),
    onFloatingChanged: (listener) => on('splits:floating-changed', listener),
    onDrag: (listener) => on('splits:drag', listener),
    setLayout: (splitId, layout) => invoke('splits:set-layout', splitId, layout),
    setShares: (splitId, rowShares, columnShares) => invoke('splits:set-shares', splitId, rowShares, columnShares),
    onChanged: (listener) => on('splits:changed', listener),
  },
  floating: {
    toggle: (tabId) => invoke('floating:toggle', tabId),
    dock: (tabId) => invoke('floating:dock', tabId),
    list: () => invoke('floating:list'),
    onChanged: (listener) => on('floating:changed', listener),
  },
  list: {
    entries: () => invoke('list:entries'),
    onChanged: (listener) => on('list:changed', listener),
    layout: () => invoke('list:layout'),
    updateLayout: (patch) => invoke('list:update-layout', patch),
    onLayoutChanged: (listener) => on('list:layout-changed', listener),
  },
  pins: {
    list: () => invoke('pins:list'),
    pickFolder: () => invoke('pins:pick-folder'),
    add: (folder) => invoke('pins:add', folder),
    remove: (folder) => invoke('pins:remove', folder),
    move: (folder, toIndex) => invoke('pins:move', folder, toIndex),
    addConversation: (conversationId, folder) => invoke('pins:add-conversation', conversationId, folder),
    removeConversation: (conversationId) => invoke('pins:remove-conversation', conversationId),
    onChanged: (listener) => on('pins:changed', listener),
  },
  terminal: {
    attach: (tabId) => invoke('terminal:attach', tabId),
    snapshot: (tabId) => invoke('terminal:snapshot', tabId),
    detach: (viewId) => send('terminal:detach', viewId),
    input: (viewId, data) => send('terminal:input', viewId, data),
    resize: (viewId, cols, rows) => send('terminal:resize', viewId, cols, rows),
    showContextMenu: (hasSelection) => invoke('terminal:context-menu', hasSelection),
    paste: () => invoke('terminal:paste'),
    openLink: (tabId, url) => invoke('terminal:open-link', tabId, url),
    onOutput: (listener) => on('terminal:output', listener),
    onFocus: (listener) => on('terminal:focus', listener),
  },
  terminals: {
    open: (seshId, shellId) => invoke('terminals:open', seshId, shellId),
    close: (tabId) => invoke('terminals:close', tabId),
    busy: (tabId) => invoke('terminals:busy', tabId),
    shells: () => invoke('terminals:shells'),
  },
  markdown: {
    pickAndOpen: (seshId) => invoke('markdown:pick-and-open', seshId),
    open: (seshId, filePath) => invoke('markdown:open', seshId, filePath),
    close: (tabId) => invoke('markdown:close', tabId),
    read: (tabId) => invoke('markdown:read', tabId),
    showInFolder: (tabId) => invoke('markdown:show-in-folder', tabId),
    onChanged: (listener) => on('markdown:changed', listener),
  },
  settings: {
    get: () => invoke('settings:get'),
    update: (patch) => invoke('settings:update', patch),
    zoom: (step) => invoke('settings:zoom', step),
    onChanged: (listener) => on('settings:changed', listener),
  },
  extension: {
    status: () => invoke('extension:status'),
    openFolder: () => invoke('extension:open-folder'),
    onChanged: (listener) => on('extension:changed', listener),
  },
  web: {
    open: (seshId, text) => invoke('web:open', seshId, text),
    list: () => invoke('web:list'),
    browsers: () => invoke('web:browsers'),
    bringForward: (windowId) => invoke('web:bring-forward', windowId),
    showTab: (windowId, tabId) => invoke('web:show-tab', windowId, tabId),
    closeTab: (windowId, tabId) => invoke('web:close-tab', windowId, tabId),
    close: (windowId) => invoke('web:close', windowId),
    testClose: (windowId) => invoke('web:test-close', windowId),
    testAddTab: (windowId, name) => invoke('web:test-add-tab', windowId, name),
    testOpenWindow: (site) => invoke('web:test-open-window', site),
    testRetitle: (windowId, title) => invoke('web:test-retitle', windowId, title),
    testQuitEdge: () => invoke('web:test-quit-edge'),
    onChanged: (listener) => on('web:changed', listener),
  },
  agentRequests: {
    list: () => invoke('agent-requests:list'),
    open: (requestId) => invoke('agent-requests:open', requestId),
    dismiss: (requestId) => invoke('agent-requests:dismiss', requestId),
    testOpenedOutside: () => invoke('agent-requests:test-opened-outside'),
    onChanged: (listener) => on('agent-requests:changed', listener),
  },
  pages: {
    list: (seshId) => invoke('pages:list', seshId),
    pin: (pin, pinned) => invoke('pages:pin', pin, pinned),
    open: (seshId, address) => invoke('pages:open', seshId, address),
    onPinsChanged: (listener) => on('pages:pins-changed', listener),
  },
  bookmarks: {
    list: () => invoke('bookmarks:list'),
    overview: () => invoke('bookmarks:overview'),
    forSesh: (seshId) => invoke('bookmarks:for-sesh', seshId),
    save: (draft) => invoke('bookmarks:save', draft),
    delete: (id) => invoke('bookmarks:delete', id),
    open: (seshId, ref, values) => invoke('bookmarks:open', seshId, ref, values),
    copy: (name, address, tags) => invoke('bookmarks:copy', name, address, tags),
    pickFolder: () => invoke('bookmarks:pick-folder'),
    onChanged: (listener) => on('bookmarks:changed', listener),
  },
  bookmarkSuggestions: {
    list: () => invoke('bookmark-suggestions:list'),
    answer: (id, answer) => invoke('bookmark-suggestions:answer', id, answer),
    onChanged: (listener) => on('bookmark-suggestions:changed', listener),
  },
  doNotDisturb: {
    state: () => invoke('do-not-disturb:state'),
    turnOn: (seshId, duration) => invoke('do-not-disturb:turn-on', seshId, duration),
    turnOff: (seshId) => invoke('do-not-disturb:turn-off', seshId),
    takeEnded: () => invoke('do-not-disturb:take-ended'),
    onChanged: (listener) => on('do-not-disturb:changed', listener),
    onEnded: (listener) => on('do-not-disturb:ended', listener),
  },
  notifications: {
    list: () => invoke('notifications:list'),
    markRead: (id) => invoke('notifications:mark-read', id),
    markDone: (id) => invoke('notifications:mark-done', id),
    markAllDone: (seshId) => invoke('notifications:mark-all-done', seshId),
    clearDone: (seshId) => invoke('notifications:clear-done', seshId),
    testShown: () => invoke('notifications:test-shown'),
    testClick: (index) => invoke('notifications:test-click', index),
    onChanged: (listener) => on('notifications:changed', listener),
  },
  tag: {
    state: (windowId) => invoke('tag:state', windowId),
    onChanged: (listener) => on('tag:changed', listener),
  },
  clipboard: {
    writeText: (text) => invoke('clipboard:write-text', text),
  },
  openFolder: (folder) => invoke('shell:open-folder', folder),
  platform: process.platform,
  pathForFile: (file) => webUtils.getPathForFile(file),
  whatsNew: {
    hasNew: () => invoke('whats-new:has-new'),
    open: () => invoke('whats-new:open'),
    page: (version, file) => invoke('whats-new:page', version, file),
    seen: (version, file) => invoke('whats-new:seen', version, file),
    openLink: (address) => invoke('whats-new:open-link', address),
    onChanged: (listener) => on('whats-new:changed', listener),
  },
  app: {
    notices: () => invoke('app:notices'),
    onNotice: (listener) => on('app:notice', listener),
    quit: () => invoke('app:quit'),
    answerClose: (answer, remember) => invoke('app:close-answer', answer, remember),
    onCloseRequested: (listener) => on('app:close-requested', listener),
    restartHost: () => invoke('app:restart-host'),
    onUpdateWaiting: (listener) => on('app:update-waiting', listener),
  },
}

contextBridge.exposeInMainWorld('sesh', api)
