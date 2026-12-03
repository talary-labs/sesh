import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { splitPart } from '../../../shared/list-panels'
import styles from './ListPanels.module.css'

/** Height change for each arrow key press, in pixels. */
const KEY_STEP = 16

interface SplitBarProps {
  /** The bar's accessible name. */
  label: string
  /** Hover text saying how to use the bar. */
  tooltip: string
  /** The upper part's current share of the pair, 0 to 1. */
  part: number
  /** The pixel heights of the upper part and of both parts together, or null when they are not drawn. */
  measure: () => { above: number; pair: number } | null
  /** The least heights of the upper and lower parts, in pixels. */
  mins: readonly [number, number]
  /** Called with the upper part's new share while dragging (`done` false) and once it is settled (`done` true). */
  onResize: (part: number, done: boolean) => void
}

/** A bar between two parts stacked above each other: drag it, or focus it and use the arrow keys, to share their height. */
export function SplitBar({ label, tooltip, part, measure, mins, onResize }: SplitBarProps) {
  const drag = useRef<{ startY: number; above: number; pair: number; last: number } | null>(null)

  const partAt = (above: number, pair: number): number => splitPart(above, pair, mins[0], mins[1])

  // The window follows the pointer, not the bar, since the bar moves under the pointer as the parts are drawn anew.
  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    const sizes = measure()
    if (!sizes || event.button !== 0) return
    event.preventDefault()
    drag.current = { startY: event.clientY, ...sizes, last: part }
    const onMove = (move: globalThis.PointerEvent): void => {
      const current = drag.current
      if (!current) return
      current.last = partAt(current.above + move.clientY - current.startY, current.pair)
      onResize(current.last, false)
    }
    const onUp = (): void => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
      if (drag.current) onResize(drag.current.last, true)
      drag.current = null
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = event.key === 'ArrowDown' ? KEY_STEP : event.key === 'ArrowUp' ? -KEY_STEP : 0
    const sizes = measure()
    if (step === 0 || !sizes) return
    event.preventDefault()
    onResize(partAt(sizes.above + step, sizes.pair), true)
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(part * 100)}
      tabIndex={0}
      title={tooltip}
      className={styles.resizeBar}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
    />
  )
}
