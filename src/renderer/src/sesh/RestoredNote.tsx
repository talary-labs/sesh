import { CircleAlert, CircleStop, RotateCw, X } from 'lucide-react'
import { useState } from 'react'
import type { ConversationStatus } from '../../../shared/sesh'
import { Button } from '../components/Button'
import { ResumeButton } from './ResumeButton'
import styles from './RestoredNote.module.css'

type RestoredStatus = Extract<ConversationStatus, { state: 'ended' }> & { restored: { problem?: string } }

interface RestoredNoteProps {
  seshId: string
  status: RestoredStatus
  /** What the close button's tooltip says, with the shortcut where there is one. */
  closeTooltip: string
  onRetry: () => void
  onClose: () => void
}

/**
 * Takes the place of the conversation's screen in a sesh brought back without running its conversation: says why, and
 * offers to try again when something was wrong, or to close the sesh.
 */
export function RestoredNote({ seshId, status, closeTooltip, onRetry, onClose }: RestoredNoteProps) {
  const { problem } = status.restored
  const [resumeProblem, setResumeProblem] = useState<string>()
  return (
    <div className={styles.note} role="status" data-testid="restored-note">
      {problem === undefined ? (
        <>
          <CircleStop size={28} aria-hidden />
          <h2 className={styles.title}>This conversation had ended</h2>
          <p className={styles.text}>
            It had ended before sesh last closed, so nothing was started again. The conversation is kept: resume it to
            carry on.
          </p>
          {resumeProblem && <p className={styles.text}>sesh could not resume the conversation: {resumeProblem}</p>}
        </>
      ) : (
        <>
          <CircleAlert size={28} className={styles.problem} aria-hidden />
          <h2 className={styles.title}>This sesh could not be brought back</h2>
          <p className={styles.text}>{problem}</p>
        </>
      )}
      <div className={styles.actions}>
        {problem === undefined && <ResumeButton seshId={seshId} onProblem={setResumeProblem} />}
        {problem !== undefined && (
          <Button
            icon={RotateCw}
            label="Try again"
            tooltip="Try again to resume this sesh's conversation and terminals"
            variant="primary"
            onClick={onRetry}
          />
        )}
        <Button icon={X} label="Close sesh" tooltip={closeTooltip} onClick={onClose} />
      </div>
    </div>
  )
}

/** Whether a status is that of a sesh brought back without running its conversation. */
export function isRestoredStatus(status: ConversationStatus): status is RestoredStatus {
  return status.state === 'ended' && status.restored !== undefined
}
