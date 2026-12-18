import type { LucideIcon } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import styles from './Dialog.module.css'

interface DialogProps {
  title: string
  icon?: LucideIcon
  children: ReactNode
  actions: ReactNode
  /** Controls at the right of the title, for what changes the whole dialog. */
  headerActions?: ReactNode
  /** Called for Escape as well as for the dialog's own buttons. */
  onClose: () => void
  /** For a dialog that needs more room than the usual width. */
  wide?: boolean
  /** For a dialog that shows pages and pictures: most of the window. */
  large?: boolean
}

/** A modal dialog. It is open while it is rendered. */
export function Dialog({
  title,
  icon: Icon,
  children,
  actions,
  headerActions,
  onClose,
  wide = false,
  large = false,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${large ? styles.large : wide ? styles.wide : ''}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className={styles.header}>
        {Icon && <Icon size={20} aria-hidden />}
        <h2 className={styles.title}>{title}</h2>
        {headerActions && <div className={styles.headerActions}>{headerActions}</div>}
      </header>
      <div className={styles.body}>{children}</div>
      <footer className={styles.actions}>{actions}</footer>
    </dialog>
  )
}
