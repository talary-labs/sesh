import type { BrowserWindow } from 'electron'
import { createRendererWindow } from './renderer-window'

/** Creates sesh's main window, home of the session list and the shown sesh. */
export function createMainWindow(): BrowserWindow {
  return createRendererWindow({ width: 1200, height: 800, minWidth: 480, minHeight: 320, title: 'sesh' })
}
