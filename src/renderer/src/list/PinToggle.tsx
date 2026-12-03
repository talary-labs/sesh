import { Pin } from 'lucide-react'
import styles from './FolderGroup.module.css'

interface PinToggleProps {
  /** What it pins, for screen readers, which hear whether it is on from its pressed state. */
  what: 'folder' | 'conversation'
  /** Whether the folder or conversation is pinned itself, not only shown because of another pin. */
  pinned: boolean
  tooltip: string
  /** Set while there is nothing to pin, such as a sesh before its first conversation. */
  disabled?: boolean
  onToggle: () => void
}

/** The small pin at the left of a folder or row in Pinned: lit when pinned itself, a click pins or unpins it. */
export function PinToggle({ what, pinned, tooltip, disabled = false, onToggle }: PinToggleProps) {
  return (
    <button
      type="button"
      className={styles.pinToggle}
      aria-pressed={pinned}
      aria-label={`Pin ${what}`}
      title={tooltip}
      disabled={disabled}
      data-pin-toggle
      onClick={onToggle}
    >
      <Pin size={12} aria-hidden />
    </button>
  )
}
