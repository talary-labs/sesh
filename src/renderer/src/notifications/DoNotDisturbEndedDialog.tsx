import { Bell, MoonStar, X } from 'lucide-react'
import type { SeshNotification } from '../../../shared/notifications'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { useNow } from '../hooks/useNow'
import { CLOCK_MS, NotificationRow } from './NotificationsPanel'
import styles from './NotificationsPanel.module.css'

interface DoNotDisturbEndedDialogProps {
  /** What arrived while Do not disturb was on, newest first. */
  arrived: SeshNotification[]
  onShowAll: () => void
  onClose: () => void
}

/** What arrived while a Do not disturb that just ended was on: one list, each entry a way to its sesh. */
export function DoNotDisturbEndedDialog({ arrived, onShowAll, onClose }: DoNotDisturbEndedDialogProps) {
  const now = useNow(CLOCK_MS)
  return (
    <Dialog
      title="While Do not disturb was on"
      icon={MoonStar}
      wide
      onClose={onClose}
      actions={
        <>
          <Button
            icon={Bell}
            label="All notifications"
            tooltip="Open the Notifications panel, which lists these with every earlier notification"
            onClick={onShowAll}
          />
          <span className={styles.spacer} />
          <Button
            icon={X}
            label="Close"
            tooltip="Close this list (Esc). Everything in it stays under Notifications"
            autoFocus
            onClick={onClose}
          />
        </>
      }
    >
      <p className={styles.intro}>
        Do not disturb ended. This arrived while it was on, newest first. Click one to go to its sesh.
      </p>
      <ul className={styles.list} aria-label="Arrived during Do not disturb">
        {arrived.map((notification) => (
          <NotificationRow key={notification.id} notification={notification} now={now} />
        ))}
      </ul>
    </Dialog>
  )
}
