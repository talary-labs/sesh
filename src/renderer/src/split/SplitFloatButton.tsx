import { SquareArrowOutUpRight } from 'lucide-react'
import { Button } from '../components/Button'
import { shortcutKey } from '../shortcuts'
import { shownSplit, useAppStore } from '../store'
import { floatSplit } from './split-actions'

/** Floats the shown split in a window of its own. Shows in the main window only, while a split is shown. */
export function SplitFloatButton() {
  const splitId = useAppStore((state) => (state.ownSplitId === null ? shownSplit(state)?.id : undefined))
  if (splitId === undefined) return null
  return (
    <Button
      icon={SquareArrowOutUpRight}
      label="Float split"
      data-float-split={splitId}
      tooltip={`Float this split in a window of its own, to put on another screen. This window then shows another sesh. Dock it back from that window (${shortcutKey('float-split')})`}
      onClick={() => floatSplit(splitId)}
    />
  )
}
