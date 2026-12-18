/**
 * Why a sesh needs the user: a turn finished or failed, the agent asks or needs permission, or it stopped. During Do
 * not disturb also: a page or file opened in the background, or is held until the user says yes.
 */
export type NotificationKind = 'done' | 'failed' | 'question' | 'permission' | 'ended' | 'opened' | 'held'

/** One moment a sesh needed the user, as kept in the notification history. */
export interface SeshNotification {
  id: string
  seshId: string
  /** The sesh's title, or its folder's name while it had none, when the moment happened. */
  title: string
  folder: string
  /** The sesh's colour (see `SESH_COLOURS`), when it had one. */
  colour?: number
  kind: NotificationKind
  /** What the agent last said or asked, or the page or file opened, as plain text; empty when nothing could be read. */
  preview: string
  /** When it happened, as an ISO time. */
  at: string
  read: boolean
  done: boolean
}

const KIND_TEXT: Record<NotificationKind, string> = {
  done: 'Finished its turn',
  failed: 'Stopped its turn with an error',
  question: 'Asks you something',
  permission: 'Needs your permission',
  ended: 'Conversation ended unexpectedly',
  opened: 'Opened in the background',
  held: 'Waits for your yes to open',
}

/** What happened, in words. */
export function notificationKindText(kind: NotificationKind): string {
  return KIND_TEXT[kind]
}

export function isNotificationKind(value: unknown): value is NotificationKind {
  return typeof value === 'string' && Object.hasOwn(KIND_TEXT, value)
}

/** How many notifications the user has not read. */
export function unreadCount(notifications: readonly SeshNotification[]): number {
  return notifications.filter(({ read }) => !read).length
}

/** The notifications of one sesh, or all of them when no sesh is given. */
export function notificationsFor(
  notifications: readonly SeshNotification[],
  seshId: string | undefined,
): readonly SeshNotification[] {
  return seshId === undefined ? notifications : notifications.filter((notification) => notification.seshId === seshId)
}
