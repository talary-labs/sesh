import { screen, type BrowserWindow } from 'electron'
import { FLOAT_QUERY_KEY } from '../../shared/floating'
import type { Screens } from './floating-windows'
import { placeExactly, type Rect } from './placement'
import { createRendererWindow } from './renderer-window'

/** Opens a window showing only one tab. Its title is set by sesh, not by the page. */
export function createFloatingWindow(tabId: string, bounds: Rect, title: string): BrowserWindow {
  const window = createRendererWindow({ ...bounds, minWidth: 320, minHeight: 200, title }, { [FLOAT_QUERY_KEY]: tabId })
  placeExactly(window, bounds)
  window.on('page-title-updated', (event) => event.preventDefault())
  return window
}

/** The screens Electron sees now. */
export const electronScreens: Screens = {
  workAreas: () => screen.getAllDisplays().map((display) => display.workArea),
  primaryWorkArea: () => screen.getPrimaryDisplay().workArea,
  workAreaMatching: (bounds) => screen.getDisplayMatching(bounds).workArea,
}

/** Calls `listener` when a screen is removed or its size or position changes. */
export function onScreensChanged(listener: () => void): void {
  screen.on('display-removed', listener)
  screen.on('display-metrics-changed', listener)
}
