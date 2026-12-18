import { existsSync } from 'node:fs'
import { BROWSERS, BROWSER_IDS, isBrowserId, type BrowserId } from '../../shared/browsers'
import type { SettingsStore } from '../settings/settings-store'
import type { BrowserTabs } from './extension/tabs-server'
import { FakeBrowserWindowControl } from './fake-browser-window-control'
import { WebWindows } from './web-windows'

const SCREEN = { x: 0, y: 0, width: 1920, height: 1080 }

/**
 * The web windows registry with browsers in memory, for the end-to-end tests (`SESH_FAKE_EDGE=1`). The browsers in
 * `SESH_FAKE_BROWSERS` (default `edge`) are installed, and each opens windows titled with the address's host. Nothing
 * real is opened, moved or tagged. With `file`, the windows outlive sesh, as real browsers' windows do.
 */
export function createFakeWebWindows(
  settings: Pick<SettingsStore, 'get'>,
  file?: string,
  tabs?: BrowserTabs,
  warn?: (message: string) => void,
  notice?: (message: string) => void,
  doNotDisturb?: (seshId: string) => boolean,
): {
  web: WebWindows
  edge: FakeBrowserWindowControl
  openedOutside: string[]
  openOutside: (address: string) => Promise<void>
} {
  const edge = new FakeBrowserWindowControl(true, file)
  const openedOutside: string[] = []
  let nextTag = 1n
  const web = new WebWindows({
    ...(warn ? { warn } : {}),
    ...(notice ? { notice } : {}),
    ...(doNotDisturb ? { doNotDisturb } : {}),
    control: edge,
    findBrowser: (browser) => {
      if (!fakeBrowsers(process.env).includes(browser)) return undefined
      // SESH_EDGE_PATH to a missing file stands for Edge not being installed.
      const override = browser === 'edge' ? process.env.SESH_EDGE_PATH : undefined
      if (!override) return `fake-${browser}`
      return existsSync(override) ? override : undefined
    },
    chosenBrowser: () => settings.get().webBrowser,
    start: (_program, args, browser) => {
      const address = args.at(-1) ?? ''
      edge.openWindow(fakeTitle(new URL(address).hostname, browser), undefined, fakePid(browser), browser)
      return Promise.resolve()
    },
    stepBackOthers: () => settings.get().stepBackOtherWebWindows,
    screens: { workAreas: () => [SCREEN], primaryWorkArea: () => SCREEN },
    pointer: () => ({ x: -1, y: -1 }),
    createTag: () => ({
      handle: nextTag++,
      show: () => undefined,
      setOpacity: () => undefined,
      update: () => undefined,
      close: () => undefined,
    }),
    profileNames: () => [],
    ...(tabs ? { tabs } : {}),
    // The fake opens and closes windows at once, so the tests need not wait as long as for a real browser.
    openPollMs: 25,
    checkEveryMs: 300,
  })
  const openOutside = (address: string): Promise<void> => {
    openedOutside.push(address)
    return Promise.resolve()
  }
  return { web, edge, openedOutside, openOutside }
}

/** The browsers the fake has installed. */
function fakeBrowsers(env: NodeJS.ProcessEnv): BrowserId[] {
  const named = (env.SESH_FAKE_BROWSERS ?? 'edge').split(',').map((name) => name.trim())
  return named.filter(isBrowserId)
}

/** Each fake browser runs as its own process, Edge as process 1. */
export function fakePid(browser: BrowserId): number {
  return BROWSER_IDS.indexOf(browser) + 1
}

/** A window title as the browser writes it. */
export function fakeTitle(page: string, browser: BrowserId): string {
  return browser === 'edge' ? `${page} - Microsoft\u200b Edge` : `${page} - ${BROWSERS[browser].name}`
}
