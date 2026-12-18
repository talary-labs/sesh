import type { SeshNotification } from './notifications'

/** One Do not disturb, for all seshes or for one. Times are in milliseconds since 1970. */
export interface DoNotDisturb {
  since: number
  /** When it ends by itself; it lasts until turned off when not set. */
  until?: number
}

/** How long a Do not disturb lasts, as the drop-down offers it. */
export type DoNotDisturbDuration = '15m' | '30m' | '1h' | '2h' | '4h' | '1d' | 'until-off'

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS

/** Every duration in the order the drop-down lists them; `ms` is missing for the one with no end. */
export const DO_NOT_DISTURB_DURATIONS: readonly { id: DoNotDisturbDuration; label: string; ms?: number }[] = [
  { id: '15m', label: '15 minutes', ms: 15 * MINUTE_MS },
  { id: '30m', label: '30 minutes', ms: 30 * MINUTE_MS },
  { id: '1h', label: '1 hour', ms: HOUR_MS },
  { id: '2h', label: '2 hours', ms: 2 * HOUR_MS },
  { id: '4h', label: '4 hours', ms: 4 * HOUR_MS },
  { id: '1d', label: '1 day', ms: 24 * HOUR_MS },
  { id: 'until-off', label: 'Until I turn it off' },
]

export const DEFAULT_DO_NOT_DISTURB_DURATION: DoNotDisturbDuration = 'until-off'

export function isDoNotDisturbDuration(value: unknown): value is DoNotDisturbDuration {
  return DO_NOT_DISTURB_DURATIONS.some(({ id }) => id === value)
}

/** What a duration is called, as in "for 15 minutes" or "until I turn it off". */
export function durationText(duration: DoNotDisturbDuration): string {
  const label = DO_NOT_DISTURB_DURATIONS.find(({ id }) => id === duration)?.label ?? ''
  return duration === 'until-off' ? 'until I turn it off' : `for ${label}`
}

/** Whether a value is a Do not disturb as sesh keeps it. */
export function isDoNotDisturb(value: unknown): value is DoNotDisturb {
  if (typeof value !== 'object' || value === null) return false
  const { since, until } = value as Record<string, unknown>
  return Number.isFinite(since) && (until === undefined || Number.isFinite(until))
}

/** Whether a Do not disturb is on at `now`: there is one and its end has not passed. */
export function isDoNotDisturbOn(period: DoNotDisturb | undefined, now: number): period is DoNotDisturb {
  return period !== undefined && (period.until === undefined || period.until > now)
}

/** Do not disturb for all seshes, and the durations chosen last, as the UI shows them. */
export interface DoNotDisturbState {
  all?: DoNotDisturb
  /** The duration one click on the button for all seshes uses. */
  lastForAll: DoNotDisturbDuration
  /** The duration one click on a sesh's own button uses. */
  lastForSesh: DoNotDisturbDuration
}

/** What a Do not disturb covers: every sesh, or the one sesh with this id. */
export type DoNotDisturbScope = { all: true } | { seshId: string }

/** What arrived while a Do not disturb that just ended was on, newest first. */
export interface DoNotDisturbEnded {
  notifications: SeshNotification[]
}

/** The time left until `until`, rounded up to the minute: "45 min", "1 h 20 min", "2 days". */
export function timeLeftText(until: number, now: number): string {
  const minutes = Math.max(1, Math.ceil((until - now) / MINUTE_MS))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours >= 48) return `${Math.floor(hours / 24)} days`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`
}

/** How long until the time-left text of `until` next changes, in milliseconds. */
export function nextTimeLeftChange(until: number, now: number): number {
  const left = until - now
  if (left <= 0) return MINUTE_MS
  return left % MINUTE_MS || MINUTE_MS
}

/** "3 things arrived while Do not disturb was on." for a count of at least one. */
export function arrivedText(count: number): string {
  return `${count} ${count === 1 ? 'thing' : 'things'} arrived while Do not disturb was on.`
}
