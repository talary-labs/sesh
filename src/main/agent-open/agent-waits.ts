import { clockText } from '../../shared/activity-text'
import { MIN_WAIT_MS, waitReason, type AgentWait } from '../../shared/sesh'
import { waitLimitMs, type WaitLimit } from '../../shared/settings'
import type { OpenAnswer } from './protocol'

export interface AgentWaitsOptions {
  /** The longest wait the user allows. */
  limit(): WaitLimit
  /** Whether the sesh keeps the PC awake while it works, by its own switch or the setting. */
  keepsAwake(seshId: string): boolean
  seshes: {
    declareWait(seshId: string, wait: AgentWait): boolean
    endWait(seshId: string): boolean
  }
  now?: () => number
}

export const NOT_RUNNING_MESSAGE = "This sesh's conversation is not running, so sesh cannot count a wait for it."
export const ENDED_MESSAGE = 'The wait is over: sesh no longer counts this sesh as waiting.'
export const NO_WAIT_MESSAGE = 'This sesh had no wait to end.'

/** Counts the wait the agent in a sesh declares for work outside this PC, or ends it, and tells the agent what came of it. */
export class AgentWaits {
  constructor(private readonly options: AgentWaitsOptions) {}

  /** `target` is the wait's minutes, empty for the longest allowed, or `done`; `args` holds what it waits for. */
  handle(seshId: string, target: string, args: readonly string[]): OpenAnswer {
    const { seshes } = this.options
    if (target === 'done') {
      return { outcome: 'waiting', message: seshes.endWait(seshId) ? ENDED_MESSAGE : NO_WAIT_MESSAGE }
    }
    const asked = target === '' ? undefined : Number(target) * 60_000
    if (asked !== undefined && !(asked >= MIN_WAIT_MS && Number.isFinite(asked))) {
      return { outcome: 'problem', message: `"${target}" is not a number of minutes sesh can wait: give 1 or more.` }
    }
    const now = this.options.now?.() ?? Date.now()
    const limit = waitLimitMs(this.options.limit())
    const length = Math.min(asked ?? limit, limit)
    const reason = waitReason(args[0])
    const wait: AgentWait = { until: now + length, startedAt: now, ...(reason ? { reason } : {}) }
    if (!seshes.declareWait(seshId, wait)) return { outcome: 'problem', message: NOT_RUNNING_MESSAGE }
    return {
      outcome: 'waiting',
      message: waitMessage(wait, { asked, limit, keepsAwake: this.options.keepsAwake(seshId), now }),
    }
  }
}

/** What the agent is told of a wait sesh counts: until when, whether it was cut, and whether the PC stays awake. */
export function waitMessage(
  wait: AgentWait,
  { asked, limit, keepsAwake, now }: { asked: number | undefined; limit: number; keepsAwake: boolean; now: number },
): string {
  const what = wait.reason ? ` for ${wait.reason}` : ''
  const lines = [
    `sesh counts this sesh as waiting${what} until ${clockText(wait.until, now)} (${lengthText(wait.until - now)} from now).`,
  ]
  if (asked === undefined)
    lines.push(`No time was given, so this is the longest a wait may last (${lengthText(limit)}).`)
  else if (asked > limit) {
    lines.push(
      `You asked for ${lengthText(asked)}, which was cut to the longest a wait may last (${lengthText(limit)}).`,
    )
  }
  lines.push(
    keepsAwake
      ? 'The PC stays awake until then.'
      : 'This sesh does not keep the PC awake, so the PC may sleep meanwhile. The user can turn that on with the sesh\'s keep-awake switch (the cup beside its name) or the setting "Keep the PC awake while seshes work".',
  )
  lines.push('Run sesh-wait --done when the wait is over or you carry on.')
  return lines.join('\n')
}

/** A length of time such as "90 minutes", "2 hours" or "2 hours 30 minutes". */
export function lengthText(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const plural = (count: number, unit: string): string => `${count} ${unit}${count === 1 ? '' : 's'}`
  if (rest === 0) return plural(hours, 'hour')
  if (minutes < 120) return plural(minutes, 'minute')
  return `${plural(hours, 'hour')} ${plural(rest, 'minute')}`
}
