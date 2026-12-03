import { CircleAlert, FolderOpen, Settings as SettingsIcon, X } from 'lucide-react'
import type { LaunchProblem } from '../../../shared/sesh'
import { Button } from './Button'
import { Dialog } from './Dialog'

const TITLES: Record<LaunchProblem['kind'], string> = {
  'agent-not-found': 'Claude Code was not found',
  'folder-unavailable': 'The folder cannot be opened',
  'launch-failed': 'Claude Code could not start',
  'conversation-missing': 'The conversation cannot be found',
}

const OUTCOMES: Record<ProblemDialogProps['action'], string> = {
  start: 'No sesh was started.',
  open: 'Nothing was opened.',
}

interface ProblemDialogProps {
  problem: LaunchProblem
  /** What could not be done: starting a new sesh, or opening an entry of the list. */
  action: 'start' | 'open'
  onClose: () => void
  onOpenSettings: () => void
  onChooseFolder: () => void
}

/** Why a sesh could not start or open, with the step that fixes it. No sesh is left behind. */
export function ProblemDialog(props: ProblemDialogProps) {
  const { problem, onClose } = props
  return (
    <Dialog
      title={TITLES[problem.kind]}
      icon={CircleAlert}
      onClose={onClose}
      actions={
        <>
          <Button icon={X} label="Close" tooltip="Close this message (Esc)" onClick={onClose} />
          <FixButton {...props} />
        </>
      }
    >
      <p>{problem.message}</p>
      <p>{OUTCOMES[props.action]}</p>
    </Dialog>
  )
}

/** The step that most often fixes the problem. */
function FixButton({ problem, onOpenSettings, onChooseFolder }: ProblemDialogProps) {
  switch (problem.kind) {
    case 'folder-unavailable':
      return (
        <Button
          icon={FolderOpen}
          label="Choose another folder"
          tooltip="Pick a different folder for a new sesh"
          variant="primary"
          autoFocus
          onClick={onChooseFolder}
        />
      )
    case 'conversation-missing':
      return null
    case 'agent-not-found':
    case 'launch-failed':
      return (
        <Button
          icon={SettingsIcon}
          label="Open settings"
          tooltip="Set where Claude Code is installed"
          variant="primary"
          autoFocus
          onClick={onOpenSettings}
        />
      )
  }
}
