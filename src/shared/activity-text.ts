import { NO_BACKGROUND_WORK, type AgentWait, type BackgroundCounts, type ShownActivity } from './sesh'

/** Background work as its text needs it: the counts, and the declared wait if any. */
type CountsAndWait = BackgroundCounts & { wait?: AgentWait }

const ACTIVITY_TEXT: Record<Exclude<ShownActivity, 'background'>, string> = {
  working: 'Claude is working',
  question: 'Claude is waiting for your answer or permission',
  done: 'Claude finished its turn. Show this sesh to see what it did',
}

/** What a sesh's agent does, in words. `background` is what it still runs in the background. */
export function activityText(activity: ShownActivity, background: CountsAndWait = NO_BACKGROUND_WORK): string {
  return activity === 'background' ? backgroundText(background) : ACTIVITY_TEXT[activity]
}

/**
 * Such as "Claude is free. 3 helper agents and 1 background command are still running", followed by the declared wait,
 * such as "Waiting for CI run until 14:30".
 */
export function backgroundText({ agents, commands, other, wait }: CountsAndWait, now = Date.now()): string {
  const waiting = wait ? `. ${waitText(wait, now)}` : ''
  if (agents + commands + other === 0) return `Claude is free${waiting}`
  const parts = [counted(agents, 'helper agent'), counted(commands, 'background command')].filter(
    (part) => part !== undefined,
  )
  const otherPart = counted(other, parts.length > 0 ? 'other background task' : 'background task')
  if (otherPart) parts.push(otherPart)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '')
  const verb = agents + commands + other === 1 ? 'is' : 'are'
  return `Claude is free. ${list} ${verb} still running${waiting}`
}

/** Such as "Waiting for CI run on GitHub until 14:30", or "Waiting until 14:30" without a reason. */
export function waitText(wait: AgentWait, now = Date.now()): string {
  return `Waiting${wait.reason ? ` for ${wait.reason}` : ''} until ${clockText(wait.until, now)}`
}

/** A time of day such as "14:30", with the date before it when it is not on the day of `now`, such as "7 Dec 09:05". */
export function clockText(at: number, now = Date.now()): string {
  const date = new Date(at)
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  if (date.toDateString() === new Date(now).toDateString()) return time
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${time}`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function counted(count: number, noun: string): string | undefined {
  if (count === 0) return undefined
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** A running time, such as "1h 31m 0s", "13m 18s" or "45s". */
export function durationText(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}
