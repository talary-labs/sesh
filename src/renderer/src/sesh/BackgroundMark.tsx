import { Hourglass, Loader, X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { backgroundJobs, type BackgroundWork } from '../../../shared/sesh'
import { backgroundText, durationText, waitText } from '../../../shared/activity-text'
import { endSeshWait } from '../actions'
import { END_WAIT_TOOLTIP } from './sesh-labels'
import styles from './ActivityIcon.module.css'

/** How long the list stays after the pointer leaves the mark, so the pointer can move onto it. */
const LEAVE_MS = 200

interface BackgroundMarkProps {
  background: BackgroundWork
  seshId: string
  size: number
}

/**
 * The background activity: a slow spinner with the number of jobs still running. Pointing at it, or reaching the row or
 * tab holding it with the keyboard, shows a list of the jobs; screen readers read the list as the row's description.
 */
export function BackgroundMark({ background, seshId, size }: BackgroundMarkProps) {
  const mark = useRef<HTMLSpanElement>(null)
  const listId = useId()
  const [place, setPlace] = useState<CSSProperties | undefined>()
  const leaving = useRef<number | undefined>(undefined)

  const show = (): void => {
    window.clearTimeout(leaving.current)
    const box = mark.current?.getBoundingClientRect()
    if (box) setPlace({ top: box.bottom + 4, left: Math.max(4, Math.min(box.left, window.innerWidth - 324)) })
  }

  // Below the mark, or above it when it would pass the bottom of the window.
  useLayoutEffect(() => {
    const list = document.getElementById(listId)
    const box = mark.current?.getBoundingClientRect()
    if (!place || !list || !box || place.top !== box.bottom + 4) return
    const height = list.getBoundingClientRect().height
    if (box.bottom + 4 + height > window.innerHeight && box.top - 4 - height >= 0) {
      setPlace({ ...place, top: box.top - 4 - height })
    }
  }, [place, listId])
  const hide = (): void => {
    window.clearTimeout(leaving.current)
    leaving.current = window.setTimeout(() => setPlace(undefined), LEAVE_MS)
  }

  // The row or tab holding the mark is what the keyboard reaches; the list describes it.
  useEffect(() => {
    const host = mark.current?.closest('button')
    if (!host) return
    const onFocus = (): void => {
      if (host.matches(':focus-visible')) show()
    }
    const onBlur = (): void => setPlace(undefined)
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setPlace(undefined)
    }
    host.setAttribute('aria-describedby', listId)
    host.addEventListener('focus', onFocus)
    host.addEventListener('blur', onBlur)
    host.addEventListener('keydown', onKey)
    return () => {
      host.removeAttribute('aria-describedby')
      host.removeEventListener('focus', onFocus)
      host.removeEventListener('blur', onBlur)
      host.removeEventListener('keydown', onKey)
      window.clearTimeout(leaving.current)
    }
  }, [listId])

  // The host's own tooltip would cover the list, so it is put away while the list shows.
  const shown = place !== undefined
  useEffect(() => {
    const host = mark.current?.closest('button')
    const title = host?.getAttribute('title')
    if (!shown || !host || title === null || title === undefined) return
    host.removeAttribute('title')
    return () => {
      if (!host.hasAttribute('title')) host.setAttribute('title', title)
    }
  }, [shown])

  const total = backgroundJobs(background)
  return (
    <>
      <span
        ref={mark}
        className={styles.backgroundMark}
        role="img"
        aria-label={backgroundText(background)}
        onPointerEnter={show}
        onPointerLeave={hide}
      >
        <Loader size={size} className={styles.background} aria-hidden />
        <span className={styles.count} data-background-count={total}>
          {total}
        </span>
      </span>
      {createPortal(
        <BackgroundList
          id={listId}
          background={background}
          seshId={seshId}
          place={place}
          onPointerEnter={show}
          onPointerLeave={hide}
        />,
        document.body,
      )}
    </>
  )
}

interface BackgroundListProps {
  id: string
  background: BackgroundWork
  seshId: string
  /** Where it shows; hidden when missing. */
  place: CSSProperties | undefined
  onPointerEnter: () => void
  onPointerLeave: () => void
}

/**
 * One line for Claude, one for the declared wait with a button to end it, one per helper agent or other task, and the
 * number of background shells.
 */
function BackgroundList({ id, background, seshId, place, onPointerEnter, onPointerLeave }: BackgroundListProps) {
  const now = useNow(place !== undefined)
  const shells = background.commands
  const { wait } = background
  return (
    <div
      id={id}
      role="tooltip"
      className={styles.backgroundList}
      style={place}
      hidden={!place}
      data-background-list
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
    >
      <div className={styles.backgroundRow}>
        <span className={styles.dot} aria-hidden>
          ●
        </span>
        <span className={styles.name}>Claude</span>
        <span className={styles.description}>free</span>
      </div>
      {wait && (
        <div className={styles.backgroundRow} data-background-wait>
          <Hourglass size={12} className={styles.dot} aria-hidden />
          <span className={styles.description}>{waitText(wait, now)}</span>
          <button
            type="button"
            className={styles.endWait}
            title={END_WAIT_TOOLTIP}
            data-end-wait
            // The list shows in a portal, so its clicks would otherwise reach the row holding the mark.
            onClick={(event) => {
              event.stopPropagation()
              endSeshWait(seshId)
            }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <X size={12} aria-hidden />
            End wait
          </button>
        </div>
      )}
      {background.items.map((item) => (
        <div key={item.id} className={styles.backgroundRow} data-background-item={item.id}>
          <span className={styles.dot} aria-hidden>
            ○
          </span>
          <span className={styles.name}>{item.name ?? (item.kind === 'agent' ? 'Helper' : 'Task')}</span>
          <span className={styles.description}>{item.description}</span>
          <span className={styles.time}>
            {item.idle ? (item.kind === 'agent' ? 'idle' : 'watching') : durationText(now - item.startedAt)}
          </span>
        </div>
      ))}
      {shells > 0 && (
        <div className={styles.backgroundRow} data-background-shells={shells}>
          <span className={styles.dot} aria-hidden>
            ○
          </span>
          <span className={styles.name}>{shells === 1 ? '1 shell' : `${shells} shells`}</span>
          <span className={styles.description}>Background commands still running</span>
        </div>
      )}
    </div>
  )
}

/** The time now, kept current every second while `ticking`. */
function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!ticking) return
    const tick = (): void => setNow(Date.now())
    const first = window.setTimeout(tick, 0)
    const timer = window.setInterval(tick, 1000)
    return () => {
      window.clearTimeout(first)
      window.clearInterval(timer)
    }
  }, [ticking])
  return now
}
