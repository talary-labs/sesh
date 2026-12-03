import { CircleAlert, CircleStop, X } from 'lucide-react'
import type { ConversationStatus } from '../../../shared/sesh'
import { statusText } from './sesh-labels'
import { Button } from '../components/Button'
import styles from './SeshView.module.css'

type EndedStatus = Extract<ConversationStatus, { state: 'ended' }>

interface EndedNoteProps {
  status: EndedStatus
  /** What the close button's tooltip says, with the shortcut where there is one. */
  closeTooltip: string
  onClose: () => void
}

/** Says that a sesh's conversation has ended, below its last screen, and offers to close the sesh. */
export function EndedNote({ status, closeTooltip, onClose }: EndedNoteProps) {
  return (
    <div className={styles.ended} role="status">
      {status.unexpected ? (
        <CircleAlert size={16} className={styles.unexpected} aria-hidden />
      ) : (
        <CircleStop size={16} aria-hidden />
      )}
      <span className={styles.endedText}>
        {statusText(status)}. Its last screen stays here to read. The conversation is kept.
      </span>
      <Button icon={X} label="Close sesh" tooltip={closeTooltip} onClick={onClose} />
    </div>
  )
}
