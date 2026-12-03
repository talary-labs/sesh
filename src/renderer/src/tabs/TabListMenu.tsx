import { ChevronDown, PictureInPicture2, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import type { TabItem } from './tab-list'
import { FLOATING_TEXT } from '../sesh/SeshStatus'
import { TAB_ICONS, TabActions, isFloating, openTab, tabData } from './TabButtons'
import tabStyles from './SeshTabs.module.css'
import styles from './TabListMenu.module.css'
import { wrapIndex } from '../key-input'

interface TabListMenuProps {
  icon: LucideIcon
  /** The button's text, such as "Terminals" or "4 more". */
  label: string
  /** How many tabs a chip holds, shown after its label and never cut off. */
  count?: number
  tooltip: string
  /** The menu's accessible name. */
  menuName: string
  tabs: TabItem[]
  /** Whether the menu has a box to narrow its tabs by name. */
  search?: boolean
  shownTabId: string
  floatingTabIds: string[]
  /** A tab's tooltip, as on its tab in the bar. */
  tooltipOf: (tab: TabItem) => string
  /** The smallest width it shrinks to, or the width it keeps. */
  width: { min: number } | { fixed: number }
  /** Where the menu is put, outside the tab list, as the tab list may hold only tabs. */
  popupHost: HTMLElement | null
  /** The tab bar's width; the menu closes when it changes, as it is placed only as it opens. */
  barWidth: number | undefined
  /** Called when the menu goes away with the focus in it, such as a chip that unfolds. */
  onFocusLost: () => void
  /** Keys the menu's button does not use, for moving over the bar. */
  onBarKey: (event: KeyboardEvent<HTMLButtonElement>) => void
  'data-tab-chip'?: string
  'data-tab-more'?: boolean
}

/** Widest the menu gets; it is moved left to keep this much on screen. */
const MENU_WIDTH = 320

/**
 * A button in the tab bar that opens a menu of tabs, for a chip or the more button. Each row shows its tab, and has
 * the tab's own float and close buttons.
 */
export function TabListMenu({
  icon: Icon,
  label,
  count,
  tooltip,
  menuName,
  tabs,
  search = false,
  shownTabId,
  floatingTabIds,
  tooltipOf,
  width,
  popupHost,
  barWidth,
  onFocusLost,
  onBarKey,
  ...data
}: TabListMenuProps) {
  const [place, setPlace] = useState<{ top: number; left: number }>()
  const [query, setQuery] = useState('')
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const open = place !== undefined
  const inside = (node: Node | null): boolean =>
    Boolean(rootRef.current?.contains(node) || popupRef.current?.contains(node))
  const menuId = useId()
  /** The row whose close button was clicked, to give the focus to the row now in its place. */
  const closedRow = useRef<number>(undefined)

  const close = (focusButton: boolean): void => {
    setPlace(undefined)
    setQuery('')
    closedRow.current = undefined
    if (focusButton) buttonRef.current?.focus()
  }

  const show = (): void => {
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    placedAt.current = barWidth
    setPlace({ top: rect.bottom + 2, left: Math.max(4, Math.min(rect.left, window.innerWidth - MENU_WIDTH - 4)) })
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      if (!inside(event.target as Node)) close(false)
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  /** The bar's width when the menu was placed. */
  const placedAt = useRef<number>(undefined)
  useEffect(() => {
    if (open && barWidth !== placedAt.current) close(false)
  }, [open, barWidth])

  // Runs before the menu's elements leave the page, so it can still tell whether the focus was in them.
  const onFocusLostRef = useRef(onFocusLost)
  useEffect(() => {
    onFocusLostRef.current = onFocusLost
  })
  useLayoutEffect(
    () => () => {
      if (inside(document.activeElement)) setTimeout(() => onFocusLostRef.current())
    },
    [],
  )

  useEffect(() => {
    if (open) popupRef.current?.querySelector<HTMLElement>('input, [data-row-main]')?.focus()
  }, [open])

  const tabIds = tabs.map(({ id }) => id).join(' ')
  useEffect(() => {
    const index = closedRow.current
    if (index === undefined || !open) return
    closedRow.current = undefined
    const items = [...(popupRef.current?.querySelectorAll<HTMLElement>('[data-row-main]') ?? [])]
    ;(items[Math.min(index, items.length - 1)] ?? buttonRef.current)?.focus()
  }, [tabIds, open])

  const needle = query.trim().toLowerCase()
  const listed = needle ? tabs.filter(({ label }) => label.toLowerCase().includes(needle)) : tabs

  const onButtonKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      show()
    } else onBarKey(event)
  }

  const onPopupKey = (event: KeyboardEvent): void => {
    const popup = popupRef.current
    if (!popup) return
    const stops = [...popup.querySelectorAll<HTMLElement>('input, [data-row-main]')]
    const active = document.activeElement as HTMLElement | null
    const row = active?.closest<HTMLElement>('[data-tab-row]')
    const at = stops.indexOf(row?.querySelector<HTMLElement>('[data-row-main]') ?? (active as HTMLElement))
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (event.key === 'Escape') {
      close(true)
    } else if (step !== 0 && stops.length > 0) {
      stops[wrapIndex(at, step, stops.length)]?.focus()
    } else if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && row) {
      const buttons = [...row.querySelectorAll<HTMLElement>('button:not(:disabled)')]
      const index = buttons.indexOf(active as HTMLElement)
      const next = index + (event.key === 'ArrowRight' ? 1 : -1)
      buttons[Math.max(0, Math.min(buttons.length - 1, next))]?.focus()
    } else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      className={`${styles.root} ${'min' in width ? styles.shrinks : ''}`}
      style={'min' in width ? { minWidth: width.min } : { width: width.fixed }}
      ref={rootRef}
      onBlur={(event) => {
        if (open && !inside(event.relatedTarget)) close(false)
      }}
    >
      <button
        type="button"
        ref={buttonRef}
        className={styles.toggle}
        title={tooltip}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        data-roving
        tabIndex={-1}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onButtonKey}
        {...data}
      >
        <Icon size={14} aria-hidden />
        <span className={styles.label}>{label}</span>
        {count !== undefined && <span className={styles.count}> ({count})</span>}
        <ChevronDown size={12} aria-hidden className={styles.arrow} />
      </button>
      {place &&
        createPortal(
          <div
            className={styles.popup}
            style={{ top: place.top, left: place.left, maxWidth: MENU_WIDTH }}
            ref={popupRef}
            // Focusable, so a click on its empty parts keeps the focus inside and the menu open.
            tabIndex={-1}
            onKeyDown={onPopupKey}
            onClickCapture={(event) => {
              const row = (event.target as HTMLElement).closest('[data-tab-row]')
              if ((event.target as HTMLElement).closest('[data-close-tab]') && row) {
                closedRow.current = [...(popupRef.current?.querySelectorAll('[data-tab-row]') ?? [])].indexOf(row)
              }
            }}
          >
            {search && (
              <input
                type="search"
                className={styles.search}
                placeholder="Find a tab"
                aria-label="Find a tab by name"
                title="Type part of a tab's name to list only the tabs that hold it"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            )}
            {listed.length === 0 && <p className={styles.note}>No tab has that in its name.</p>}
            <div role="menu" id={menuId} aria-label={menuName}>
              {listed.map((tab) => {
                const TabIcon = TAB_ICONS[tab.kind]
                const floating = isFloating(tab, floatingTabIds)
                const shown = tab.id === shownTabId
                return (
                  <div
                    key={tab.id}
                    role="group"
                    aria-label={tab.label}
                    className={styles.row}
                    data-tab-row
                    data-shown={shown}
                    {...tabData(tab)}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      data-row-main
                      className={styles.item}
                      title={tooltipOf(tab)}
                      aria-current={shown ? 'true' : undefined}
                      tabIndex={-1}
                      onClick={() => {
                        // A tab shown in sesh takes the focus itself; a web page shows outside, so the focus comes back.
                        close(tab.kind === 'web')
                        openTab(tab)
                      }}
                    >
                      <TabIcon size={14} aria-hidden />
                      <span className={styles.itemLabel} data-tab-label>
                        {tab.label}
                      </span>
                      {floating && (
                        <PictureInPicture2 size={12} className={tabStyles.mark} aria-label={FLOATING_TEXT} />
                      )}
                    </button>
                    <TabActions tab={tab} floating={floating} noScreen={false} className={tabStyles.small} inMenu />
                  </div>
                )
              })}
            </div>
          </div>,
          popupHost ?? document.body,
        )}
    </div>
  )
}
