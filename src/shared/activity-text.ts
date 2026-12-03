import { NO_BACKGROUND_WORK, type BackgroundCounts, type ShownActivity } from './sesh'

const ACTIVITY_TEXT: Record<Exclude<ShownActivity, 'background'>, string> = {
  working: 'Claude is working',
  question: 'Claude is waiting for your answer or permission',
  done: 'Claude finished its turn. Show this sesh to see what it did',
}

/** What a sesh's agent does, in words. `background` is what it still runs in the background. */
export function activityText(activity: ShownActivity, background: BackgroundCounts = NO_BACKGROUND_WORK): string {
  return activity === 'background' ? backgroundText(background) : ACTIVITY_TEXT[activity]
}

/** Such as "Claude is free. 3 helper agents and 1 background command are still running". */
export function backgroundText({ agents, commands, other }: BackgroundCounts): string {
  const parts = [counted(agents, 'helper agent'), counted(commands, 'background command')].filter(
    (part) => part !== undefined,
  )
  const otherPart = counted(other, parts.length > 0 ? 'other background task' : 'background task')
  if (otherPart) parts.push(otherPart)
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : (parts[0] ?? '')
  const verb = agents + commands + other === 1 ? 'is' : 'are'
  return `Claude is free. ${list} ${verb} still running`
}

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
