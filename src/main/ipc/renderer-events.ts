import type { WebContents } from 'electron'
import type { EventChannels } from '../../shared/ipc'

/** The part of a window's web contents that events are sent to. */
export type EventTarget = Pick<WebContents, 'send' | 'isDestroyed'>

/** Sends an event of the IPC contract to one window, if it is still there. */
export function sendTo<C extends keyof EventChannels>(
  target: EventTarget,
  channel: C,
  ...args: EventChannels[C]
): void {
  if (!target.isDestroyed()) target.send(channel, ...args)
}
