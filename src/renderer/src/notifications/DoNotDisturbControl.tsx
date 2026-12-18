import { Check, ChevronDown, Moon, MoonStar, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import {
  DO_NOT_DISTURB_DURATIONS,
  durationText,
  isDoNotDisturbOn,
  nextTimeLeftChange,
  timeLeftText,
  type DoNotDisturb,
  type DoNotDisturbDuration,
} from '../../../shared/do-not-disturb'
import { Button } from '../components/Button'
import { wrapIndex } from '../key-input'
import styles from './DoNotDisturbControl.module.css'
import { turnDoNotDisturbOff, turnDoNotDisturbOn } from './notification-actions'

interface DoNotDisturbControlProps {
  /** The sesh the control is for; none for the one for all seshes. */
  seshId?: string
  /** The Do not disturb the control turns on and off, when there is one. */
  period: DoNotDisturb | undefined
  /** The duration one click uses. */
  last: DoNotDisturbDuration
  /** For a sesh's control: whether Do not disturb for all seshes covers the sesh as well. */
  coveredByAll?: boolean
}

const WHAT_IT_DOES =
  'no desktop notifications, no window comes to the front by itself, and pages and files the agent opens open in the background'

/** The current time, updated whenever the time left until `until` reads differently. */
export function useTimeLeftClock(until: number | undefined): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (until === undefined) return
    let timer: ReturnType<typeof setTimeout>
    const tick = (): void => {
      setNow(Date.now())
      timer = setTimeout(tick, nextTimeLeftChange(until, Date.now()))
    }
    tick()
    return () => clearTimeout(timer)
  }, [until])
  return now
}

/**
 * Do not disturb for all seshes or for one: a button that turns it on for the duration chosen last, or off, and a
 * drop-down to choose how long. While on it shows the time left.
 */
export function DoNotDisturbControl({ seshId, period, last, coveredByAll = false }: DoNotDisturbControlProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const now = useTimeLeftClock(period?.until)
  const on = isDoNotDisturbOn(period, now)
  const left = on && period.until !== undefined ? timeLeftText(period.until, now) : undefined
  const scope = seshId === undefined ? 'all seshes' : 'this sesh'
  const target = seshId ?? null

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus()
    const onPointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  const onMenuKey = (event: KeyboardEvent): void => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('button') ?? [])]
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
      rootRef.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus()
    } else if (step !== 0) {
      event.preventDefault()
      items[wrapIndex(items.indexOf(document.activeElement as HTMLElement), step, items.length)]?.focus()
    }
  }

  const covered = coveredByAll ? ' Do not disturb for all seshes is on and covers this sesh too.' : ''
  const tooltip = on
    ? `Do not disturb is on for ${scope}${left ? `, ${left} left` : ', until you turn it off'}: ${WHAT_IT_DOES}. Click to turn it off and see what arrived.${covered}`
    : `Do not disturb for ${scope}, ${durationText(last)}: ${WHAT_IT_DOES}. The arrow beside it chooses how long.${covered}`
  const text = on ? (left ?? 'On') : undefined
  return (
    <div
      className={styles.root}
      ref={rootRef}
      data-do-not-disturb={seshId === undefined ? 'all' : 'sesh'}
      data-on={on}
      data-covered={coveredByAll}
    >
      <Button
        icon={on ? MoonStar : Moon}
        className={on ? styles.on : undefined}
        aria-pressed={on}
        tooltip={tooltip}
        onClick={() => (on ? turnDoNotDisturbOff(target) : turnDoNotDisturbOn(target, null))}
      >
        {seshId === undefined && on && <span>Do not disturb</span>}
        {text && (
          <span className={styles.left} data-time-left>
            {text}
          </span>
        )}
      </Button>
      <Button
        icon={ChevronDown}
        className={styles.choose}
        aria-haspopup="menu"
        aria-expanded={open}
        tooltip={`Choose how long Do not disturb lasts for ${scope}${on ? ', or turn it off' : ''}`}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div
          className={seshId === undefined ? styles.menu : `${styles.menu} ${styles.fromLeft}`}
          role="menu"
          aria-label={`Do not disturb for ${scope}`}
          ref={menuRef}
          onKeyDown={onMenuKey}
        >
          <p className={styles.heading} aria-hidden>
            Do not disturb for {scope}
          </p>
          {DO_NOT_DISTURB_DURATIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="menuitemradio"
              aria-checked={id === last}
              className={styles.item}
              title={`Turn Do not disturb on for ${scope} ${durationText(id)}, counted from now. One click on the button uses this choice next time`}
              onClick={() => {
                setOpen(false)
                turnDoNotDisturbOn(target, id)
              }}
            >
              <Check size={14} aria-hidden className={id === last ? undefined : styles.unchecked} />
              {label}
            </button>
          ))}
          {on && (
            <>
              <div className={styles.separator} role="separator" />
              <button
                type="button"
                role="menuitem"
                className={styles.item}
                title={`Turn Do not disturb off for ${scope}. sesh then lists what arrived meanwhile`}
                onClick={() => {
                  setOpen(false)
                  turnDoNotDisturbOff(target)
                }}
              >
                <X size={14} aria-hidden />
                Turn off
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
