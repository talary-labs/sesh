import { BROWSERS, type BrowserId } from './browsers'

/** A web window a sesh owns, as the renderer sees it. */
export interface WebWindow {
  /** sesh's own id for the window. */
  id: string
  seshId: string
  /** The window's title without its browser's ending, once it has one. */
  title?: string
  /** The address the window was opened on. */
  address: string
  browser: BrowserId
  /** When it opened, in milliseconds since 1970; kept across restarts, so the tab bar keeps its order. */
  openedAt: number
  /** Its browser tabs in the browser's order, while sesh's browser extension reports them. */
  tabs?: BrowserTab[]
}

/** One tab of a web window, as sesh's browser extension reports it. */
export interface BrowserTab {
  /** The browser's own id for the tab. */
  id: number
  title: string
  address: string
  /** Whether it is the tab its window shows. */
  selected: boolean
}

export type OpenWebProblem =
  | { kind: 'not-a-web-address'; message: string }
  | { kind: 'browser-not-found'; message: string }
  | { kind: 'browser-did-not-open'; message: string }

/** What came of opening a web page for a sesh. */
export type OpenWebResult = { outcome: 'opened'; window: WebWindow } | { outcome: 'problem'; problem: OpenWebProblem }

/**
 * What came of closing a web window from its tab: its browser window closed, only the page's browser tab closed, nothing
 * closed because that tab could not be told apart, or the tab was only taken out where sesh cannot see browser windows.
 */
export type CloseWebOutcome = 'window-closed' | 'tab-closed' | 'left-open' | 'removed'

/** What a web window's tag shows: its sesh's name, in its sesh's colour. */
export interface TagState {
  name: string
  /** Index into `SESH_COLOURS`. */
  colour: number
}

/** The query key that makes a renderer window show a web window's tag. */
export const TAG_QUERY_KEY = 'tag'

/**
 * The title of a browser window without the browser's own ending, and without the profile name the browser writes next
 * to it when that name is one of `profileNames`.
 */
export function browserWindowTitle(raw: string, browser: BrowserId, profileNames: readonly string[] = []): string {
  const ending = BROWSERS[browser].titleEnding
  const profileSuffix = (name: string): string => ` - ${name}`
  // Some browsers write the profile after their own name rather than before it.
  const after = profileNames.find(
    (name) => name && raw.endsWith(profileSuffix(name)) && ending.test(raw.slice(0, -profileSuffix(name).length)),
  )
  const withProfileBefore = after ? raw.slice(0, -profileSuffix(after).length) : raw
  const withoutBrowser = withProfileBefore.replace(ending, '')
  if (withoutBrowser === withProfileBefore) return raw.trim()
  if (after) return withoutBrowser.trim()
  const before = profileNames.find((name) => name && withoutBrowser.endsWith(profileSuffix(name)))
  return (before ? withoutBrowser.slice(0, -profileSuffix(before).length) : withoutBrowser).trim()
}
