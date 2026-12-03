import { BrowserWindow, shell, type BrowserWindowConstructorOptions } from 'electron'
import path from 'node:path'
import { APP_BACKGROUND } from '../../shared/terminal'

/**
 * Creates a window showing sesh's renderer, with `query` in its address. It only ever shows sesh itself: links go to
 * the user's browser. The window shows once it has drawn.
 */
export function createRendererWindow(
  options: BrowserWindowConstructorOptions,
  query: Record<string, string> = {},
): BrowserWindow {
  const window = new BrowserWindow({
    ...options,
    backgroundColor: APP_BACKGROUND,
    icon: APP_ICON,
    show: false,
    webPreferences: rendererWebPreferences,
  })
  window.once('ready-to-show', () => window.show())
  loadRenderer(window, query)
  return window
}

/** sesh's icon, for the title bar and the taskbar. */
const APP_ICON = path.join(__dirname, '../../resources/icon.ico')

/** The options every window showing sesh's renderer needs. */
export const rendererWebPreferences = {
  preload: path.join(__dirname, '../preload/index.js'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
}

/** Loads sesh's renderer into a window, with `query` in its address. Links go to the user's browser. */
export function loadRenderer(window: BrowserWindow, query: Record<string, string>): void {
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-navigate', (event) => event.preventDefault())

  const devServerUrl = process.env.ELECTRON_RENDERER_URL
  if (devServerUrl) {
    const url = new URL(devServerUrl)
    for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value)
    void window.loadURL(url.toString())
  } else {
    void window.loadFile(path.join(__dirname, '../renderer/index.html'), { query })
  }
}
