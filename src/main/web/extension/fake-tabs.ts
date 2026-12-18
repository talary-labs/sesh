import { EventEmitter } from 'node:events'
import type { ExtensionBrowser, ExtensionTab, GroupColour, GroupToRestore, MenuSesh } from './protocol'
import type {
  BrowserTabs,
  BrowserTabsEvents,
  GroupPlace,
  OpenFailure,
  OpenPlace,
  OpenedTab,
  ReportedWindow,
  RestoredGroup,
} from './tabs-server'

/** What sesh asked the extension stood in for here. */
export type SentRequest =
  | ['show' | 'close', windowKey: string, tabId: number]
  | ['open', url: string, place: OpenPlace, background?: true]
  | ['update-group', groupKey: string, title: string, color: GroupColour]
  | ['collapse', groupKey: string, collapsed: boolean]
  | ['group-tab', windowKey: string, tabId: number, place: GroupPlace]
  | ['restore-group', browser: ExtensionBrowser, request: GroupToRestore]
  | ['take-back', windowKey: string]

/** What sesh's browser extension reports, set by each unit test, with the requests sesh sent it. */
export class FakeBrowserTabs extends EventEmitter<BrowserTabsEvents> implements BrowserTabs {
  reported: ReportedWindow[] = []
  readonly sent: SentRequest[] = []
  /** What the next open resolves to; undefined stands for the extension failing. */
  nextOpen?: OpenedTab
  /** What the opens after the next resolve to, in turn, once `nextOpen` is used. */
  laterOpens: (OpenedTab | undefined)[] = []
  /** Runs as the extension opens a page, such as the browser listing the new window. */
  onOpen?: () => void
  /** The group key the next group-tab resolves to; undefined stands for the extension failing. */
  nextGroup?: string
  /** What the next group restore resolves to; undefined stands for the extension failing. */
  nextRestore?: RestoredGroup
  /** The open seshes as sesh last listed them for the menu. */
  seshes?: MenuSesh[]

  connectedBrowsers(): ExtensionBrowser[] {
    return [...new Set(this.reported.map(({ browser }) => browser))]
  }

  /** Whether the extension is one that opens pages in the background, as each unit test sets it. */
  backgroundOpens = true

  opensInBackground(): boolean {
    return this.reported.length > 0 && this.backgroundOpens
  }

  windows(): ReportedWindow[] {
    return this.reported
  }

  /** The instances whose report left something out, as each unit test sets them. */
  readonly skipping = new Set<string>()

  incomplete(): Set<string> {
    return this.skipping
  }

  report(windows: ReportedWindow[]): void {
    this.reported = windows
    this.emit('changed')
  }

  showTab(windowKey: string, tabId: number): void {
    this.sent.push(['show', windowKey, tabId])
  }

  closeTab(windowKey: string, tabId: number): void {
    this.sent.push(['close', windowKey, tabId])
  }

  open(url: string, place: OpenPlace, background = false): Promise<OpenedTab | OpenFailure> {
    this.sent.push(background ? ['open', url, place, true] : ['open', url, place])
    this.onOpen?.()
    const opened = this.nextOpen
    if (this.laterOpens.length > 0) this.nextOpen = this.laterOpens.shift()
    return Promise.resolve(opened ?? { failed: 'the extension answered open-failed' })
  }

  updateGroup(groupKey: string, title: string, color: GroupColour): void {
    this.sent.push(['update-group', groupKey, title, color])
  }

  collapseGroup(groupKey: string, collapsed: boolean): void {
    this.sent.push(['collapse', groupKey, collapsed])
  }

  groupTab(windowKey: string, tabId: number, place: GroupPlace): Promise<string | undefined> {
    this.sent.push(['group-tab', windowKey, tabId, place])
    return Promise.resolve(this.nextGroup)
  }

  restoreGroup(browser: ExtensionBrowser, request: GroupToRestore): Promise<RestoredGroup | undefined> {
    this.sent.push(['restore-group', browser, request])
    this.onOpen?.()
    return Promise.resolve(this.nextRestore)
  }

  takeBack(restored: RestoredGroup): void {
    this.sent.push(['take-back', restored.windowKey])
  }

  setSeshes(seshes: MenuSesh[]): void {
    this.seshes = seshes
  }
}

/**
 * A reported Edge window: `tabs` as [title, group id] pairs, addressed after their titles, the first selected, and a
 * group of each id of 0 or more (less is no group), titled `groupTitles[id]` when given.
 */
export function reportedWindow(
  id: number,
  tabs: [title: string, groupId: number][],
  groupTitles: Record<number, string> = {},
  browser: ExtensionBrowser = 'edge',
): ReportedWindow {
  const groupIds = [...new Set(tabs.map(([, groupId]) => groupId).filter((groupId) => groupId >= 0))]
  return {
    key: `${browser}:${id}`,
    id,
    browser,
    focused: false,
    tabs: tabs.map(([title, groupId], index): ExtensionTab => ({
      id: id * 100 + index,
      title,
      url: `https://${title}/`,
      active: index === 0,
      groupId,
    })),
    groups: groupIds.map((groupId) => ({
      id: groupId,
      title: groupTitles[groupId] ?? '',
      color: 'grey',
      collapsed: false,
    })),
  }
}
