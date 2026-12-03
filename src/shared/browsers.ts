/** The browsers sesh can open web pages in: Edge and the other Chromium browsers. */
export type BrowserId = 'edge' | 'chrome' | 'brave' | 'vivaldi' | 'opera'

/** Every browser, Edge first as the default and the fallback. */
export const BROWSER_IDS: readonly BrowserId[] = ['edge', 'chrome', 'brave', 'vivaldi', 'opera']

export const DEFAULT_BROWSER: BrowserId = 'edge'

export interface BrowserInfo {
  name: string
  /** Shown where space is tight. */
  shortName: string
  /** Where to get it, said when it is not found. */
  download: string
  /** What the browser writes at the end of each window title. */
  titleEnding: RegExp
  /** Other names the agent may use for it, lower case. */
  aliases: readonly string[]
}

export const BROWSERS: Readonly<Record<BrowserId, BrowserInfo>> = {
  edge: {
    name: 'Microsoft Edge',
    shortName: 'Edge',
    download: 'https://www.microsoft.com/edge/download',
    // Edge sometimes puts a zero-width space inside its name.
    titleEnding: /\s+-\s+Microsoft\u200b?\s*Edge$/,
    aliases: ['msedge', 'microsoft-edge', 'microsoft edge'],
  },
  chrome: {
    name: 'Google Chrome',
    shortName: 'Chrome',
    download: 'https://www.google.com/chrome/',
    titleEnding: /\s+-\s+Google Chrome$/,
    aliases: ['google-chrome', 'google chrome'],
  },
  brave: {
    name: 'Brave',
    shortName: 'Brave',
    download: 'https://brave.com/download/',
    titleEnding: /\s+-\s+Brave$/,
    aliases: ['brave-browser'],
  },
  vivaldi: {
    name: 'Vivaldi',
    shortName: 'Vivaldi',
    download: 'https://vivaldi.com/download/',
    titleEnding: /\s+-\s+Vivaldi$/,
    aliases: [],
  },
  opera: {
    name: 'Opera',
    shortName: 'Opera',
    download: 'https://www.opera.com/download',
    titleEnding: /\s+-\s+Opera$/,
    aliases: [],
  },
}

/** A browser found on this computer, as Settings lists it. */
export interface InstalledBrowser {
  id: BrowserId
  name: string
}

export function isBrowserId(value: unknown): value is BrowserId {
  return BROWSER_IDS.includes(value as BrowserId)
}

/**
 * The browser pages open in when none is asked for: the one chosen in Settings when it is installed, else Edge, else
 * the first installed. Undefined when no supported browser is installed.
 */
export function effectiveBrowser(chosen: BrowserId, installed: readonly BrowserId[]): BrowserId | undefined {
  if (installed.includes(chosen)) return chosen
  if (installed.includes(DEFAULT_BROWSER)) return DEFAULT_BROWSER
  return BROWSER_IDS.find((id) => installed.includes(id))
}

/** The browser a name the agent gave means, matched without case on ids and aliases; undefined when none. */
export function browserByName(name: string): BrowserId | undefined {
  const wanted = name.trim().toLowerCase()
  return BROWSER_IDS.find((id) => id === wanted || BROWSERS[id].aliases.includes(wanted))
}
