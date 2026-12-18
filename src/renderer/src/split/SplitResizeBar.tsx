import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Bar } from './pane-rects'
import styles from './Split.module.css'

/** How far one arrow key press moves a bar, as a share of the split. */
const KEY_STEP = 0.02

interface SplitResizeBarProps {
  bar: Bar
  /** The size of the split's area in pixels, along the bar's direction of travel. */
  extent: () => number
  /** How far the bar may move from where it is, as shares: at most this far back and this far on. */
  range: { back: number; on: number }
  /** Called once with how far the bar moved, as a share of the split, when a drag ends or an arrow key is pressed. */
  onMove: (delta: number) => void
  /** Called for a double-click: the two sides become equal. */
  onEven: () => void
}

/**
 * A bar between two panes or two rows of a split. Dragging moves only the bar; the panes take their new size when it
 * is let go, so each terminal is resized once.
 */
export function SplitResizeBar({ bar, extent, range, onMove, onEven }: SplitResizeBarProps) {
  const [offset, setOffset] = useState<number | null>(null)
  const latest = useRef(0)
  const across = bar.kind === 'column'
  const clamp = (delta: number): number => Math.min(Math.max(delta, -range.back), range.on)
  // A drag outlives the render it started in: it ends with the handler and the range of the split as it is then.
  const current = useRef({ onMove, clamp })
  useEffect(() => {
    current.current = { onMove, clamp }
  })
  /** Ends a drag in progress without applying it, set while one is. */
  const cancel = useRef<(() => void) | null>(null)
  // A bar taken away mid-drag, as when the split changes shape, drops the drag.
  useEffect(() => () => cancel.current?.(), [])

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    const size = extent()
    if (event.button !== 0 || size <= 0) return
    event.preventDefault()
    const start = across ? event.clientX : event.clientY
    latest.current = 0
    setOffset(0)
    const onPointerMove = (move: globalThis.PointerEvent): void => {
      latest.current = current.current.clamp(((across ? move.clientX : move.clientY) - start) / size)
      setOffset(latest.current)
    }
    const stop = (apply: boolean): void => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerCancel)
      cancel.current = null
      setOffset(null)
      if (apply && latest.current !== 0) current.current.onMove(latest.current)
    }
    cancel.current = () => stop(false)
    const onPointerUp = (): void => stop(true)
    const onPointerCancel = (): void => stop(false)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerCancel)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const back = across ? 'ArrowLeft' : 'ArrowUp'
    const on = across ? 'ArrowRight' : 'ArrowDown'
    const step = event.key === on ? KEY_STEP : event.key === back ? -KEY_STEP : 0
    if (step === 0) return
    event.preventDefault()
    const delta = clamp(step)
    if (delta !== 0) onMove(delta)
  }

  const at = `${(bar.at + (offset ?? 0)) * 100}%`
  const place = across ? { left: at, top: `${bar.top * 100}%`, height: `${bar.height * 100}%` } : { top: at }
  return (
    <div
      role="separator"
      aria-orientation={across ? 'vertical' : 'horizontal'}
      aria-label={across ? 'Resize the panes beside this bar' : 'Resize the two rows'}
      tabIndex={0}
      title={
        across
          ? 'Drag to resize the two panes, or focus and use the left and right arrow keys. Double-click to make them equal'
          : 'Drag to resize the two rows, or focus and use the up and down arrow keys. Double-click to make them equal'
      }
      className={styles.bar}
      style={place}
      data-kind={bar.kind}
      data-split-bar={bar.kind === 'column' ? `column-${bar.row}-${bar.index}` : 'row'}
      data-dragging={offset !== null}
      onPointerDown={onPointerDown}
      onDoubleClick={onEven}
      onKeyDown={onKeyDown}
    />
  )
}
