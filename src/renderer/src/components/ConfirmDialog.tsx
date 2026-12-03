import { TriangleAlert, X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'

interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmLabel: string
  confirmIcon: LucideIcon
  confirmTooltip: string
  onConfirm: () => void
  onCancel: () => void
}

/** Asks before something that ends running work. Enter confirms, Escape cancels. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  return (
    <Dialog
      title={props.title}
      icon={TriangleAlert}
      onClose={props.onCancel}
      actions={
        <>
          <Button icon={X} label="Cancel" tooltip="Keep everything as it is (Esc)" onClick={props.onCancel} />
          <Button
            icon={props.confirmIcon}
            label={props.confirmLabel}
            tooltip={`${props.confirmTooltip} (Enter)`}
            variant="danger"
            autoFocus
            onClick={props.onConfirm}
          />
        </>
      }
    >
      {props.children}
    </Dialog>
  )
}
