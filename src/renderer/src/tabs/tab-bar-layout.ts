import { BROWSERS } from '../../../shared/browsers'
import type { TabItem } from './tab-list'

/** How many tabs of one kind it takes to fold them into a chip. */
const FOLD_FROM = 3

/** One entry of the tab bar: a tab, or a chip holding several tabs of one kind. */
export type BarEntry =
  | { kind: 'tab'; tab: TabItem }
  | {
      kind: 'chip'
      /** Stable while the chip's kind stays folded, such as `terminal` or `window:<web window id>`. */
      key: string
      /** The kind of the tabs it holds, for its icon. */
      tabKind: TabItem['kind']
      name: string
      tabs: TabItem[]
    }

/** Smallest width of a tab's own button: its icon and the start of its name. */
const TAB_BUTTON_MIN_WIDTH = 64
/** Width of a float or close button on a tab, with its margin. */
const SMALL_BUTTON_WIDTH = 24
/** What a tab adds around its buttons: its border and the wider margin of its last button. */
const TAB_EDGE_WIDTH = 3
/** Smallest width of a chip: its icon, the start of its name, its count and its arrow. */
export const CHIP_MIN_WIDTH = 96
/** Width the more button takes at the end of the bar. */
export const MORE_WIDTH = 104

/** The site of a web address, without a leading "www.", or the address itself when it has none. */
export function siteOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, '') || address
  } catch {
    return address
  }
}

/**
 * The chip name of each browser window the extension reports tabs of: "Web" when there is one, else its browser, and
 * "<browser> window <n>" for the second and later windows of one browser.
 */
function windowNames(tabs: readonly TabItem[]): Map<string, string> {
  const windows = [
    ...new Map(
      tabs.flatMap((tab) => (tab.kind === 'web' && tab.browserTab ? [[tab.window.id, tab.window]] : [])),
    ).values(),
  ]
  const names = new Map<string, string>()
  const seen = new Map<string, number>()
  for (const window of windows) {
    const browser = BROWSERS[window.browser].shortName
    const number = (seen.get(window.browser) ?? 0) + 1
    seen.set(window.browser, number)
    names.set(window.id, windows.length === 1 ? 'Web' : number === 1 ? browser : `${browser} window ${number}`)
  }
  return names
}

/** Which chip a tab folds into once its kind piles up; the conversation never folds. */
function foldKey(tab: TabItem, windows: ReadonlyMap<string, string>): { key: string; name: string } | undefined {
  switch (tab.kind) {
    case 'conversation':
      return undefined
    case 'terminal':
      return { key: 'terminal', name: 'Terminals' }
    case 'markdown':
      return { key: 'markdown', name: 'Markdown' }
    case 'web':
      // A window the extension reports is one browser window of the sesh; any other window is one page, so by site.
      return tab.browserTab
        ? { key: `window:${tab.window.id}`, name: windows.get(tab.window.id) ?? 'Web' }
        : { key: `site:${siteOf(tab.window.address)}`, name: siteOf(tab.window.address) }
  }
}

/**
 * The tab bar's entries for a sesh's tabs: each kind with `FOLD_FROM` tabs or more becomes one chip in the place of its
 * first tab, and the shown tab, when folded, also shows as a tab right after its chip.
 */
export function foldTabs(tabs: readonly TabItem[], shownTabId: string): BarEntry[] {
  const windows = windowNames(tabs)
  const folds = new Map<string, { name: string; tabs: TabItem[] }>()
  for (const tab of tabs) {
    const fold = foldKey(tab, windows)
    if (!fold) continue
    const group = folds.get(fold.key) ?? { name: fold.name, tabs: [] }
    group.tabs.push(tab)
    folds.set(fold.key, group)
  }

  const entries: BarEntry[] = []
  const placed = new Set<string>()
  for (const tab of tabs) {
    const key = foldKey(tab, windows)?.key
    const group = key === undefined ? undefined : folds.get(key)
    if (key === undefined || !group || group.tabs.length < FOLD_FROM) {
      entries.push({ kind: 'tab', tab })
      continue
    }
    if (placed.has(key)) continue
    placed.add(key)
    entries.push({ kind: 'chip', key, tabKind: tab.kind, name: group.name, tabs: group.tabs })
    const shown = group.tabs.find(({ id }) => id === shownTabId)
    if (shown) entries.push({ kind: 'tab', tab: shown })
  }
  return entries
}

/** How many small buttons a tab has: a float button unless it is a web page, a close button unless the conversation. */
function smallButtonsOf(tab: TabItem): number {
  return (tab.kind === 'web' ? 0 : 1) + (tab.kind === 'conversation' ? 0 : 1)
}

/** The smallest width an entry takes in the bar. */
export function minWidthOf(entry: BarEntry): number {
  if (entry.kind === 'chip') return CHIP_MIN_WIDTH
  return TAB_BUTTON_MIN_WIDTH + SMALL_BUTTON_WIDTH * smallButtonsOf(entry.tab) + TAB_EDGE_WIDTH
}

/**
 * Which entries stay in the bar when `available` pixels hold them at their smallest `widths`: all of them when they
 * fit, otherwise the pinned ones and, in order, the others while they fit beside the more button. Returns the indexes
 * kept, in order; the pinned ones stay even when they alone overflow a very narrow bar.
 */
export function fitEntries(widths: readonly number[], available: number, pinned: (index: number) => boolean): number[] {
  const all = widths.map((_, index) => index)
  if (widths.reduce((sum, width) => sum + width, 0) <= available) return all
  let room = available - MORE_WIDTH - all.filter(pinned).reduce((sum, index) => sum + (widths[index] ?? 0), 0)
  const kept = new Set(all.filter(pinned))
  for (const index of all) {
    if (pinned(index)) continue
    const width = widths[index] ?? 0
    // Stop at the first that does not fit, so entries always hide from the end of the bar.
    if (width > room) break
    room -= width
    kept.add(index)
  }
  return all.filter((index) => kept.has(index))
}

/** The tabs a list of entries holds, chips opened out, each tab once. */
export function tabsOf(entries: readonly BarEntry[]): TabItem[] {
  const seen = new Set<string>()
  return entries
    .flatMap((entry) => (entry.kind === 'chip' ? entry.tabs : [entry.tab]))
    .filter(({ id }) => !seen.has(id) && Boolean(seen.add(id)))
}
