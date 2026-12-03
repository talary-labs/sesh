import {
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  ListFilter,
  MessageCircleQuestionMark,
  ShieldQuestion,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import {
  notificationKindText,
  notificationsFor,
  type NotificationKind,
  type SeshNotification,
} from '../../../shared/notifications'
import type { Sesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { seshNames } from '../../../shared/sesh-names'
import { useNow } from '../hooks/useNow'
import { fullDateTime, relativeTime } from '../list/relative-time'
import {
  clearDoneNotifications,
  goToNotification,
  markAllNotificationsDone,
  markNotificationDone,
  setNotificationsThisSeshOnly,
  setQuietNotifications,
} from './notification-actions'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import styles from './NotificationsPanel.module.css'

const KIND_ICONS: Record<NotificationKind, { icon: LucideIcon; className: string | undefined }> = {
  done: { icon: CircleCheck, className: styles.done },
  failed: { icon: CircleAlert, className: styles.problem },
  question: { icon: MessageCircleQuestionMark, className: styles.question },
  permission: { icon: ShieldQuestion, className: styles.question },
  ended: { icon: CircleAlert, className: styles.problem },
}

/** How often the times in the panel are brought up to date. */
const CLOCK_MS = 30_000

interface NotificationsPanelProps {
  notifications: SeshNotification[]
  quiet: boolean
  /** Whether the user chose to see the shown sesh's notifications only. */
  thisSeshOnly: boolean
  /** The shown sesh, or none when no sesh is shown. */
  shown: Sesh | undefined
  onClose: () => void
}

/** The notification history: when seshes finished, asked or stopped, newest first, each one a way back to its sesh. */
export function NotificationsPanel({ notifications, quiet, thisSeshOnly, shown, onClose }: NotificationsPanelProps) {
  const now = useNow(CLOCK_MS)
  const narrowedTo = thisSeshOnly ? shown : undefined
  const listed = notificationsFor(notifications, narrowedTo?.id)
  const anyDone = listed.some(({ done }) => done)
  const anyOpen = listed.some(({ done }) => !done)
  return (
    <Dialog
      title={narrowedTo ? `Notifications for ${seshNames(narrowedTo).name}` : 'Notifications'}
      icon={Bell}
      wide
      onClose={onClose}
      headerActions={<ThisSeshOnlySwitch on={thisSeshOnly} canNarrow={shown !== undefined} />}
      actions={
        <>
          <label
            className={styles.quiet}
            title="When on, sesh shows no desktop notifications. They are still listed here."
          >
            <input type="checkbox" checked={quiet} onChange={(event) => setQuietNotifications(event.target.checked)} />
            {quiet ? <BellOff size={16} aria-hidden /> : <Bell size={16} aria-hidden />}
            Quiet mode
          </label>
          <span className={styles.spacer} />
          <Button
            icon={CheckCheck}
            label="Mark all done"
            tooltip={
              narrowedTo ? "Mark this sesh's notifications done and read" : 'Mark every notification done and read'
            }
            disabled={!anyOpen}
            onClick={() => markAllNotificationsDone(narrowedTo?.id)}
          />
          <Button
            icon={Trash2}
            label="Clear done"
            tooltip={
              narrowedTo
                ? "Remove this sesh's notifications marked done from the list"
                : 'Remove the notifications marked done from the list'
            }
            disabled={!anyDone}
            onClick={() => clearDoneNotifications(narrowedTo?.id)}
          />
          <Button icon={X} label="Close" tooltip="Close the notifications (Esc)" onClick={onClose} />
        </>
      }
    >
      {listed.length === 0 && narrowedTo ? (
        <p className={styles.empty}>
          Nothing from this sesh yet. When it finishes its turn, asks you something, needs your permission or stops
          while you are not looking at it, it is listed here. Turn off This sesh only (the filter at the top) to see
          every sesh&apos;s notifications.
        </p>
      ) : listed.length === 0 ? (
        <p className={styles.empty}>
          Nothing yet. When a sesh you are not looking at finishes its turn, asks you something, needs your permission
          or stops, it is listed here, newest first, and sesh shows a desktop notification. Click one to go to its sesh.
        </p>
      ) : (
        <ul className={styles.list} aria-label="Notifications">
          {listed.map((notification) => (
            <NotificationRow key={notification.id} notification={notification} now={now} />
          ))}
        </ul>
      )}
    </Dialog>
  )
}

/** Narrows the panel and the unread count to the shown sesh; it cannot be pressed while no sesh is shown. */
function ThisSeshOnlySwitch({ on, canNarrow }: { on: boolean; canNarrow: boolean }) {
  const tooltip = !canNarrow
    ? 'This sesh only: open or show a sesh to see only its notifications'
    : on
      ? "This sesh only is on: the list and the unread count show only the shown sesh's notifications. Click to show every sesh's"
      : "This sesh only: show only the shown sesh's notifications, here and in the unread count"
  return (
    <Button
      icon={ListFilter}
      aria-label="This sesh only"
      aria-pressed={canNarrow && on}
      disabled={!canNarrow}
      tooltip={tooltip}
      onClick={() => setNotificationsThisSeshOnly(!on)}
    />
  )
}

function NotificationRow({ notification, now }: { notification: SeshNotification; now: Date }) {
  const { kind, title, folder, preview, at, read, done, colour } = notification
  const { icon: Icon, className } = KIND_ICONS[kind]
  const what = notificationKindText(kind)
  return (
    <li
      className={styles.row}
      data-notification-id={notification.id}
      data-read={read}
      data-done={done}
      style={{ '--sesh-colour': colour === undefined ? 'transparent' : seshColour(colour).background } as CSSProperties}
    >
      <button
        type="button"
        className={styles.go}
        title={`Go to this sesh\n${title}\n${folder}`}
        onClick={() => goToNotification(notification)}
      >
        <span className={styles.colour} aria-hidden />
        <Icon size={16} className={className} role="img" aria-label={what} />
        <span className={styles.text}>
          <span className={styles.heading}>
            <span className={styles.title}>{title}</span>
            <span className={styles.what}>{done ? `${what}, done` : what}</span>
            <time className={styles.time} dateTime={at} title={fullDateTime(at)}>
              {relativeTime(at, now)}
            </time>
          </span>
          <span className={styles.folder}>{folder}</span>
          {preview && <span className={styles.preview}>{preview}</span>}
        </span>
      </button>
      {!done && (
        <Button
          icon={Check}
          label="Done"
          tooltip="Mark this notification done. Clear done removes it from the list"
          onClick={() => markNotificationDone(notification.id)}
        />
      )}
    </li>
  )
}
