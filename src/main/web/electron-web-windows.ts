import { screen } from 'electron'
import type { SettingsStore } from '../settings/settings-store'
import type { BrowserWindowControl } from './browser-window-control'
import { appPath } from './app-paths'
import type { BrowserTabs } from './extension/tabs-server'
import { browserProfileNames, findBrowser } from './find-browser'
import { limitedBrowserWindowControl } from './limited-browser-window-control'
import { startDetached } from './start-detached'
import { createTagWindow } from './tag-window'
import { WebWindows, type PixelScreens } from './web-windows'
import { Win32BrowserWindowControl } from './win32-browser-window-control'

/** Electron reports screens in device-independent pixels; Windows places other apps' windows in screen pixels. */
const pixelScreens: PixelScreens = {
  workAreas: () => screen.getAllDisplays().map((display) => screen.dipToScreenRect(null, display.workArea)),
  primaryWorkArea: () => screen.dipToScreenRect(null, screen.getPrimaryDisplay().workArea),
}

/** The web windows registry with the real browsers: full control on Windows, opening and listing only elsewhere. */
export function createWebWindows(
  settings: Pick<SettingsStore, 'get'>,
  tabs?: BrowserTabs,
  warn?: (message: string) => void,
  notice?: (message: string) => void,
  control: BrowserWindowControl = process.platform === 'win32'
    ? new Win32BrowserWindowControl()
    : limitedBrowserWindowControl,
  doNotDisturb?: (seshId: string) => boolean,
): WebWindows {
  return new WebWindows({
    control,
    ...(doNotDisturb ? { doNotDisturb } : {}),
    findBrowser: (browser) =>
      findBrowser(browser, {
        platform: process.platform,
        env: process.env,
        ...(process.platform === 'win32' ? { appPath } : {}),
      }),
    chosenBrowser: () => settings.get().webBrowser,
    start: startDetached,
    stepBackOthers: () => settings.get().stepBackOtherWebWindows,
    screens: pixelScreens,
    pointer: () => screen.dipToScreenPoint(screen.getCursorScreenPoint()),
    createTag: createTagWindow,
    profileNames: (browser) => browserProfileNames(browser, process.env),
    ...(tabs ? { tabs } : {}),
    ...(warn ? { warn } : {}),
    ...(notice ? { notice } : {}),
  })
}
