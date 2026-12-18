import { MAX_KEPT_TABS, isWebAddress, type KeptTab, type SavedGroup } from '../web/extension/sesh-groups'
import type { SavedSplitFloat } from '../windows/floating-splits'
import { parseSplit } from '../../shared/splits'
import type { SavedSplit } from '../splits/splits'
import { join } from 'node:path'
import { DEFAULT_BROWSER, isBrowserId } from '../../shared/browsers'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'
import type { Rect } from '../windows/placement'
import {
  EMPTY_WORKSPACE,
  type SavedFloat,
  type SavedMarkdown,
  type SavedSesh,
  type SavedTerminal,
  type SavedWebWindow,
  type Workspace,
} from './workspace'

/** What was open in sesh, kept in `workspace.json` in the user data folder. Unreadable entries are left out. */
export class WorkspaceStore {
  private readonly store: VersionedStore<Workspace>

  constructor(userDataDir: string, report: ReportProblem) {
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'workspace.json'),
        what: 'What was open in sesh',
        version: 1,
        field: 'workspace',
        parse: parseWorkspace,
        initial: () => EMPTY_WORKSPACE,
      },
      report,
    )
  }

  get(): Workspace {
    return this.store.value
  }

  /** Saves the workspace; nothing is written when it did not change. */
  set(workspace: Workspace): void {
    this.store.set(workspace)
  }
}

/** A window's or group's key from sesh's browser extension: its instance and the browser's id. */
const EXTENSION_KEY = /^[a-z0-9]{8,32}:\d+$/

function parseWorkspace(saved: unknown): Workspace | undefined {
  if (!isRecord(saved)) return undefined
  return {
    ...(typeof saved.shownSeshId === 'string' ? { shownSeshId: saved.shownSeshId } : {}),
    seshes: listOf(saved.seshes, parseSesh),
    floating: listOf(saved.floating, parseSavedFloat),
    web: listOf(saved.web, parseWeb),
    ...splitsOf(saved.splits),
    ...floatingSplitsOf(saved.floatingSplits),
    ...groupsOf(saved.groups),
  }
}

function splitsOf(value: unknown): { splits?: SavedSplit[] } {
  // A split saved before splits kept their ids gets one when it is restored.
  const splits = listOf(value, (item) => parseSplit(item, ''))
  return splits.length > 0 ? { splits } : {}
}

function floatingSplitsOf(value: unknown): { floatingSplits?: SavedSplitFloat[] } {
  const floatingSplits = listOf(value, (item): SavedSplitFloat | undefined => {
    const bounds = isRecord(item) ? parseRect(item.bounds) : undefined
    if (!isRecord(item) || typeof item.splitId !== 'string' || !bounds) return undefined
    return {
      splitId: item.splitId,
      bounds,
      maximised: item.maximised === true,
      floating: item.floating === true,
      ...(typeof item.shownSeshId === 'string' ? { shownSeshId: item.shownSeshId } : {}),
    }
  })
  return floatingSplits.length > 0 ? { floatingSplits } : {}
}

function groupsOf(value: unknown): { groups?: SavedGroup[] } {
  const groups = listOf(value, parseGroup)
  return groups.length > 0 ? { groups } : {}
}

function parseGroup(value: unknown): SavedGroup | undefined {
  if (!isRecord(value)) return undefined
  const { key, seshId, browser, windowKey } = value
  if (typeof key !== 'string' || !EXTENSION_KEY.test(key) || typeof seshId !== 'string') return undefined
  const tabs = listOf(value.tabs, parseKeptTab).slice(0, MAX_KEPT_TABS)
  const seenAt = isCount(value.seenAt) ? { seenAt: value.seenAt } : {}
  const knownBrowser = browser === 'edge' || browser === 'chrome'
  if (!knownBrowser || typeof windowKey !== 'string' || !EXTENSION_KEY.test(windowKey)) return { key, seshId }
  return { key, seshId, browser, windowKey, tabs, ...seenAt }
}

function parseKeptTab(value: unknown): KeptTab | undefined {
  if (!isRecord(value) || typeof value.address !== 'string' || !isWebAddress(value.address)) return undefined
  return { address: value.address, title: typeof value.title === 'string' ? value.title : '' }
}

function listOf<T>(value: unknown, parse: (item: unknown) => T | undefined): T[] {
  return Array.isArray(value) ? value.flatMap((item: unknown) => parse(item) ?? []) : []
}

function parseSesh(value: unknown): SavedSesh | undefined {
  if (!isRecord(value)) return undefined
  const { id, conversationId, kept, ended, shownTab } = value
  if (typeof id !== 'string' || typeof conversationId !== 'string') return undefined
  return {
    id,
    conversationId,
    kept: kept === true,
    ended: ended === true,
    shownTab: parseShownTab(shownTab),
    terminals: listOf(value.terminals, parseTerminal),
    markdown: listOf(value.markdown, parseMarkdown),
  }
}

function parseShownTab(value: unknown): SavedSesh['shownTab'] {
  if (isCount(value)) return value
  if (isRecord(value) && isCount(value.markdown)) return { markdown: value.markdown }
  return 'conversation'
}

function parseMarkdown(value: unknown): SavedMarkdown | undefined {
  if (!isRecord(value) || !isCount(value.number) || typeof value.path !== 'string' || !value.path) return undefined
  return { number: value.number, path: value.path, ...openedAtOf(value) }
}

function parseTerminal(value: unknown): SavedTerminal | undefined {
  if (!isRecord(value) || !isCount(value.number) || typeof value.shellId !== 'string') return undefined
  return { number: value.number, shellId: value.shellId, ...openedAtOf(value) }
}

function parseSavedFloat(value: unknown): SavedFloat | undefined {
  if (!isRecord(value) || typeof value.tabId !== 'string') return undefined
  const bounds = parseRect(value.bounds)
  if (!bounds) return undefined
  return { tabId: value.tabId, bounds, maximised: value.maximised === true, floating: value.floating === true }
}

function parseWeb(value: unknown): SavedWebWindow | undefined {
  if (!isRecord(value)) return undefined
  const { id, seshId, address, browser, title, handle, pid, extensionWindow } = value
  if (typeof id !== 'string' || typeof seshId !== 'string' || typeof address !== 'string') return undefined
  const bounds = parseRect(value.bounds)
  const ref = typeof handle === 'string' && /^\d+$/.test(handle) && isCount(pid) ? { handle, pid } : {}
  return {
    id,
    seshId,
    address,
    // Windows saved before other browsers were supported are Edge's.
    browser: isBrowserId(browser) ? browser : DEFAULT_BROWSER,
    ...(typeof title === 'string' ? { title } : {}),
    ...ref,
    ...(bounds ? { bounds } : {}),
    ...openedAtOf(value),
    ...(typeof extensionWindow === 'string' && EXTENSION_KEY.test(extensionWindow) ? { extensionWindow } : {}),
  }
}

function openedAtOf(value: Record<string, unknown>): { openedAt?: number } {
  return isCount(value.openedAt) ? { openedAt: value.openedAt } : {}
}

function parseRect(value: unknown): Rect | undefined {
  if (!isRecord(value)) return undefined
  const { x, y, width, height } = value
  if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number') {
    return undefined
  }
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return undefined
  return { x, y, width, height }
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0
}
