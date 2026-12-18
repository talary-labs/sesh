import { EventEmitter } from 'node:events'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import {
  DEFAULT_DO_NOT_DISTURB_DURATION,
  DO_NOT_DISTURB_DURATIONS,
  isDoNotDisturb,
  isDoNotDisturbDuration,
  isDoNotDisturbOn,
  type DoNotDisturb,
  type DoNotDisturbDuration,
  type DoNotDisturbEnded,
  type DoNotDisturbScope,
  type DoNotDisturbState,
} from '../../shared/do-not-disturb'
import type { SeshNotification } from '../../shared/notifications'
import type { Sesh } from '../../shared/sesh'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'

/** The longest delay a timer takes; a later end is looked at again when it fires. */
const MAX_TIMER_MS = 2 ** 31 - 1

export interface DoNotDisturbOptions {
  userDataDir: string
  report: ReportProblem
  /** Whether quiet mode was on in the settings an older sesh saved. */
  quietModeWasOn: boolean
  seshes: {
    get(seshId: string): Sesh | undefined
    /** Every sesh record that has a Do not disturb of its own, open or not. */
    withDoNotDisturb(): Sesh[]
    setDoNotDisturb(seshId: string, period: DoNotDisturb | undefined): void
  }
  history: { list(): SeshNotification[] }
  /** How long a duration lasts, in place of its real length; for tests. */
  durationMs?: (duration: DoNotDisturbDuration) => number | undefined
  /** The time in milliseconds; the system clock when left out. */
  now?: () => number
}

/**
 * Do not disturb for all seshes and for each sesh: turns it on and off, ends a timed one when its time passes, and
 * says what arrived meanwhile. Emits 'changed' with the state for all seshes, and 'ended' when there is something to
 * list.
 */
export class DoNotDisturbService extends EventEmitter<{ changed: [DoNotDisturbState]; ended: [DoNotDisturbEnded] }> {
  private readonly store: VersionedStore<DoNotDisturbState>
  /** What the last ends listed, until a window has taken it. */
  private untaken: SeshNotification[] = []
  private timer?: NodeJS.Timeout

  constructor(private readonly options: DoNotDisturbOptions) {
    super()
    const path = join(options.userDataDir, 'do-not-disturb.json')
    const firstRun = !existsSync(path)
    this.store = new VersionedStore(
      {
        path,
        what: 'Your Do not disturb choices',
        version: 1,
        field: 'doNotDisturb',
        parse: parseState,
        initial: () => ({
          lastForAll: DEFAULT_DO_NOT_DISTURB_DURATION,
          lastForSesh: DEFAULT_DO_NOT_DISTURB_DURATION,
        }),
      },
      options.report,
    )
    // Saved at once, as the old setting is gone from the settings file the next time that is saved.
    if (firstRun && options.quietModeWasOn) this.store.set({ ...this.store.value, all: { since: this.now() } })
  }

  state(): DoNotDisturbState {
    return { ...this.store.value }
  }

  /** Whether Do not disturb is on for a sesh now: the one for all seshes, or its own. */
  isOnFor(seshId: string): boolean {
    const now = this.now()
    return (
      isDoNotDisturbOn(this.store.value.all, now) ||
      isDoNotDisturbOn(this.options.seshes.get(seshId)?.doNotDisturb, now)
    )
  }

  /**
   * Turns Do not disturb on for `duration`, counted from now, and remembers the duration; without one, for the
   * duration remembered for that kind of scope. One that is on already keeps collecting from when it began.
   */
  turnOn(scope: DoNotDisturbScope, duration?: DoNotDisturbDuration): void {
    const forAll = 'all' in scope
    const state = this.store.value
    const chosen = duration ?? (forAll ? state.lastForAll : state.lastForSesh)
    const now = this.now()
    const current = forAll ? state.all : this.options.seshes.get(scope.seshId)?.doNotDisturb
    const ms = this.durationMs(chosen)
    const period: DoNotDisturb = {
      since: isDoNotDisturbOn(current, now) ? current.since : now,
      ...(ms === undefined ? {} : { until: now + ms }),
    }
    const remembered = forAll ? { lastForAll: chosen } : { lastForSesh: chosen }
    if (!forAll) this.options.seshes.setDoNotDisturb(scope.seshId, period)
    this.change({ ...state, ...remembered, ...(forAll ? { all: period } : {}) })
    this.schedule()
  }

  /** Turns Do not disturb off, and says what arrived for the seshes nothing covers any more. */
  turnOff(scope: DoNotDisturbScope): void {
    this.emitEnded('all' in scope ? this.endAll() : this.endSesh(scope.seshId))
    this.schedule()
  }

  /** What ended lists held that no window has taken yet, after which none is kept; for a window that missed 'ended'. */
  takeEnded(): DoNotDisturbEnded | undefined {
    const notifications = this.untaken
    this.untaken = []
    return notifications.length > 0 ? { notifications } : undefined
  }

  /** Ends what ran out while sesh was closed, and times the next end. Called once the history is complete. */
  start(): void {
    this.expire()
  }

  stop(): void {
    clearTimeout(this.timer)
    this.timer = undefined
  }

  /** Ends the one for all seshes. A sesh its own still covers collects from the earlier of the two starts. */
  private endAll(): SeshNotification[] {
    const { all, ...rest } = this.store.value
    if (!all) return []
    this.change(rest)
    const now = this.now()
    const stillCovered = new Set<string>()
    for (const { id, doNotDisturb: own } of this.options.seshes.withDoNotDisturb()) {
      if (!isDoNotDisturbOn(own, now)) continue
      stillCovered.add(id)
      if (all.since < own.since) this.options.seshes.setDoNotDisturb(id, { ...own, since: all.since })
    }
    return this.arrivedSince(all.since).filter(({ seshId }) => !stillCovered.has(seshId))
  }

  /** Ends a sesh's own. While the one for all seshes covers the sesh, that one collects from the earlier start. */
  private endSesh(seshId: string): SeshNotification[] {
    const period = this.options.seshes.get(seshId)?.doNotDisturb
    if (!period) return []
    this.options.seshes.setDoNotDisturb(seshId, undefined)
    const { all } = this.store.value
    if (!isDoNotDisturbOn(all, this.now())) {
      return this.arrivedSince(period.since).filter((notification) => notification.seshId === seshId)
    }
    if (period.since < all.since) this.change({ ...this.store.value, all: { ...all, since: period.since } })
    return []
  }

  /**
   * What arrived since `since`: the unread notifications, and every page or file that opened in the background or is
   * held, as looking at a sesh does not show those.
   */
  private arrivedSince(since: number): SeshNotification[] {
    return this.options.history.list().filter((notification) => {
      const behind = notification.kind === 'opened' || notification.kind === 'held'
      return (!notification.read || behind) && Date.parse(notification.at) >= since
    })
  }

  /** Ends every Do not disturb whose time has passed, then waits for the next one. */
  private expire(): void {
    const now = this.now()
    const passed = (period: DoNotDisturb | undefined): boolean => period?.until !== undefined && period.until <= now
    const arrived = new Map<string, SeshNotification>()
    const seshIds = this.options.seshes
      .withDoNotDisturb()
      .flatMap((sesh) => (passed(sesh.doNotDisturb) ? [sesh.id] : []))
    const ended = [...(passed(this.store.value.all) ? this.endAll() : []), ...seshIds.flatMap((id) => this.endSesh(id))]
    for (const notification of ended) arrived.set(notification.id, notification)
    this.emitEnded([...arrived.values()])
    this.schedule()
  }

  private schedule(): void {
    clearTimeout(this.timer)
    this.timer = undefined
    const periods = [this.store.value.all, ...this.options.seshes.withDoNotDisturb().map((sesh) => sesh.doNotDisturb)]
    const ends = periods.flatMap((period) => (period?.until === undefined ? [] : [period.until]))
    if (ends.length === 0) return
    const delay = Math.max(0, Math.min(...ends) - this.now())
    this.timer = setTimeout(() => this.expire(), Math.min(delay, MAX_TIMER_MS))
  }

  private emitEnded(notifications: SeshNotification[]): void {
    if (notifications.length === 0) return
    const taken = new Set(notifications.map(({ id }) => id))
    this.untaken = [...notifications, ...this.untaken.filter(({ id }) => !taken.has(id))]
    this.emit('ended', { notifications })
  }

  private change(next: DoNotDisturbState): void {
    if (this.store.set(next)) this.emit('changed', this.state())
  }

  private durationMs(duration: DoNotDisturbDuration): number | undefined {
    return this.options.durationMs?.(duration) ?? DO_NOT_DISTURB_DURATIONS.find(({ id }) => id === duration)?.ms
  }

  private now(): number {
    return this.options.now?.() ?? Date.now()
  }
}

function parseState(saved: unknown): DoNotDisturbState | undefined {
  if (!isRecord(saved)) return undefined
  const { all, lastForAll, lastForSesh } = saved
  return {
    ...(isDoNotDisturb(all)
      ? { all: { since: all.since, ...(all.until === undefined ? {} : { until: all.until }) } }
      : {}),
    lastForAll: isDoNotDisturbDuration(lastForAll) ? lastForAll : DEFAULT_DO_NOT_DISTURB_DURATION,
    lastForSesh: isDoNotDisturbDuration(lastForSesh) ? lastForSesh : DEFAULT_DO_NOT_DISTURB_DURATION,
  }
}
