import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { LIST_WIDTH_MAX, LIST_WIDTH_MIN, clampListWidth } from '../../../shared/sesh-list'
import styles from './Sidebar.module.css'

/** Width change for each arrow key press. */
const KEY_STEP = 16

interface ResizeHandleProps {
  width: number
  /** Called while dragging (`done` false) and once the width is settled (`done` true). */
  onResize: (width: number, done: boolean) => void
}

/** The list's right edge: drag it, or focus it and use the arrow keys, to change the list's width. */
export function ResizeHandle({ width, onResize }: ResizeHandleProps) {
  const drag = useRef<{ startX: number; startWidth: number; width: number } | null>(null)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startWidth: width, width }
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!drag.current) return
    drag.current.width = clampListWidth(drag.current.startWidth + event.clientX - drag.current.startX)
    onResize(drag.current.width, false)
  }
  const onPointerUp = (): void => {
    if (drag.current) onResize(drag.current.width, true)
    drag.current = null
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const step = event.key === 'ArrowRight' ? KEY_STEP : event.key === 'ArrowLeft' ? -KEY_STEP : 0
    if (step === 0) return
    event.preventDefault()
    onResize(clampListWidth(width + step), true)
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize the session list"
      aria-valuemin={LIST_WIDTH_MIN}
      aria-valuemax={LIST_WIDTH_MAX}
      aria-valuenow={width}
      tabIndex={0}
      title="Drag to resize the session list, or focus it and use the left and right arrow keys"
      className={styles.resizeHandle}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    />
  )
}
