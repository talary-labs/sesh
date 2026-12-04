import { CircleAlert, CircleStop, X } from 'lucide-react'
import { useState } from 'react'
import type { ConversationStatus } from '../../../shared/sesh'
import { statusText } from './sesh-labels'
import { Button } from '../components/Button'
import { ResumeButton } from './ResumeButton'
import styles from './SeshView.module.css'

type EndedStatus = Extract<ConversationStatus, { state: 'ended' }>

interface EndedNoteProps {
  seshId: string
  status: EndedStatus
  /** What the close button's tooltip says, with the shortcut where there is one. */
  closeTooltip: string
  onClose: () => void
}

/**
 * Says that a sesh's conversation has ended, below its last screen, and offers to resume it in place or to close the
 * sesh.
 */
export function EndedNote({ seshId, status, closeTooltip, onClose }: EndedNoteProps) {
  const [problem, setProblem] = useState<string>()
  return (
    <div className={styles.ended} role="status">
      {status.unexpected || problem ? (
        <CircleAlert size={16} className={styles.unexpected} aria-hidden />
      ) : (
        <CircleStop size={16} aria-hidden />
      )}
      <span className={styles.endedText}>
        {problem
          ? `sesh could not resume the conversation: ${problem}`
          : `${statusText(status)}. Its last screen stays here to read. The conversation is kept.`}
      </span>
      {/* A sesh that could not be restored offers Try again in the main window instead. */}
      {status.restored?.problem === undefined && <ResumeButton seshId={seshId} onProblem={setProblem} />}
      <Button icon={X} label="Close sesh" tooltip={closeTooltip} onClick={onClose} />
    </div>
  )
}
