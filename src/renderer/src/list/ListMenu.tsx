import type { LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import type { Sesh } from '../../../shared/sesh'
import type { ListEntry } from '../../../shared/sesh-list'
import type { FolderGroup } from './list-view'
import styles from './ListMenu.module.css'
import { wrapIndex } from '../key-input'

/** The part of the list a row or group is in. */
export type ListSection = 'active' | 'pinned' | 'folders' | 'hidden'

/** The sections that list entries, rather than open seshes. */
export type EntrySection = Exclude<ListSection, 'active'>

/** What a menu was opened on: a list entry, an open sesh's row in Active, or a folder group in any section. */
export type MenuTarget =
  | { kind: 'entry'; entry: ListEntry; section: EntrySection }
  | { kind: 'sesh'; sesh: Sesh; section: 'active' }
  | { kind: 'group'; group: Pick<FolderGroup, 'key' | 'folder' | 'name'>; section: ListSection }

/** Where a menu opens, and what gets the keyboard back when it closes. */
export interface MenuAnchor {
  x: number
  y: number
  returnFocus: HTMLElement
}

export type OnMenu = (target: MenuTarget, anchor: MenuAnchor) => void

export interface MenuItem {
  label: string
  icon: LucideIcon
  tooltip: string
  onSelect: () => void
  /** Shown but not usable; the tooltip says why. */
  disabled?: boolean
}

/** Whether a key press asks for a menu: the menu key, or Shift+F10. */
export function isMenuKey(event: KeyboardEvent): boolean {
  return event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')
}

/** At the pointer for a right-click, under the element for a key press. */
export function menuAnchor(event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>): MenuAnchor {
  const element = event.currentTarget
  if ('clientX' in event && (event.clientX !== 0 || event.clientY !== 0)) {
    return { x: event.clientX, y: event.clientY, returnFocus: element }
  }
  const rect = element.getBoundingClientRect()
  return { x: rect.left + 16, y: rect.bottom, returnFocus: element }
}

interface ListMenuProps {
  anchor: MenuAnchor
  /** Names the menu for screen readers. */
  label: string
  items: MenuItem[]
  onClose: () => void
}

/** A small menu for a row or group of the session list, kept inside the window. */
export function ListMenu({ anchor, label, items, onClose }: ListMenuProps) {
  const menu = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ left: anchor.x, top: anchor.y })

  useLayoutEffect(() => {
    const rect = menu.current?.getBoundingClientRect()
    if (!rect) return
    setPosition({
      left: Math.max(0, Math.min(anchor.x, window.innerWidth - rect.width)),
      top: Math.max(0, Math.min(anchor.y, window.innerHeight - rect.height)),
    })
  }, [anchor])

  useEffect(() => {
    menu.current?.querySelector('button')?.focus()
    const closeOutside = (event: globalThis.MouseEvent): void => {
      if (!menu.current?.contains(event.target as Node)) onClose()
    }
    const closeOnBlur = (): void => onClose()
    document.addEventListener('mousedown', closeOutside)
    window.addEventListener('blur', closeOnBlur)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      window.removeEventListener('blur', closeOnBlur)
    }
  }, [onClose])

  /** Closes the menu and gives the keyboard back to the row or group, so a keyboard user keeps their place. */
  const close = (): void => {
    onClose()
    anchor.returnFocus.focus()
  }

  /** Runs an item, then gives the keyboard back to the row or group, or to a neighbour when the item took it away. */
  const select = (onSelect: () => void): void => {
    // Neighbours in the same section first, so hiding the last folder does not jump into the Hidden section.
    const section = anchor.returnFocus.closest('[data-list-section], section[aria-labelledby]') ?? document
    const order = [...section.querySelectorAll<HTMLElement>('[data-list-item]')]
    const at = order.indexOf(anchor.returnFocus)
    onClose()
    onSelect()
    // A frame later, once the list is drawn without the row the item hid or unhid.
    requestAnimationFrame(() => {
      const target = anchor.returnFocus.isConnected
        ? anchor.returnFocus
        : [...order.slice(at + 1), ...order.slice(0, Math.max(at, 0)).reverse()].find((item) => item.isConnected)
      target?.focus()
    })
  }

  /** Up and Down move between the items, Escape and Tab close the menu. */
  const onKey = (event: KeyboardEvent): void => {
    const buttons = [...(menu.current?.querySelectorAll('button') ?? [])]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape' || event.key === 'Tab') close()
    else if (event.key === 'ArrowDown') buttons[wrapIndex(index, 1, buttons.length)]?.focus()
    else if (event.key === 'ArrowUp') buttons[wrapIndex(index, -1, buttons.length)]?.focus()
    else if (event.key === 'Home') buttons[0]?.focus()
    else if (event.key === 'End') buttons[buttons.length - 1]?.focus()
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div
      ref={menu}
      className={styles.menu}
      style={position}
      role="menu"
      aria-label={label}
      onKeyDown={onKey}
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map(({ label: itemLabel, icon: Icon, tooltip, onSelect, disabled }) => (
        <button
          key={itemLabel}
          type="button"
          role="menuitem"
          className={styles.item}
          title={tooltip}
          aria-disabled={disabled ?? false}
          onClick={() => {
            if (!disabled) select(onSelect)
          }}
        >
          <Icon size={16} aria-hidden />
          {itemLabel}
        </button>
      ))}
    </div>
  )
}
