import { SESH_COLOURS } from '../../../shared/sesh-colours'
import type { BrowserTab } from '../../../shared/web'
import { MAX_URL_LENGTH, NO_GROUP, type GroupColour } from './protocol'
import { keyOf, splitKey, type BrowserTabs, type ReportedWindow } from './tabs-server'

/** The browser group colour nearest each sesh colour, by the sesh colour's name. */
const NEAREST: Record<string, GroupColour> = {
  blue: 'blue',
  orange: 'orange',
  green: 'green',
  pink: 'pink',
  yellow: 'yellow',
  purple: 'purple',
  teal: 'cyan',
  red: 'red',
  lime: 'green',
  brown: 'orange',
}

/** How long sesh keeps the groups of a browser profile run the extension no longer reports, such as a closed browser. */
export const FORGET_AFTER_MS = 60 * 60 * 1000

/** The tab group colour for a sesh colour (an index into `SESH_COLOURS`). */
export function groupColourOf(colour: number): GroupColour {
  return NEAREST[SESH_COLOURS[colour]?.name ?? ''] ?? 'grey'
}

/** The key of a group of a reported window. */
function groupKeyIn(window: ReportedWindow, groupId: number): string {
  return keyOf(splitKey(window.key).instance, groupId)
}

/** The tabs of a reported window that are in groups `ownerOf` gives to `seshId`, in the browser's order. */
function seshTabsIn(
  window: ReportedWindow,
  seshId: string,
  ownerOf: (groupKey: string) => string | undefined,
): BrowserTab[] {
  return window.tabs
    .filter(({ groupId }) => groupId !== NO_GROUP && ownerOf(groupKeyIn(window, groupId)) === seshId)
    .map(({ id, title, url, active }) => ({ id, title, address: url, selected: active }))
}

/**
 * Groups to take back after sesh restarted, by key: each group no sesh owns whose name is exactly one open sesh's
 * name, as sesh names its groups after their seshes.
 */
function groupsToAdopt(
  reported: readonly ReportedWindow[],
  owned: ReadonlySet<string>,
  openSeshes: ReadonlyMap<string, string>,
): Map<string, string> {
  const adopted = new Map<string, string>()
  for (const window of reported) {
    for (const group of window.groups) {
      const key = groupKeyIn(window, group.id)
      if (owned.has(key)) continue
      const named = [...openSeshes].filter(([, name]) => name.trim() !== '' && name.trim() === group.title.trim())
      const [only] = named
      if (named.length === 1 && only) adopted.set(key, only[0])
    }
  }
  return adopted
}

/** The tab a sesh's owner looked at last among `tabs`: the latest looked at, else a selected one, else the first. */
export function lastLookedAt<T extends { active: boolean; lastAccessed?: number }>(tabs: readonly T[]): T | undefined {
  return [...tabs].sort(
    (a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0) || Number(b.active) - Number(a.active),
  )[0]
}

/** The name and colour index a sesh's groups take. */
export interface SeshLook {
  name: string
  colour: number
}

/** The group the extension makes for a sesh: named and coloured after it. */
export function groupSpecOf(look: SeshLook): { title: string; color: GroupColour } {
  return { title: look.name, color: groupColourOf(look.colour) }
}

/** What sesh last asked a group to look like, to ask only once per change. */
function askedKeyOf(look: SeshLook): string {
  return `${look.name}\n${groupColourOf(look.colour)}`
}

/** A tab of a sesh's group, as kept to bring the group back after the browser restarts. */
export interface KeptTab {
  address: string
  title: string
}

/** Where a group was and what it held, as last reported. */
export interface KeptGroup {
  browser: ReportedWindow['browser']
  windowKey: string
  tabs: KeptTab[]
  /** When its browser run last reported it, in milliseconds since 1970. */
  seenAt?: number
}

/** The most tabs of one group sesh keeps and brings back. */
export const MAX_KEPT_TABS = 100

/** Which sesh a group is, and what it held, as kept across restarts of sesh and of the browser. */
export interface SavedGroup extends Partial<KeptGroup> {
  key: string
  seshId: string
}

/** A group of an open sesh to bring back, as the browser run that held it is gone. */
export interface PendingGroup extends KeptGroup {
  key: string
  seshId: string
}

/**
 * How long a browser run's reports must stay the same before sesh brings groups back, so the browser can first reopen
 * its last session, however many windows that takes.
 */
export const RESTORE_SETTLE_MS = 3000

/** A browser window holding tabs of a sesh's groups. */
export interface SeshWindowTabs {
  windowKey: string
  browser: ReportedWindow['browser']
  tabs: BrowserTab[]
}

/**
 * Which browser tab groups belong to which sesh, as reported by sesh's browser extension. A sesh's tabs are exactly
 * the tabs in its groups: a tab dragged into a group joins its sesh, a tab dragged out leaves it.
 */
export class SeshGroups {
  /** The sesh that owns each group, by group key. */
  private readonly owners = new Map<string, string>()
  /** The look last asked of each group, so a name the user gives a group is not undone until the sesh changes. */
  private readonly asked = new Map<string, string>()
  /** When each extension instance holding owned groups was last reported, or its groups were taken back. */
  private readonly lastReported = new Map<string, number>()
  /** When each extension instance's report last changed, and what it was. */
  private readonly lastChanged = new Map<string, { at: number; report: string }>()
  /** Each owned group's window and tabs, as last reported or saved. */
  private readonly kept = new Map<string, KeptGroup>()
  /** Groups being brought back now. */
  private readonly restoring = new Set<string>()

  constructor(
    private readonly tabs: BrowserTabs,
    private readonly now: () => number = Date.now,
  ) {}

  /** Whether the extension is connected in `browser`. */
  connected(browser: string): boolean {
    return this.tabs.connectedBrowsers().some((connected) => connected === browser)
  }

  /** The groups each sesh has, to keep across a restart of sesh. */
  toSave(): SavedGroup[] {
    return [...this.owners].map(([key, seshId]) => ({ key, seshId, ...this.kept.get(key) }))
  }

  /** Takes back the groups kept when sesh last stopped, before any are taken back by name. */
  restore(saved: readonly SavedGroup[]): void {
    for (const { key, seshId, browser, windowKey, tabs, seenAt } of saved) {
      if (this.owners.has(key)) continue
      this.owners.set(key, seshId)
      this.lastReported.set(splitKey(key).instance, this.now())
      if (browser && windowKey && tabs) {
        this.kept.set(key, { browser, windowKey, tabs, ...(seenAt === undefined ? {} : { seenAt }) })
      }
    }
  }

  /**
   * Forgets groups that are gone; takes back groups named after open seshes; and names and colours each open sesh's
   * groups after it.
   */
  update(open: ReadonlyMap<string, SeshLook>): void {
    const reported = this.tabs.windows()
    this.forgetGone(reported, new Set(open.keys()))
    this.adopt(open)
    this.keep(reported)
    for (const window of reported) {
      for (const group of window.groups) {
        const key = groupKeyIn(window, group.id)
        const look = open.get(this.owners.get(key) ?? '')
        if (!look) continue
        const color = groupColourOf(look.colour)
        const wanted = askedKeyOf(look)
        if (this.asked.get(key) === wanted) continue
        this.asked.set(key, wanted)
        if (group.title !== look.name || group.color !== color) this.tabs.updateGroup(key, look.name, color)
      }
    }
  }

  /** Takes back groups named after exactly one open sesh that no sesh owns. */
  adopt(open: ReadonlyMap<string, SeshLook>): void {
    const names = new Map([...open].map(([id, { name }]) => [id, name]))
    for (const [key, seshId] of groupsToAdopt(this.tabs.windows(), new Set(this.owners.keys()), names)) {
      this.owners.set(key, seshId)
    }
  }

  /** Gives a group, which sesh just had the extension make, to a sesh. */
  own(key: string, seshId: string, look: SeshLook): void {
    this.owners.set(key, seshId)
    this.asked.set(key, askedKeyOf(look))
    this.lastReported.set(splitKey(key).instance, this.now())
  }

  /** The kept groups that were in a window, to bring back with it. */
  keptIn(windowKey: string): (KeptGroup & { key: string })[] {
    return [...this.kept].flatMap(([key, kept]) => (kept.windowKey === windowKey ? [{ key, ...kept }] : []))
  }

  /**
   * The groups of open seshes to bring back now, each handed out once; and how long until more may be ready, while a
   * new browser run is still given time to reopen its last session. A sesh with a group again needs none brought back.
   */
  takePending(open: ReadonlySet<string>): { ready: PendingGroup[]; waitMs?: number } {
    const now = this.now()
    const reporting = new Map(this.tabs.windows().map(({ key, browser }) => [splitKey(key).instance, browser]))
    const ready: PendingGroup[] = []
    let waitMs: number | undefined
    for (const [key, kept] of this.kept) {
      const seshId = this.owners.get(key)
      if (!seshId || !open.has(seshId) || this.restoring.has(key) || reporting.has(splitKey(key).instance)) continue
      const runs = [...reporting].filter(([, browser]) => browser === kept.browser)
      if (runs.length === 0) continue
      const settledFor = Math.min(...runs.map(([instance]) => now - (this.lastChanged.get(instance)?.at ?? now)))
      if (settledFor < RESTORE_SETTLE_MS) {
        waitMs = Math.min(waitMs ?? Infinity, RESTORE_SETTLE_MS - settledFor)
        continue
      }
      if (this.hasGroupIn(seshId, kept.browser) || kept.tabs.length === 0) {
        this.forget(key)
        continue
      }
      this.restoring.add(key)
      ready.push({ key, seshId, ...kept })
    }
    return { ready, ...(waitMs === undefined ? {} : { waitMs }) }
  }

  /** Whether the sesh has a group in a window of `browser` the extension reports. */
  hasGroupIn(seshId: string, browser: string, except?: string): boolean {
    return this.tabs.windows().some(
      (window) =>
        window.browser === browser &&
        window.groups.some(({ id }) => {
          const key = groupKeyIn(window, id)
          return key !== except && this.owners.get(key) === seshId
        }),
    )
  }

  /** The sesh a group is. */
  ownerOf(key: string): string | undefined {
    return this.owners.get(key)
  }

  /** Whether a group is being brought back now. */
  isRestoring(key: string): boolean {
    return this.restoring.has(key)
  }

  /** A group brought back under a new key in place of the one it had. */
  replace(oldKey: string, newKey: string, seshId: string, look: SeshLook): void {
    this.forget(oldKey)
    this.own(newKey, seshId, look)
  }

  /** Forgets a group, such as one that could not be brought back. */
  forget(key: string): void {
    this.owners.delete(key)
    this.asked.delete(key)
    this.kept.delete(key)
    this.restoring.delete(key)
  }

  /** A group the sesh has in `browser` to open more pages in: the one in the focused window, else any. */
  groupFor(seshId: string, browser: string): string | undefined {
    const windows = this.tabs.windows().filter((window) => window.browser === browser)
    const ordered = [...windows.filter(({ focused }) => focused), ...windows.filter(({ focused }) => !focused)]
    for (const window of ordered) {
      for (const group of window.groups) {
        const key = groupKeyIn(window, group.id)
        if (this.owners.get(key) === seshId) return key
      }
    }
    return undefined
  }

  /** The sesh's group in one window, where it has one there. */
  groupIn(seshId: string, windowKey: string): string | undefined {
    const window = this.tabs.windows().find(({ key }) => key === windowKey)
    const keys = window?.groups.map(({ id }) => groupKeyIn(window, id)) ?? []
    return keys.find((key) => this.owners.get(key) === seshId)
  }

  /**
   * Expands the groups of the seshes in view, then collapses the other open seshes' groups, so a window keeps an open tab to
   * select. Groups of no open sesh stay as they are, and so does a window that would be left with no open tab.
   */
  show(inView: ReadonlySet<string>, open: ReadonlySet<string>): void {
    for (const window of this.tabs.windows()) {
      const wanted = new Map<number, boolean>()
      for (const { id, collapsed } of window.groups) {
        const owner = this.owners.get(groupKeyIn(window, id))
        wanted.set(id, owner !== undefined && open.has(owner) ? !inView.has(owner) : collapsed)
      }
      // Chrome opens a new tab of its own when a collapse would leave no tab to show.
      const keepsOpenTab = window.tabs.some(({ groupId }) => groupId === NO_GROUP || wanted.get(groupId) === false)
      const changed = window.groups.filter(({ id, collapsed }) => wanted.get(id) !== collapsed).map(({ id }) => id)
      for (const id of changed) if (!wanted.get(id)) this.tabs.collapseGroup(groupKeyIn(window, id), false)
      if (!keepsOpenTab) continue
      for (const id of changed) if (wanted.get(id)) this.tabs.collapseGroup(groupKeyIn(window, id), true)
    }
  }

  /** The sesh's tabs in one window, or undefined when the extension does not report that window. */
  tabsIn(windowKey: string, seshId: string): BrowserTab[] | undefined {
    const window = this.tabs.windows().find(({ key }) => key === windowKey)
    return window && seshTabsIn(window, seshId, (key) => this.owners.get(key))
  }

  /** Every window holding tabs of the sesh's groups, with those tabs. */
  windowsOf(seshId: string): SeshWindowTabs[] {
    return this.tabs.windows().flatMap((window) => {
      const tabs = seshTabsIn(window, seshId, (key) => this.owners.get(key))
      return tabs.length > 0 ? [{ windowKey: window.key, browser: window.browser, tabs }] : []
    })
  }

  /** The sesh's tab on `address`, where it has one, with its window and browser. */
  tabOn(seshId: string, address: string): { windowKey: string; browser: string; tabId: number } | undefined {
    for (const { windowKey, browser, tabs } of this.windowsOf(seshId)) {
      const tab = tabs.find((candidate) => candidate.address === address)
      if (tab) return { windowKey, browser, tabId: tab.id }
    }
    return undefined
  }

  /** The sesh's tab the user looked at last, where the browser says when. */
  lastLookedAt(seshId: string): { title: string; url: string } | undefined {
    const tabs = this.tabs
      .windows()
      .flatMap((window) =>
        window.tabs.filter(
          ({ groupId }) => groupId !== NO_GROUP && this.owners.get(groupKeyIn(window, groupId)) === seshId,
        ),
      )
    return lastLookedAt(tabs)
  }

  /**
   * Forgets the groups a reporting instance no longer has, and those of instances not reported for a while: the
   * browser's ids are only unique within one run, so a later run must not inherit them. An open sesh's group with
   * tabs to bring back is kept until the browser runs again.
   */
  private forgetGone(reported: readonly ReportedWindow[], open: ReadonlySet<string>): void {
    const now = this.now()
    const present = new Set<string>()
    for (const window of reported) {
      this.lastReported.set(splitKey(window.key).instance, now)
      for (const group of window.groups) present.add(groupKeyIn(window, group.id))
    }
    this.noteChanges(reported, now)
    const reporting = new Set(reported.map(({ key }) => splitKey(key).instance))
    // A report that left something out may have left out a group, which is not gone for that.
    for (const instance of this.tabs.incomplete()) reporting.delete(instance)
    for (const key of [...this.owners.keys()]) {
      const { instance } = splitKey(key)
      const toBringBack = open.has(this.owners.get(key) ?? '') && (this.kept.get(key)?.tabs.length ?? 0) > 0
      const stale = !toBringBack && now - (this.lastReported.get(instance) ?? now) > FORGET_AFTER_MS
      if ((reporting.has(instance) && !present.has(key)) || stale) this.forget(key)
    }
  }

  /** Notes when each instance's report last changed. */
  private noteChanges(reported: readonly ReportedWindow[], now: number): void {
    const reports = new Map<string, ReportedWindow[]>()
    for (const window of reported) {
      const { instance } = splitKey(window.key)
      reports.set(instance, [...(reports.get(instance) ?? []), window])
    }
    for (const [instance, windows] of reports) {
      const report = JSON.stringify(windows)
      if (this.lastChanged.get(instance)?.report !== report) this.lastChanged.set(instance, { at: now, report })
    }
  }

  /**
   * Keeps each owned group's window and web tabs as reported, at most `MAX_KEPT_TABS`; an address that may have been
   * cut short is not kept, as it would bring back a wrong page.
   */
  private keep(reported: readonly ReportedWindow[]): void {
    const seenAt = this.now()
    for (const window of reported) {
      for (const group of window.groups) {
        const key = groupKeyIn(window, group.id)
        if (!this.owners.has(key)) continue
        const tabs = window.tabs
          .filter(({ groupId, url }) => groupId === group.id && isWebAddress(url) && url.length < MAX_URL_LENGTH)
          .slice(0, MAX_KEPT_TABS)
          .map(({ url, title }) => ({ address: url, title }))
        this.kept.set(key, { browser: window.browser, windowKey: window.key, tabs, seenAt })
      }
    }
  }
}

/** Whether an address is a web page's, the only kind sesh brings back. */
export function isWebAddress(address: string): boolean {
  return /^https?:\/\//i.test(address)
}
