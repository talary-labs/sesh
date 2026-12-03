import { AppWindow, Bookmark, BookmarkPlus, Braces, Globe, Settings2, X, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { BROWSERS } from '../../../shared/browsers'
import { sameRef } from '../../../shared/bookmarks/ref'
import { searchWords } from '../../../shared/bookmarks/search'
import { unescapeBraces } from '../../../shared/bookmarks/template'
import type { BookmarkItem, BookmarkRef, SeshBookmarks } from '../../../shared/bookmarks/types'
import type { WebWindow } from '../../../shared/web'
import { bringWebWindowForward, openWebPage } from '../actions'
import { emptyDraft, saveAsBookmark } from './bookmark-actions'
import { searchRows, type SearchRow } from './bookmark-search-rows'
import { notWebAddressMessage } from '../../../shared/web-address'
import { shortcutKey } from '../shortcuts'
import { useAppStore, useWebBrowser } from '../store'
import { BlankForm } from './BlankForm'
import styles from './BookmarkSearch.module.css'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'

interface BookmarkSearchProps {
  seshId: string
  /** The bookmark to ask the blanks of straight away, such as a pinned smart address picked in the "+" menu. */
  start?: BookmarkRef
  onClose: () => void
}

/**
 * The box to open a page in a sesh: a typed web address, or a search over the bookmarks that apply to the sesh and the
 * browser's favourites. Words after a smart address's name fill its blanks; Enter opens the top result in the sesh.
 */
export function BookmarkSearch({ seshId, start, onClose }: BookmarkSearchProps) {
  const [data, setData] = useState<SeshBookmarks | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const [form, setForm] = useState<{ item: BookmarkItem; values: Record<string, string> } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  /** Set while a page is opening, so a second Enter or click does not open it twice. */
  const opening = useRef(false)
  const listId = useId()
  const openDialog = useAppStore((state) => state.openDialog)
  const seshFolder = useAppStore((state) => state.seshes.find(({ sesh }) => sesh.id === seshId)?.sesh.folder)
  const pages = useAppStore(useShallow((state) => state.webWindows.filter((window) => window.seshId === seshId)))
  const browser = BROWSERS[useWebBrowser()].shortName

  useEffect(() => {
    let current = true
    void window.sesh.bookmarks.forSesh(seshId).then((loaded) => {
      if (!current) return
      setData(loaded)
      const startItem = start && loaded.sections.flatMap(({ items }) => items).find((item) => sameRef(item.ref, start))
      if (startItem) setForm({ item: startItem, values: {} })
    })
    return () => {
      current = false
    }
  }, [seshId, start])

  const rows = useMemo(() => searchRows(data, query), [data, query])
  const index = Math.min(selected, Math.max(rows.length - 1, 0))

  // Blanks the search words leave empty are asked for, filled in from the last time.
  const open = async (item: BookmarkItem, values: Record<string, string>): Promise<void> => {
    const result = await window.sesh.bookmarks.open(seshId, item.ref, values)
    if (result.outcome === 'opened') onClose()
    else if (result.outcome === 'missing') setForm({ item, values })
    else setMessage(result.message)
  }

  const openAddress = async (address: string): Promise<void> => {
    setMessage(null)
    const result = await openWebPage(seshId, address)
    if (result?.outcome === 'opened') onClose()
    else if (result?.outcome === 'problem') setMessage(result.problem.message)
  }

  const openRow = (row: SearchRow): void => {
    if (opening.current) return
    opening.current = true
    void (row.kind === 'address' ? openAddress(row.address) : open(row.match.item, row.match.values)).finally(() => {
      opening.current = false
    })
  }

  const copy = async (item: BookmarkItem): Promise<void> => {
    const result = await window.sesh.bookmarks.copy(item.name, unescapeBraces(item.address), item.tags)
    setMessage(result.outcome === 'saved' ? `Copied to your bookmarks as "${result.bookmark.name}".` : result.message)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setSelected(Math.min(Math.max(index + step, 0), Math.max(rows.length - 1, 0)))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const row = rows[index]
      if (row) openRow(row)
      else if (query.trim()) setMessage(notWebAddressMessage(query))
    }
  }

  const addBookmark = (): void =>
    openDialog({ kind: 'bookmark-form', draft: emptyDraft(), ...(seshFolder ? { seshFolder } : {}) })

  return (
    <Dialog
      title="Open a web page or bookmark"
      icon={Globe}
      wide
      onClose={onClose}
      actions={
        <>
          <Button
            icon={BookmarkPlus}
            label="Add bookmark"
            tooltip="Save a new bookmark or smart address"
            onClick={addBookmark}
          />
          <Button
            icon={Settings2}
            label="Manage bookmarks"
            tooltip="Add, change, pin and delete bookmarks, and give them tags and folders"
            onClick={() => openDialog({ kind: 'bookmarks' })}
          />
          <Button icon={X} label="Close" tooltip="Close without opening anything (Esc)" onClick={onClose} />
        </>
      }
    >
      {form ? (
        <BlankForm
          item={form.item}
          values={form.values}
          onOpen={(values) => void open(form.item, values)}
          onBack={() => {
            setForm(null)
            inputRef.current?.focus()
          }}
        />
      ) : (
        <>
          <input
            ref={inputRef}
            autoFocus
            className={styles.search}
            placeholder="Web address or bookmark, such as notion.so or ticket 4521"
            title={`Type or paste a web address to open it in a new ${browser} window for this sesh, or a bookmark's name, tag or folder to search. Words after a smart address's name fill its blanks. Enter opens the top result (${shortcutKey('open-web-page')})`}
            aria-label="Web address or bookmark"
            aria-controls={listId}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(0)
              setMessage(null)
            }}
            onKeyDown={onKeyDown}
          />
          {message && (
            <p className={styles.message} role="status">
              {message}
            </p>
          )}
          {data && (
            <Results
              id={listId}
              data={data}
              rows={rows}
              index={index}
              query={query}
              browser={browser}
              onOpenRow={openRow}
              onCopy={copy}
              onAdd={addBookmark}
            />
          )}
          {!query.trim() && pages.length > 0 && <SeshPages pages={pages} seshFolder={seshFolder} onClose={onClose} />}
        </>
      )}
    </Dialog>
  )
}

interface ResultsProps {
  id: string
  data: SeshBookmarks
  rows: SearchRow[]
  index: number
  query: string
  /** The browser pages open in, for the address row. */
  browser: string
  onOpenRow: (row: SearchRow) => void
  onCopy: (item: BookmarkItem) => Promise<void>
  onAdd: () => void
}

function Results({ id, data, rows, index, query, browser, onOpenRow, onCopy, onAdd }: ResultsProps) {
  const hasBookmarks = data.sections.some(({ items }) => items.length > 0)
  const searching = searchWords(query).length > 0
  return (
    <div className={styles.results}>
      {!hasBookmarks && !searching && (
        <p className={styles.empty}>
          Type or paste a web address to open it in a new {browser} window that belongs to this sesh. Bookmarks open
          pages you use often by name; a smart address has blanks, such as {'{ticket}'}, filled in when you open it. Add
          one with Add bookmark. Type to search your {data.favourites.browserName} favourites too.
        </p>
      )}
      {searching && rows.length === 0 && (
        <p className={styles.empty}>
          Nothing matches.{' '}
          <button type="button" className={styles.link} onClick={onAdd}>
            Add a bookmark
          </button>
        </p>
      )}
      <ul id={id} className={styles.list} aria-label="Pages and bookmarks found">
        {rows.map((row, at) => {
          if (row.kind === 'address') {
            return (
              <li key={`address\n${row.address}`} className={styles.item}>
                <div className={styles.row} data-selected={at === index} data-address-row={row.address}>
                  <button
                    type="button"
                    className={styles.open}
                    title={`Open ${row.address} in a new ${browser} window that belongs to this sesh`}
                    onClick={() => onOpenRow(row)}
                  >
                    <Globe size={14} aria-hidden />
                    <span className={styles.name}>Open {row.address}</span>
                  </button>
                </div>
              </li>
            )
          }
          const previous = rows[at - 1]
          const showHeading = previous?.kind !== 'bookmark' || row.section !== previous.section
          const { item, values } = row.match
          const favourite = isFavourite(item)
          const RowIcon = rowIcon(item)
          return (
            <li key={`${row.section}\n${item.name}\n${item.address}`} className={styles.item}>
              {showHeading && (
                <h3 className={styles.heading} title={row.folder}>
                  {row.section}
                </h3>
              )}
              <div className={styles.row} data-selected={at === index} data-bookmark-row={item.name}>
                <button
                  type="button"
                  className={styles.open}
                  title={`${unescapeBraces(item.address)}\nOpens in this sesh`}
                  onClick={() => onOpenRow(row)}
                >
                  <RowIcon size={14} aria-hidden />
                  <span className={styles.name}>{item.name}</span>
                  {item.blanks.map((blank) => (
                    <span key={blank.name} className={styles.blank}>
                      {values[blank.name] ?? blank.name}
                    </span>
                  ))}
                  {(favourite ? item.places : item.tags).length > 0 && (
                    <span className={styles.muted}>{favourite ? item.places.join(' / ') : item.tags.join(', ')}</span>
                  )}
                </button>
                {favourite && (
                  <Button
                    icon={BookmarkPlus}
                    tooltip="Copy to my bookmarks, where it can get blanks, tags and folders"
                    onClick={() => void onCopy(item)}
                  />
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {searching && data.favourites.problem && <p className={styles.muted}>{data.favourites.problem}</p>}
    </div>
  )
}

function isFavourite(item: BookmarkItem): boolean {
  return item.ref.source === 'favourite'
}

/** A globe for a favourite, braces for a smart address, a bookmark for the rest. */
function rowIcon(item: BookmarkItem): LucideIcon {
  if (isFavourite(item)) return Globe
  if (item.blanks.length > 0) return Braces
  return Bookmark
}

interface SeshPagesProps {
  pages: WebWindow[]
  seshFolder: string | undefined
  onClose: () => void
}

/** The pages open in the sesh, to bring one forward or save it as a bookmark. */
function SeshPages({ pages, seshFolder, onClose }: SeshPagesProps) {
  return (
    <section className={styles.results} aria-label="Pages open in this sesh">
      <h3 className={styles.heading}>Pages open in this sesh</h3>
      <ul className={styles.list}>
        {pages.map((page) => (
          <li key={page.id} className={styles.row} data-sesh-page={page.address}>
            <button
              type="button"
              className={styles.open}
              title={`${page.address}\nIn ${BROWSERS[page.browser].name}. Click to bring its window forward`}
              onClick={() => {
                onClose()
                bringWebWindowForward(page.id)
              }}
            >
              <AppWindow size={14} aria-hidden />
              <span className={styles.name}>{page.title ?? page.address}</span>
            </button>
            <Button
              icon={BookmarkPlus}
              tooltip={`Save ${page.title ?? page.address} as a bookmark`}
              onClick={() => saveAsBookmark(page.address, page.title, seshFolder)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
