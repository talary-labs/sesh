import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { looksRandom, secretIn } from '../../shared/bookmarks/secrets'
import { draftFromPages, shapeLabel, shapeOf } from '../../shared/bookmarks/shape'
import { PAGES_FOR_OFFER, type BookmarkSuggestion, type SuggestionAnswer } from '../../shared/bookmarks/suggestions'
import { decodeSegment, escapeBraces, parseTemplate } from '../../shared/bookmarks/template'
import type { BookmarkDraft } from '../../shared/bookmarks/types'
import { webAddress } from '../../shared/web-address'
import type { ReportProblem } from '../app/notices'
import { VersionedStore } from '../persistence/versioned-store'

/** Most kinds of page the owner can decline; the oldest are forgotten first. */
const MAX_DECLINED = 1000

export interface BookmarkSuggestionsOptions {
  userDataDir: string
  report: ReportProblem
  /** Whether the owner wants offers ("Suggest bookmarks"). */
  enabled(): boolean
  /** Whether the sesh is open, so no offer is held for one that closed. */
  isOpen(seshId: string): boolean
  /** Whether a bookmark that applies to the sesh already opens this address. */
  covered(seshId: string, address: string): boolean
  now?: () => Date
}

/** Most kinds of page counted in a day; the longest unseen are dropped first. */
const MAX_SHAPES_A_DAY = 5000

/** An offer shown, with what answering it needs. */
interface HeldOffer extends BookmarkSuggestion {
  /** The kind of page declined with "never"; none for the agent's offer. */
  shape?: string
  draft: BookmarkDraft
}

/** Pages of one kind opened today. */
interface Seen {
  count: number
  /** The different addresses, up to as many as an offer needs. */
  addresses: string[]
}

/**
 * Notices pages of the same kind opened again and again in a day, and offers to save them as one bookmark. Counts are
 * kept in memory for the current day; the kinds of page the owner declined are kept for good. Emits 'changed' with the
 * offers shown.
 */
export class BookmarkSuggestions extends EventEmitter<{ changed: [suggestions: BookmarkSuggestion[]] }> {
  private readonly declined: VersionedStore<string[]>
  private day = ''
  private seen = new Map<string, Seen>()
  /** Kinds of page offered today, so each is offered once a day at most. */
  private offeredToday = new Set<string>()
  private offers: HeldOffer[] = []
  private readonly now: () => Date

  constructor(private readonly options: BookmarkSuggestionsOptions) {
    super()
    this.now = options.now ?? (() => new Date())
    this.declined = new VersionedStore(
      {
        path: join(options.userDataDir, 'bookmark-suggestions.json'),
        what: 'The kinds of page you asked sesh not to suggest',
        version: 1,
        field: 'declined',
        parse: (saved) =>
          Array.isArray(saved) ? saved.filter((shape): shape is string => typeof shape === 'string') : undefined,
        initial: () => [],
      },
      options.report,
    )
  }

  list(): BookmarkSuggestion[] {
    return this.offers.map(({ shape: _shape, draft: _draft, ...shown }) => shown)
  }

  /** A page opened in a sesh, by the owner or the agent, that a bookmark did not open. */
  noteOpen(seshId: string, address: string): void {
    if (!this.options.enabled() || !this.options.isOpen(seshId)) return
    const page = webAddress(address)
    if (!page || !countable(page) || this.options.covered(seshId, page)) return
    const shape = shapeOf(page)
    if (!shape) return
    this.startDay()
    if (this.offeredToday.has(shape) || this.declined.value.includes(shape)) return
    const seen = this.seen.get(shape) ?? { count: 0, addresses: [] }
    seen.count++
    if (!seen.addresses.includes(page) && seen.addresses.length < PAGES_FOR_OFFER) seen.addresses.push(page)
    // Seen again, so it moves to the end and the oldest kinds go first when there are too many.
    this.seen.delete(shape)
    this.seen.set(shape, seen)
    if (this.seen.size > MAX_SHAPES_A_DAY) this.seen.delete(this.seen.keys().next().value ?? '')
    if (seen.count >= PAGES_FOR_OFFER) this.offerFor(seshId, shape, seen)
  }

  /** Takes the owner's answer to an offer; gives the bookmark to fill in when they chose to save it. */
  answer(id: string, answer: SuggestionAnswer): BookmarkDraft | undefined {
    const offer = this.offers.find((other) => other.id === id)
    if (!offer) return undefined
    this.offers = this.offers.filter((other) => other !== offer)
    this.emitChanged()
    if (answer === 'never' && offer.shape !== undefined) {
      this.declined.set([...this.declined.value, offer.shape].slice(-MAX_DECLINED))
    }
    return answer === 'save' ? offer.draft : undefined
  }

  /**
   * Shows the bookmark a sesh's agent suggests, whether or not sesh's own offers are on: the owner's conversation asked
   * for it. The name and address must already be checked as a bookmark's are.
   */
  offerFromAgent(seshId: string, name: string, address: string): void {
    if (!this.options.isOpen(seshId)) return
    const parsed = parseTemplate(address)
    this.show({
      id: randomUUID(),
      seshId,
      from: 'agent',
      label: name,
      plain: 'template' in parsed && parsed.template.blanks.length === 0,
      addresses: [address],
      draft: { name, address, tags: [], folders: [], pinned: false },
    })
  }

  private offerFor(seshId: string, shape: string, seen: Seen): void {
    const draft = draftFromPages(seen.addresses)
    if (!draft) return
    const parsed = parseTemplate(draft.address)
    const plain = 'template' in parsed && parsed.template.blanks.length === 0
    // Different pages with nothing to make a blank of (they differ only in their fragment or parameter order).
    if (plain && seen.addresses.length > 1) return
    this.offeredToday.add(shape)
    this.show({
      id: randomUUID(),
      seshId,
      from: 'pages',
      label: plain ? (seen.addresses[0] ?? shapeLabel(shape)) : shapeLabel(shape),
      plain,
      addresses: [...seen.addresses],
      shape,
      draft,
    })
  }

  private show(offer: HeldOffer): void {
    // One offer per sesh: a newer one takes the older one's place.
    this.offers = [...this.offers.filter((other) => other.seshId !== offer.seshId), offer]
    this.emitChanged()
  }

  /** Drops the offers of seshes that closed. */
  keepOnly(openSeshIds: readonly string[]): void {
    const kept = this.offers.filter(({ seshId }) => openSeshIds.includes(seshId))
    if (kept.length === this.offers.length) return
    this.offers = kept
    this.emitChanged()
  }

  /** Drops every offer shown, such as when the owner turns suggestions off. */
  clear(): void {
    if (this.offers.length === 0) return
    this.offers = []
    this.emitChanged()
  }

  flush(): void {
    this.declined.flush()
  }

  private startDay(): void {
    const now = this.now()
    const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
    if (day === this.day) return
    this.day = day
    this.seen = new Map()
    this.offeredToday = new Set()
  }

  private emitChanged(): void {
    this.emit('changed', this.list())
  }
}

/**
 * Whether a page may be counted: no secret in it, and no random-looking token in its path, which would otherwise reach
 * the offer, the bookmark form and the kinds of page kept as declined.
 */
function countable(page: string): boolean {
  if (secretIn(escapeBraces(page))) return false
  return !new URL(page).pathname.split('/').some((segment) => looksRandom(decodeSegment(segment)))
}
