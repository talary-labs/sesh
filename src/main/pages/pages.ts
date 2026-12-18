import { EventEmitter } from 'node:events'
import path from 'node:path'
import { BROWSERS, type BrowserId } from '../../shared/browsers'
import type { BookmarkItem, SeshBookmarks } from '../../shared/bookmarks/types'
import {
  cleanAddress,
  historyCollector,
  mergePages,
  pagesView,
  withPin,
  type HistoryRow,
  type Page,
  type PagePin,
  type PagesList,
} from '../../shared/pages'
import type { OpenWebResult } from '../../shared/web'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'
import type { HistoryRead } from './browser-history'

/** The most pages the panel is given, the most used ones; a pinned page is always among them. */
const MAX_PAGES = 5000

/** How many history rows are judged before other work gets a turn. */
const JUDGE_AT_ONCE = 500

/** History pages worked out from one read are kept this long, as their scores change with time. */
const KEEP_PAGES_MS = 60 * 60 * 1000

/** More pins than anyone keeps; older ones are dropped first. */
const MAX_PINS = 200

export interface PagesOptions {
  userDataDir: string
  report: ReportProblem
  /** The bookmarks and favourites for an open sesh, or with null those that need no sesh. */
  bookmarks(seshId: string | null): SeshBookmarks
  history: { read(browser: BrowserId): Promise<HistoryRead> }
  /** The browser sesh opens pages in. */
  browser(): BrowserId
  /** Whether the owner lets the panel show the browser's history. */
  showHistory(): boolean
  web: { open(seshId: string, address: string): Promise<OpenWebResult> }
  /** Opens an address in the browser, outside sesh. */
  openOutside(address: string): void
  now?: () => number
}

/**
 * The pages of the Pages panel: the owner's bookmarks, the browser's favourites and its history as one list by site,
 * with the pins the owner keeps. Emits 'changed' when the pins change.
 */
export class Pages extends EventEmitter<{ changed: [pins: PagePin[]] }> {
  private readonly pins: VersionedStore<PagePin[]>
  /** The pages of the last history read, so the same rows are not judged again each time the panel opens. */
  private worked?: { rows: readonly HistoryRow[]; at: number; pages: Promise<Page[]> }

  constructor(private readonly options: PagesOptions) {
    super()
    this.pins = new VersionedStore(
      {
        path: path.join(options.userDataDir, 'page-pins.json'),
        what: 'Your pinned sites and pages',
        version: 1,
        field: 'pins',
        parse: parsePins,
        initial: () => [],
      },
      options.report,
    )
  }

  /** Everything the panel lists for the shown sesh, or with null for no sesh. */
  async list(seshId: string | null): Promise<PagesList> {
    const browser = this.options.browser()
    const pins = this.pins.value
    const { pages: all, history } = await this.pages(seshId)
    const pinned = new Set(pins.map(({ key }) => key))
    const pages = [...all]
      .sort((a, b) => Number(pinned.has(b.key)) - Number(pinned.has(a.key)) || b.score - a.score)
      .slice(0, MAX_PAGES)
    return { ...pagesView(pages, pins), pins, browserName: BROWSERS[browser].name, history }
  }

  /** The history pages worth listing, for the agent when the owner lets it see them; empty when the history is off. */
  async visited(): Promise<Page[]> {
    if (!this.options.showHistory()) return []
    const { rows } = await this.options.history.read(this.options.browser())
    return [...(await this.historyPages(rows))].sort((a, b) => b.score - a.score)
  }

  /** Judges the rows a slice at a time, letting other work in between, and keeps the result for the same rows. */
  private historyPages(rows: readonly HistoryRow[]): Promise<Page[]> {
    const now = (this.options.now ?? Date.now)()
    if (this.worked?.rows !== rows || now - this.worked.at > KEEP_PAGES_MS) {
      const collector = historyCollector(now)
      const work = async (): Promise<Page[]> => {
        for (let from = 0; from < rows.length; from += JUDGE_AT_ONCE) {
          if (from > 0) await new Promise((resolve) => setImmediate(resolve))
          collector.add(rows.slice(from, from + JUDGE_AT_ONCE))
        }
        return collector.pages()
      }
      this.worked = { rows, at: now, pages: work() }
    }
    return this.worked.pages
  }

  /** Keeps a site or a page at the top of the panel, or no longer. */
  pin(pin: PagePin, on: boolean): void {
    if (this.pins.set(withPin(this.pins.value, pin, on).slice(-MAX_PINS))) this.emit('changed', this.pins.value)
  }

  /**
   * Opens a page that is no bookmark: in the sesh when one is given, else in the browser outside sesh. Resolves to
   * why it could not open, or null.
   */
  async open(seshId: string | null, address: string): Promise<string | null> {
    // The address opens as it is: only the list counts two addresses of one page as one.
    if (!cleanAddress(address)) return 'Only web pages can be opened.'
    if (seshId === null) {
      this.options.openOutside(address)
      return null
    }
    const result = await this.options.web.open(seshId, address)
    return result.outcome === 'problem' ? result.problem.message : null
  }

  private async pages(seshId: string | null): Promise<{ pages: Page[]; history: PagesList['history'] }> {
    const { sections, favourites } = this.options.bookmarks(seshId)
    const items: BookmarkItem[] = [...sections.flatMap((section) => section.items), ...favourites.items]
    if (!this.options.showHistory()) return { pages: mergePages(items, []), history: { state: 'off' } }
    const read = await this.options.history.read(this.options.browser())
    return {
      pages: mergePages(items, await this.historyPages(read.rows)),
      history: read.problem ? { state: 'problem', message: read.problem } : { state: 'shown' },
    }
  }
}

function parsePins(saved: unknown): PagePin[] | undefined {
  if (!Array.isArray(saved)) return undefined
  return saved
    .flatMap((pin): PagePin[] => {
      if (!isRecord(pin) || (pin.kind !== 'site' && pin.kind !== 'page')) return []
      return typeof pin.key === 'string' && pin.key !== '' && pin.key.length <= 2000
        ? [{ kind: pin.kind, key: pin.key }]
        : []
    })
    .slice(-MAX_PINS)
}
