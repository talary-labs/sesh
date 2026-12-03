import { BrowserWindow } from 'electron'
import { TAG_QUERY_KEY } from '../../shared/web'
import { sendTo } from '../ipc/renderer-events'
import { loadRenderer, rendererWebPreferences } from '../windows/renderer-window'
import { TAG_HEIGHT, TAG_MAX_WIDTH } from './tag-bounds'
import type { TagWindow } from './web-windows'

const tagWindows = new WeakSet<BrowserWindow>()

/** Whether the window is a tag, which takes only its own state and none of the app's events. */
export function isTagWindow(window: BrowserWindow): boolean {
  return tagWindows.has(window)
}

/**
 * Opens the tag of a web window: a small see-through window that never takes the keyboard or a click, shows in no task
 * bar or Alt+Tab, and draws the sesh's name. The registry places it on its browser window.
 */
export function createTagWindow(windowId: string): TagWindow {
  const window = new BrowserWindow({
    width: TAG_MAX_WIDTH,
    height: TAG_HEIGHT,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    webPreferences: rendererWebPreferences,
  })
  tagWindows.add(window)
  window.setIgnoreMouseEvents(true)
  loadRenderer(window, { [TAG_QUERY_KEY]: windowId })
  // Windows closes an owned window with its owner, so the tag may be gone before sesh closes it.
  const live = (): boolean => !window.isDestroyed()
  return {
    handle: window.getNativeWindowHandle().readBigUInt64LE(0),
    show: () => {
      if (live()) window.showInactive()
    },
    setOpacity: (opacity) => {
      if (live()) window.setOpacity(opacity)
    },
    update: (state) => {
      if (live()) sendTo(window.webContents, 'tag:changed', state)
    },
    close: () => {
      if (live()) window.destroy()
    },
  }
}
