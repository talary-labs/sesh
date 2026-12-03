import { Bookmark, BookmarkPlus, Copy, Pencil, Pin, PinOff, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Bookmark as BookmarkType, BookmarksOverview } from '../../../shared/bookmarks/types'
import { MAX_PINNED } from '../../../shared/bookmarks/types'
import { draftOf, emptyDraft } from './bookmark-actions'
import { useAppStore } from '../store'
import styles from './BookmarksDialog.module.css'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'

interface BookmarksDialogProps {
  /** The shown sesh's folder, offered when adding a bookmark. */
  seshFolder?: string
  onClose: () => void
}

/**
 * The owner's bookmarks, to add, change, pin and delete, and the bookmarks files of the open seshes' folders, which are
 * read only and can be copied.
 */
export function BookmarksDialog({ seshFolder, onClose }: BookmarksDialogProps) {
  const own = useAppStore((state) => state.bookmarks)
  const openDialog = useAppStore((state) => state.openDialog)
  const [overview, setOverview] = useState<BookmarksOverview | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    void window.sesh.bookmarks.overview().then((loaded) => current && setOverview(loaded))
    return () => {
      current = false
    }
  }, [own])

  const edit = (draft = emptyDraft()): void =>
    openDialog({ kind: 'bookmark-form', draft, back: 'bookmarks', ...(seshFolder ? { seshFolder } : {}) })
  const pin = async (bookmark: BookmarkType): Promise<void> => {
    const result = await window.sesh.bookmarks.save({ ...draftOf(bookmark), pinned: bookmark.pin === undefined })
    setMessage(result.outcome === 'problem' ? result.message : null)
  }
  const copy = async (name: string, address: string, tags: string[]): Promise<void> => {
    const result = await window.sesh.bookmarks.copy(name, address, tags)
    setMessage(result.outcome === 'saved' ? `Copied to your bookmarks as "${result.bookmark.name}".` : result.message)
  }

  return (
    <Dialog
      title="Bookmarks"
      icon={Bookmark}
      wide
      onClose={onClose}
      actions={
        <>
          <Button
            icon={BookmarkPlus}
            label="Add bookmark"
            tooltip="Save a new bookmark or smart address"
            onClick={() => edit()}
          />
          <Button icon={X} label="Close" tooltip="Close the Bookmarks window (Esc)" onClick={onClose} />
        </>
      }
    >
      <p className={styles.help}>
        Bookmarks open pages in a sesh by name, from Web page or bookmark in the + menu of the tab bar, or from the
        agent. A smart address has blanks, such as {'{ticket}'}, filled in when it opens. Up to {MAX_PINNED} can be
        pinned to the + menu, for one click. Your bookmarks are kept in bookmarks.json in sesh&apos;s data folder.
      </p>
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}
      <h3 className={styles.section}>My bookmarks</h3>
      {own.length === 0 ? (
        <p className={styles.help}>
          You have no bookmarks yet. Add one, or save a page open in a sesh from Web page or bookmark in its + menu.
        </p>
      ) : (
        <ul className={styles.rows} aria-label="My bookmarks">
          {own.map((bookmark) => (
            <li key={bookmark.id} className={styles.row} data-bookmark={bookmark.name}>
              <div className={styles.main}>
                <span className={styles.name}>{bookmark.name}</span>
                <span className={`${styles.muted} ${styles.mono}`} title={bookmark.address}>
                  {bookmark.address}
                </span>
                <span className={styles.muted}>
                  {[
                    bookmark.tags.length > 0 ? `Tags: ${bookmark.tags.join(', ')}` : '',
                    bookmark.folders.length > 0 ? `Folders: ${bookmark.folders.join(', ')}` : 'Every sesh',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              {deleting === bookmark.id ? (
                <>
                  <span>Delete {bookmark.name}?</span>
                  <Button
                    icon={Trash2}
                    label="Delete"
                    variant="danger"
                    tooltip="Delete this bookmark for good"
                    onClick={() => {
                      setDeleting(null)
                      void window.sesh.bookmarks.delete(bookmark.id)
                    }}
                  />
                  <Button icon={X} label="Keep" tooltip="Keep this bookmark" onClick={() => setDeleting(null)} />
                </>
              ) : (
                <>
                  <Button
                    icon={bookmark.pin === undefined ? Pin : PinOff}
                    label={bookmark.pin === undefined ? 'Pin' : 'Unpin'}
                    tooltip={
                      bookmark.pin === undefined
                        ? `List ${bookmark.name} in the + menu of the tab bar, for one click`
                        : `Take ${bookmark.name} off the + menu of the tab bar`
                    }
                    onClick={() => void pin(bookmark)}
                  />
                  <Button
                    icon={Pencil}
                    label="Edit"
                    tooltip={`Change ${bookmark.name}`}
                    onClick={() => edit(draftOf(bookmark))}
                  />
                  <Button
                    icon={Trash2}
                    label="Delete"
                    tooltip={`Delete ${bookmark.name}; sesh asks first`}
                    onClick={() => setDeleting(bookmark.id)}
                  />
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {overview?.folderFiles.map((file) => (
        <section key={file.file} aria-label={`Bookmarks of ${file.folder}`}>
          <h3 className={styles.section} title={file.file}>
            From {file.folder}
          </h3>
          <p className={styles.help}>
            Read only: this folder keeps them in .sesh/bookmarks.json, which sesh never changes. Copy one to change it.
          </p>
          {file.problem && <p className={styles.problem}>The file cannot be used: {file.problem}</p>}
          <ul className={styles.rows}>
            {file.bookmarks.map((bookmark) => (
              <li key={bookmark.name} className={styles.row} data-folder-bookmark={bookmark.name}>
                <div className={styles.main}>
                  <span className={styles.name}>{bookmark.name}</span>
                  <span className={`${styles.muted} ${styles.mono}`}>{bookmark.address}</span>
                </div>
                <Button
                  icon={Copy}
                  label="Copy to my bookmarks"
                  tooltip="Copy into your own bookmarks, where you can change it"
                  onClick={() => void copy(bookmark.name, bookmark.address, bookmark.tags)}
                />
              </li>
            ))}
          </ul>
          {file.leftOut.length > 0 && (
            <ul className={styles.leftOut} aria-label="Left out">
              {file.leftOut.map((entry, at) => (
                <li key={at}>
                  Left out{entry.name ? ` "${entry.name}"` : ''}: {entry.reason}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </Dialog>
  )
}
