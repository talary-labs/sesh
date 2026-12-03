import type { RefObject } from 'react'
import { resizePair, type PanelPlace } from '../../../shared/list-panels'
import { SplitBar } from './SplitBar'

/** The least height a place keeps when a bar is moved: its title bar and about two rows. */
const PLACE_MIN_HEIGHT = 64

const MINS = [PLACE_MIN_HEIGHT, PLACE_MIN_HEIGHT] as const

interface PanelResizeBarProps {
  places: readonly PanelPlace[]
  /** The place above the bar; the one below is the next. */
  upper: number
  /** Names the two places, for the bar's label. */
  names: [string, string]
  /** Holds the places, in order, as its `[data-panel-place]` children. */
  stack: RefObject<HTMLDivElement | null>
  /** Called while dragging (`done` false) and once the heights are settled (`done` true). */
  onResize: (places: PanelPlace[], done: boolean) => void
}

/** The bar between two stacked places, sharing their height. */
export function PanelResizeBar({ places, upper, names, stack, onResize }: PanelResizeBarProps) {
  const measure = (): { above: number; pair: number } | null => {
    const elements = stack.current?.querySelectorAll<HTMLElement>(':scope > [data-panel-place]')
    const above = elements?.[upper]?.getBoundingClientRect().height
    const below = elements?.[upper + 1]?.getBoundingClientRect().height
    return above === undefined || below === undefined ? null : { above, pair: above + below }
  }

  const above = places[upper]?.size ?? 0
  const below = places[upper + 1]?.size ?? 0
  return (
    <SplitBar
      label={`Resize ${names[0]} and ${names[1]}`}
      tooltip={`Drag to share the height between ${names[0]} and ${names[1]}, or focus it and use the up and down arrow keys`}
      part={above / (above + below || 1)}
      measure={measure}
      mins={MINS}
      // Only the two places beside the bar change while it moves, so their shares always add up the same.
      onResize={(part, done) => onResize(resizePair(places, upper, part), done)}
    />
  )
}
