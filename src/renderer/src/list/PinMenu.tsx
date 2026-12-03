import { FolderInput, FolderPlus, Pin } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Button } from '../components/Button'
import styles from './PinnedFolders.module.css'
import { wrapIndex } from '../key-input'

interface PinMenuProps {
  onPin: () => void
  onPinAndStart: () => void
}

/** The Pin button and its small menu: pin a folder, or pin one and start a sesh there in the same step. */
export function PinMenu({ onPin, onPinAndStart }: PinMenuProps) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const pinButton = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector('button')?.focus()
    const closeOutside = (event: MouseEvent): void => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOutside)
    return () => document.removeEventListener('mousedown', closeOutside)
  }, [open])

  /** Closes the menu and gives the keyboard back to the Pin button, so a keyboard user keeps their place. */
  const close = (): void => {
    setOpen(false)
    pinButton.current?.focus()
  }

  const choose = (action: () => void): void => {
    close()
    action()
  }

  /** Up and Down move between the items, Escape closes the menu. */
  const onMenuKey = (event: KeyboardEvent): void => {
    const items = [...(menu.current?.querySelectorAll('button') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Escape') close()
    else if (event.key === 'ArrowDown') items[wrapIndex(index, 1, items.length)]?.focus()
    else if (event.key === 'ArrowUp') items[wrapIndex(index, -1, items.length)]?.focus()
    else return
    event.preventDefault()
    event.stopPropagation()
  }

  return (
    <div ref={anchor} className={styles.menuAnchor}>
      <Button
        ref={pinButton}
        className={styles.pinButton}
        icon={Pin}
        label="Pin"
        tooltip="Pin a folder, so its seshes are listed here, apart from the other folders"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && (
        <div ref={menu} className={styles.menu} role="menu" aria-label="Pin" onKeyDown={onMenuKey}>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            title="Choose a folder to pin. No sesh is started"
            onClick={() => choose(onPin)}
          >
            <FolderInput size={16} aria-hidden />
            Pin a folder
          </button>
          <button
            type="button"
            role="menuitem"
            className={styles.menuItem}
            title="Choose a folder, pin it and start a new sesh there"
            onClick={() => choose(onPinAndStart)}
          >
            <FolderPlus size={16} aria-hidden />
            Pin a folder and start a sesh
          </button>
        </div>
      )}
    </div>
  )
}
