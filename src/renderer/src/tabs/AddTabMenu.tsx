import { Bookmark as BookmarkIcon, ChevronDown, FileText, Globe, Plus, SquareTerminal } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { appliesTo } from '../../../shared/bookmarks/applies'
import type { Bookmark } from '../../../shared/bookmarks/types'
import type { ShellList } from '../../../shared/shells'
import { ask, openMarkdownFile, openTerminal } from '../actions'
import { openPinnedBookmark } from '../bookmarks/bookmark-actions'
import { shortcutKey } from '../shortcuts'
import { useAppStore } from '../store'
import styles from './AddTabMenu.module.css'
import { Button } from '../components/Button'
import { wrapIndex } from '../key-input'

interface AddTabMenuProps {
  seshId: string
  folder: string
  /** The owner's bookmarks; the pinned ones that apply to the sesh's folder are listed. */
  bookmarks: Bookmark[]
}

/** Widest the menu gets, to keep it on screen when the button sits near the right edge. */
const MENU_WIDTH = 280

/** The pinned bookmarks that apply to a folder, in their pinned order. */
function pinnedBookmarksFor(bookmarks: Bookmark[], folder: string): Bookmark[] {
  return bookmarks
    .filter((bookmark) => bookmark.pin !== undefined && appliesTo(bookmark.folders, folder))
    .sort((a, b) => (a.pin ?? 0) - (b.pin ?? 0))
}

/**
 * The "+" at the end of a sesh's tab bar: a menu to open a terminal with any installed shell, a Markdown file, a web
 * page or bookmark, or one of the folder's pinned bookmarks.
 */
export function AddTabMenu({ seshId, folder, bookmarks }: AddTabMenuProps) {
  const [shells, setShells] = useState<ShellList | null>(null)
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  /** The item the menu last gave the focus to. */
  const focusedByMenu = useRef<HTMLElement | null>(null)
  const openDialog = useAppStore((state) => state.openDialog)
  const pinned = pinnedBookmarksFor(bookmarks, folder)

  const close = (): void => {
    setOpen(false)
    focusedByMenu.current = null
  }

  const toggle = async (): Promise<void> => {
    if (open) {
      close()
      return
    }
    const left = rootRef.current?.getBoundingClientRect().left ?? 0
    setAlignRight(left + MENU_WIDTH > window.innerWidth)
    // Read each time it opens, so a shell installed or removed, or a new default, shows as it is now.
    setShells(null)
    setOpen(true)
    setShells((await ask(() => window.sesh.terminals.shells())) ?? { shells: [], defaultId: '', automaticId: '' })
  }

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) close()
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [open])

  // The first item takes the focus as the menu opens, and again once the shells arrive unless the user moved it since.
  const loading = shells === null
  useEffect(() => {
    if (!open) return
    const active = document.activeElement
    if (focusedByMenu.current && active !== focusedByMenu.current && menuRef.current?.contains(active)) return
    focusedByMenu.current = menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]') ?? null
    focusedByMenu.current?.focus()
  }, [open, loading])

  const onMenuKey = (event: KeyboardEvent): void => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
    const index = items.indexOf(document.activeElement as HTMLElement)
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
      rootRef.current?.querySelector<HTMLElement>('button')?.focus()
    } else if (step !== 0 && items.length > 0) {
      event.preventDefault()
      items[wrapIndex(index, step, items.length)]?.focus()
    }
  }

  const run = (action: () => void) => () => {
    close()
    action()
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <Button
        className={styles.toggle}
        icon={Plus}
        tooltip="Open a new tab: a terminal, a Markdown file, a web page or a bookmark"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => void toggle()}
      >
        <ChevronDown size={12} aria-hidden />
      </Button>
      {open && (
        <div
          className={`${styles.menu} ${alignRight ? styles.right : ''}`}
          role="menu"
          aria-label="Open a new tab"
          ref={menuRef}
          onKeyDown={onMenuKey}
        >
          <Heading>New terminal</Heading>
          {shells === null && <p className={styles.note}>Looking for shells…</p>}
          {shells?.shells.length === 0 && <p className={styles.note}>No shells found on this computer.</p>}
          {shells?.shells.map((shell) => {
            const isDefault = shell.id === shells.defaultId
            return (
              <Item
                key={shell.id}
                icon={<SquareTerminal size={14} aria-hidden />}
                label={shell.name}
                name={`New terminal with ${shell.name}`}
                hint={isDefault ? `default, ${shortcutKey('new-terminal')}` : undefined}
                tooltip={`Open a terminal with ${shell.name} in this sesh's folder, as a tab${isDefault ? ` (${shortcutKey('new-terminal')})` : ''}. Choose the default shell in Settings`}
                onClick={run(() => openTerminal(seshId, shell.id))}
              />
            )
          })}
          <div className={styles.separator} role="separator" />
          <Item
            icon={<FileText size={14} aria-hidden />}
            label="Markdown file…"
            hint={shortcutKey('new-markdown')}
            tooltip={`Pick a Markdown file to show formatted as a tab of this sesh, kept up to date as it changes (${shortcutKey('new-markdown')})`}
            onClick={run(() => openMarkdownFile(seshId))}
          />
          <Item
            icon={<Globe size={14} aria-hidden />}
            label="Web page or bookmark…"
            hint={shortcutKey('open-web-page')}
            tooltip={`Type a web address, or search bookmarks and browser favourites, and open it in this sesh's own browser window (${shortcutKey('open-web-page')})`}
            onClick={run(() => openDialog({ kind: 'bookmark-search', seshId }))}
          />
          {pinned.length > 0 && (
            <>
              <div className={styles.separator} role="separator" />
              <Heading>Pinned bookmarks</Heading>
              {pinned.map((bookmark) => (
                <Item
                  key={bookmark.id}
                  icon={<BookmarkIcon size={14} aria-hidden />}
                  label={bookmark.name}
                  tooltip={`${bookmark.name}\n${bookmark.address}\nOpens in this sesh`}
                  data-pinned-bookmark={bookmark.name}
                  onClick={run(() => void openPinnedBookmark(seshId, bookmark))}
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <p className={styles.heading} aria-hidden>
      {children}
    </p>
  )
}

interface ItemProps {
  icon: ReactNode
  label: string
  /** The accessible name, when the label alone does not say what the item does. */
  name?: string
  /** Shown faintly at the end, such as the shortcut. */
  hint?: string | undefined
  tooltip: string
  onClick: () => void
  'data-pinned-bookmark'?: string
}

function Item({ icon, label, name, hint, tooltip, onClick, ...data }: ItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      className={styles.item}
      title={tooltip}
      aria-label={name}
      onClick={onClick}
      {...data}
    >
      {icon}
      <span className={styles.label}>{label}</span>
      {hint && <span className={styles.hint}>{hint}</span>}
    </button>
  )
}
