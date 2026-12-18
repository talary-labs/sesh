import { Bookmark, BookmarkPlus, Braces, ChevronDown, ChevronUp, Globe, History, Pin, PinOff, Star } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { pagesView, prepareSearch, type Page, type PagePin, type PagesList } from '../../../shared/pages'
import { saveAsBookmark } from '../bookmarks/bookmark-actions'
import { Button } from '../components/Button'
import { shortcutKey } from '../shortcuts'
import { useAppStore } from '../store'
import { nextPageRow, panelRows, type PanelRow } from './page-rows'
import styles from './PagesPanel.module.css'

interface PagesPanelProps {
  /** The shown sesh, where pages open; with none, they open in the browser outside sesh. */
  seshId: string | null
  seshFolder: string | undefined
  onClose: () => void
}

/**
 * The panel under the Bookmarks button: the owner's bookmarks, the browser's favourites and the pages of its history,
 * by site, with one search over all of them. Escape or a click outside closes it.
 */
export function PagesPanel({ seshId, seshFolder, onClose }: PagesPanelProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [list, setList] = useState<PagesList | null>(null)
  const [pins, setPins] = useState<PagePin[]>([])
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(-1)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [message, setMessage] = useState<string | null>(null)
  const opening = useRef(false)
  const listId = useId()
  const openDialog = useAppStore((state) => state.openDialog)

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    let current = true
    void window.sesh.pages.list(seshId).then((loaded) => {
      if (!current) return
      setList(loaded)
      setPins(loaded.pins)
    })
    const off = window.sesh.pages.onPinsChanged(setPins)
    return () => {
      current = false
      off()
    }
  }, [seshId])

  // Grouped once for a list and its pins; typing only searches the prepared pages.
  const view = useMemo(() => {
    if (!list) return null
    const pages = list.sites.flatMap((site) => site.pages)
    return { ...pagesView(pages, pins), searchable: prepareSearch(pages) }
  }, [list, pins])
  const rows = useMemo(() => (view ? panelRows({ ...view, query, expanded }) : []), [view, query, expanded])
  // With words typed the best match is chosen at once, so Enter opens it.
  const fallback = query.trim() ? nextPageRow(rows, -1, 1) : -1
  const index = rows[selected]?.kind === 'page' ? selected : fallback

  const open = async (page: Page): Promise<void> => {
    if (page.hasBlanks && page.bookmark) {
      if (seshId === null) setMessage('Show a sesh first: a smart address opens in a sesh, where its blanks are asked.')
      else openDialog({ kind: 'bookmark-search', seshId, start: page.bookmark })
      return
    }
    let problem: string | null
    if (page.bookmark && seshId !== null) {
      const result = await window.sesh.bookmarks.open(seshId, page.bookmark, {})
      problem = result.outcome === 'problem' ? result.message : null
    } else {
      problem = await window.sesh.pages.open(seshId, page.address)
    }
    if (problem) setMessage(problem)
    else onClose()
  }

  const openOnce = (page: Page): void => {
    if (opening.current) return
    opening.current = true
    setMessage(null)
    void open(page).finally(() => {
      opening.current = false
    })
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const next = nextPageRow(rows, index, event.key === 'ArrowDown' ? 1 : -1)
      setSelected(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      const row = rows[index]
      if (row?.kind === 'page') openOnce(row.page)
    }
  }

  const where = seshId === null ? 'in your browser, outside sesh, as no sesh is shown' : 'in the shown sesh'
  return (
    <dialog
      ref={ref}
      className={styles.panel}
      aria-label="Bookmarks and pages"
      data-pages-loaded={list !== null}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        // The dialog element itself is what lies outside the panel's box.
        if (event.target === ref.current) onClose()
      }}
    >
      <div className={styles.box}>
        <input
          autoFocus
          className={styles.search}
          placeholder="Search bookmarks, favourites and pages you visited"
          title={`Type words of a page's name or address. Up and Down choose a page, Enter opens it ${where}, Esc closes (${shortcutKey('pages')})`}
          aria-label="Search bookmarks and pages"
          aria-controls={listId}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setSelected(-1)
            setMessage(null)
          }}
          onKeyDown={onKeyDown}
        />
        {message && (
          <p className={styles.message} role="status">
            {message}
          </p>
        )}
        <ul id={listId} className={styles.list} aria-label="Sites and pages">
          {rows.map((row, at) => (
            <Row
              key={rowKey(row)}
              id={`${listId}-${at}`}
              row={row}
              selected={at === index}
              where={where}
              canOpenBlanks={seshId !== null}
              onOpen={openOnce}
              onPin={(pin, on) => void window.sesh.pages.pin(pin, on)}
              onSave={(page) => saveAsBookmark(page.address, page.name, seshFolder)}
              onExpand={(site, on) => {
                const next = new Set(expanded)
                if (on) next.add(site)
                else next.delete(site)
                setExpanded(next)
              }}
            />
          ))}
        </ul>
        {list && rows.length === 0 && (
          <p className={styles.empty}>
            {query.trim()
              ? 'No bookmark, favourite or visited page matches these words.'
              : `Nothing here yet. Your bookmarks, your ${list.browserName} favourites and the pages you visit often in ${list.browserName} are listed here, by site.`}
          </p>
        )}
        {list && <p className={styles.foot}>{footText(list, where)}</p>}
      </div>
    </dialog>
  )
}

function rowKey(row: PanelRow): string {
  if (row.kind === 'heading') return `heading\n${row.title}`
  if (row.kind === 'site') return `site\n${row.site.site}`
  return `${row.under}\n${row.page.key}`
}

/** What the panel reads and where a page opens, in one line. */
function footText(list: PagesList, where: string): string {
  const history =
    list.history.state === 'shown'
      ? `Pages you visited come from ${list.browserName}'s history. sesh reads it on this computer only, never changes it and never sends it anywhere. Settings turns it off.`
      : list.history.state === 'off'
        ? `Pages from ${list.browserName}'s history are turned off in Settings.`
        : list.history.message
  return `A page opens ${where}. ${history}`
}

/** Braces for a smart address, a bookmark for the owner's own, a star for a favourite, a clock for a visited page. */
function PageIcon({ page }: { page: Page }) {
  if (page.hasBlanks) return <Braces size={14} aria-hidden />
  if (page.sources.includes('bookmark')) return <Bookmark size={14} aria-hidden />
  return page.sources.includes('favourite') ? <Star size={14} aria-hidden /> : <History size={14} aria-hidden />
}

function sourceText(page: Page): string {
  if (page.hasBlanks) return 'A smart address of yours: its blanks are asked when it opens'
  if (page.sources.includes('bookmark')) return 'A bookmark of yours'
  if (page.sources.includes('favourite')) return "A favourite of your browser's"
  return `Visited ${page.visits === 1 ? 'once' : `${page.visits} times`}`
}

interface RowProps {
  id: string
  row: PanelRow
  selected: boolean
  where: string
  canOpenBlanks: boolean
  onOpen: (page: Page) => void
  onPin: (pin: PagePin, on: boolean) => void
  onSave: (page: Page) => void
  onExpand: (site: string, on: boolean) => void
}

function Row({ id, row, selected, where, canOpenBlanks, onOpen, onPin, onSave, onExpand }: RowProps) {
  if (row.kind === 'heading') {
    return (
      <li className={styles.heading}>
        <Pin size={12} aria-hidden />
        {row.title}
      </li>
    )
  }
  if (row.kind === 'site') {
    const { site, hidden, expanded } = row
    return (
      <li className={styles.site} data-site-row={site.site} data-pinned={site.pinned}>
        <Globe size={14} aria-hidden />
        <span className={styles.siteName}>{site.site}</span>
        {(hidden > 0 || expanded) && (
          <Button
            icon={expanded ? ChevronUp : ChevronDown}
            label={expanded ? 'Fewer' : `${hidden} more`}
            data-site-more
            tooltip={expanded ? `Show only the most used pages of ${site.site}` : `Show all the pages of ${site.site}`}
            onClick={() => onExpand(site.site, !expanded)}
          />
        )}
        <Button
          icon={site.pinned ? PinOff : Pin}
          aria-pressed={site.pinned}
          data-pin-site
          tooltip={
            site.pinned
              ? `${site.site} is pinned: it stays at the top. Click to unpin it`
              : `Pin ${site.site}, so it stays at the top of the list`
          }
          onClick={() => onPin({ kind: 'site', key: site.site }, !site.pinned)}
        />
      </li>
    )
  }
  const { page, pinned, under } = row
  const blocked = page.hasBlanks && !canOpenBlanks
  const saved = page.sources.includes('bookmark')
  return (
    <li
      id={id}
      className={styles.page}
      data-selected={selected}
      data-page-row={page.name}
      data-under={under}
      data-source={page.sources.join(' ')}
    >
      <button
        type="button"
        className={styles.open}
        aria-disabled={blocked}
        title={`${page.address}\n${sourceText(page)}. ${blocked ? 'Show a sesh to open it' : `Opens ${where}`}`}
        onClick={() => onOpen(page)}
      >
        <PageIcon page={page} />
        <span className={styles.name}>{page.name}</span>
        <span className={styles.address}>{under === 'site' ? pathOf(page) : page.site}</span>
      </button>
      {!saved && (
        <Button
          icon={BookmarkPlus}
          data-save-page
          tooltip="Save as a bookmark of yours, where it can get a name, blanks, tags and folders"
          onClick={() => onSave(page)}
        />
      )}
      <Button
        icon={pinned ? PinOff : Pin}
        aria-pressed={pinned}
        data-pin-page
        tooltip={pinned ? 'This page is pinned at the top. Click to unpin it' : 'Pin this page at the top of the list'}
        onClick={() => onPin({ kind: 'page', key: page.key }, !pinned)}
      />
    </li>
  )
}

/** The part of a page's address after its site, which is what tells the pages of one site apart. */
function pathOf(page: Page): string {
  const shown = page.hasBlanks ? page.address : page.key
  const at = shown.indexOf(page.site)
  const rest = at < 0 ? shown : shown.slice(at + page.site.length)
  return rest === '/' ? '' : rest
}
