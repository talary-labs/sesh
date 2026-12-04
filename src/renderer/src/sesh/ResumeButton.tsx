import { RotateCw } from 'lucide-react'
import { useState } from 'react'
import { errorMessage } from '../../../shared/errors'
import { Button } from '../components/Button'

interface ResumeButtonProps {
  seshId: string
  /** Called with why the conversation could not start again. */
  onProblem: (problem: string) => void
}

/** Starts a sesh's ended conversation again in place, keeping the sesh's other tabs. */
export function ResumeButton({ seshId, onProblem }: ResumeButtonProps) {
  const [busy, setBusy] = useState(false)
  const resume = async (): Promise<void> => {
    setBusy(true)
    try {
      const problem = await window.sesh.seshes.resume(seshId)
      if (problem) onProblem(problem)
    } catch (error) {
      onProblem(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button
      icon={RotateCw}
      label="Resume"
      tooltip="Resume this conversation here, with its history. The sesh's other tabs stay as they are"
      variant="primary"
      disabled={busy}
      data-resume-conversation
      onClick={() => void resume()}
    />
  )
}
