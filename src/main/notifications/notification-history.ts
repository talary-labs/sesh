import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { isNotificationKind, type SeshNotification } from '../../shared/notifications'
import type { ReportProblem } from '../app/notices'
import { isRecord } from '../persistence/json-file'
import { VersionedStore } from '../persistence/versioned-store'

/** The most notifications kept; the oldest go first. */
export const HISTORY_SIZE = 200

/** Changes come in bursts (marking several read); they are saved once they pause. */
const SAVE_DELAY_MS = 500

/** A notification as it comes in: the history gives it its id, and it starts unread and not done. */
export type NewNotification = Omit<SeshNotification, 'id' | 'read' | 'done'>

/**
 * The notifications sesh showed, newest first, kept in the user data folder across restarts. Emits 'changed' with
 * every notification after any change.
 */
export class NotificationHistory extends EventEmitter<{ changed: [SeshNotification[]] }> {
  private readonly store: VersionedStore<SeshNotification[]>

  constructor(userDataDir: string, report: ReportProblem) {
    super()
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'notifications.json'),
        what: 'Your notification history',
        version: 1,
        field: 'notifications',
        parse: (saved) => (Array.isArray(saved) ? saved.filter(isSeshNotification).slice(0, HISTORY_SIZE) : undefined),
        initial: () => [],
      },
      report,
    )
  }

  list(): SeshNotification[] {
    return this.store.value.map((notification) => ({ ...notification }))
  }

  add(notification: NewNotification): SeshNotification {
    const added: SeshNotification = { ...notification, id: randomUUID(), read: false, done: false }
    this.change([added, ...this.store.value].slice(0, HISTORY_SIZE))
    return added
  }

  /** Marks one notification read. */
  markRead(id: string): void {
    this.changeEach((notification) => (notification.id === id ? { ...notification, read: true } : notification))
  }

  /** Marks every notification of a sesh read, as the user looks at it. */
  markSeshRead(seshId: string): void {
    this.changeEach((notification) => (notification.seshId === seshId ? { ...notification, read: true } : notification))
  }

  /** Marks one notification done, and so read. */
  markDone(id: string): void {
    this.changeEach((notification) =>
      notification.id === id ? { ...notification, read: true, done: true } : notification,
    )
  }

  /** Marks every notification done, or only a sesh's when one is given. */
  markAllDone(seshId?: string): void {
    this.changeEach((notification) =>
      ofSesh(notification, seshId) ? { ...notification, read: true, done: true } : notification,
    )
  }

  /** Removes the done notifications, or only a sesh's when one is given. */
  clearDone(seshId?: string): void {
    this.change(this.store.value.filter((notification) => !(notification.done && ofSesh(notification, seshId))))
  }

  /** Saves a change still waiting, for example when sesh quits. */
  flush(): void {
    this.store.flush()
  }

  private changeEach(change: (notification: SeshNotification) => SeshNotification): void {
    this.change(this.store.value.map(change))
  }

  private change(next: SeshNotification[]): void {
    if (this.store.set(next, SAVE_DELAY_MS)) this.emit('changed', this.list())
  }
}

function ofSesh(notification: SeshNotification, seshId: string | undefined): boolean {
  return seshId === undefined || notification.seshId === seshId
}

function isSeshNotification(value: unknown): value is SeshNotification {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.seshId === 'string' &&
    typeof value.title === 'string' &&
    typeof value.folder === 'string' &&
    (value.colour === undefined || (Number.isInteger(value.colour) && (value.colour as number) >= 0)) &&
    isNotificationKind(value.kind) &&
    typeof value.preview === 'string' &&
    typeof value.at === 'string' &&
    typeof value.read === 'boolean' &&
    typeof value.done === 'boolean'
  )
}
