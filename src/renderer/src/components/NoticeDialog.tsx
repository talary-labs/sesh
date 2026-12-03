import { Check, Info } from 'lucide-react'
import { Button } from './Button'
import { Dialog } from './Dialog'

/** Something the main process found that the user should know, such as saved data it could not read. */
export function NoticeDialog({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <Dialog
      title="sesh needs you to know"
      icon={Info}
      onClose={onClose}
      actions={<Button icon={Check} label="OK" tooltip="Close this message (Enter)" autoFocus onClick={onClose} />}
    >
      <p>{message}</p>
    </Dialog>
  )
}
