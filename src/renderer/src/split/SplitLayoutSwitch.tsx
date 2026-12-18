import { Columns3, LayoutPanelTop } from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { layoutText, otherLayout } from '../../../shared/splits'
import { Button } from '../components/Button'
import { shownSplit, useAppStore } from '../store'
import { toggleSplitLayout } from './split-actions'

const NAMES = { columns: 'Columns', tiled: 'Tiled' } as const

/**
 * Says which layout the shown split is in, and switches it to the other one on a click. Shows only while a split is
 * shown.
 */
export function SplitLayoutSwitch() {
  const { split, tooNarrow } = useAppStore(
    useShallow((state) => ({ split: shownSplit(state), tooNarrow: state.splitTooNarrow })),
  )
  if (!split) return null
  const count = split.seshIds.length
  // Too narrow for its columns, the split is drawn tiled.
  const now = tooNarrow ? 'tiled' : split.layout
  const other = otherLayout(split.layout)
  const tooltip = tooNarrow
    ? `Tiled layout, as the window is too narrow for ${count} columns. Widen the window, or collapse the session list, to see the columns`
    : `${NAMES[now]} layout: the ${count} panes show as ${layoutText(count, now)}. Click for ${NAMES[other]}: ${layoutText(count, other)}`
  return (
    <Button
      icon={now === 'columns' ? Columns3 : LayoutPanelTop}
      label={NAMES[now]}
      data-split-layout-switch={now}
      aria-label={tooltip}
      aria-disabled={tooNarrow}
      tooltip={tooltip}
      onClick={() => {
        if (!tooNarrow) toggleSplitLayout()
      }}
    />
  )
}
