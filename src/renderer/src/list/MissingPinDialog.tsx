import { FolderX, PinOff, X } from 'lucide-react'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'

interface MissingPinDialogProps {
  folder: string
  onUnpin: () => void
  onClose: () => void
}

/** A pin's folder cannot be found. Offers to unpin it; keeping it lets the pin work again once the folder is back. */
export function MissingPinDialog({ folder, onUnpin, onClose }: MissingPinDialogProps) {
  return (
    <Dialog
      title="The folder cannot be found"
      icon={FolderX}
      onClose={onClose}
      actions={
        <>
          <Button
            icon={X}
            label="Keep pin"
            tooltip="Keep the pin. It works again once the folder is back (Enter or Esc)"
            autoFocus
            onClick={onClose}
          />
          <Button
            icon={PinOff}
            label="Unpin"
            tooltip="Remove this pin. Seshes that ran in the folder stay in the list"
            variant="danger"
            onClick={onUnpin}
          />
        </>
      }
    >
      <p>{folder} cannot be opened. It may have been moved, deleted, or be on a drive that is not connected.</p>
      <p>No sesh was started. Keep the pin if the folder will be back, or unpin it.</p>
    </Dialog>
  )
}
