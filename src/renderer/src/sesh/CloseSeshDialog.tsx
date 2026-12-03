import { CircleStop, Moon, X } from 'lucide-react'
import { useState } from 'react'
import type { CloseAnswer, CloseQuestion } from '../../../shared/ipc'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'

interface CloseSeshDialogProps {
  question: CloseQuestion
  onAnswer: (answer: CloseAnswer, remember: boolean) => void
  onCancel: () => void
}

/** Asks, when sesh closes while seshes run, whether to keep them running or stop them. */
export function CloseSeshDialog({ question, onAnswer, onCancel }: CloseSeshDialogProps) {
  const [remember, setRemember] = useState(false)
  const { running, mayLackTray } = question
  return (
    <Dialog
      title={running === 1 ? '1 sesh is still running' : `${running} seshes are still running`}
      icon={Moon}
      onClose={onCancel}
      actions={
        <>
          <Button icon={X} label="Cancel" tooltip="Keep sesh open (Esc)" onClick={onCancel} />
          <Button
            icon={CircleStop}
            label="Stop them"
            tooltip="Stop every sesh now and close sesh; each is resumed with its history when sesh starts"
            variant="danger"
            onClick={() => onAnswer('stop', remember)}
          />
          <Button
            icon={Moon}
            label="Keep them running"
            tooltip="Close sesh and let the seshes carry on in the background"
            variant="primary"
            autoFocus
            onClick={() => onAnswer('keep', remember)}
          />
        </>
      }
    >
      <p>They can keep working while sesh is closed. The sesh icon by the clock shows them.</p>
      {mayLackTray && (
        <p>
          If your desktop shows no icons there, open sesh again to stop them: close them, or close sesh and stop them.
        </p>
      )}
      <label title="Do this every time without asking. You can change it in Settings.">
        <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember my
        choice
      </label>
    </Dialog>
  )
}
