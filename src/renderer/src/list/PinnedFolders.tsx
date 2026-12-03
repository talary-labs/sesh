import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { folderKey } from '../../../shared/folders'
import type { Pin } from '../../../shared/pins'
import type { OpenSesh } from '../../../shared/sesh'
import type { ListEntry } from '../../../shared/sesh-list'
import { pinnedConversationIds, type FolderGroup as Group } from './list-view'
import { PIN_DRAG_TYPE, dropBefore, dropIndex, dropMoves } from './pins'
import { movePin, pickAndPin, pickPinAndStart, pinButton, startFromPin } from './pin-actions'
import { useAppStore } from '../store'
import { FolderGroup } from './FolderGroup'
import { NoMatchLine, type NoMatch } from './ListEmpty'
import type { OnMenu } from './ListMenu'
import { PinMenu } from './PinMenu'
import styles from './PinnedFolders.module.css'

const onStart = (folder: string): void => void startFromPin(folder)

interface PinnedFoldersProps {
  pins: Pin[]
  /** One per pin, in the same order, narrowed by the search. */
  groups: Group[]
  /** Whether each group is expanded, by folder key. */
  expanded: (key: string) => boolean
  searching: boolean
  shownSeshId: string | null
  open: ReadonlyMap<string, OpenSesh>
  now: Date
  onToggle: (key: string) => void
  onOpen: (entry: ListEntry) => void
  onTogglePin: (folder: string, pinned: boolean) => void
  onMenu: OnMenu
  /** Set while a search leaves every pin without a matching entry, so the panel says so. */
  noMatch: NoMatch | null
}

/**
 * The Pinned panel's content, the user's pinned folders: each a folder group listing the folder's seshes and
 * conversations, in the user's order. The search narrows their entries but never hides a pin.
 */
export function PinnedFolders({ pins, groups, expanded, noMatch, onTogglePin, ...rest }: PinnedFoldersProps) {
  const highlight = useAppStore((state) => state.listHighlight)
  const pinnedIds = useMemo(() => pinnedConversationIds(pins), [pins])
  const list = useRef<HTMLUListElement>(null)
  /** Where a dragged pin would land: before the pin at this place, or at the end when it is the number of pins. */
  const [dropAt, setDropAt] = useState<number | null>(null)
  /** The folder key of the pin being dragged, set as the drag starts. */
  const dragged = useRef<string | null>(null)
  /** The same key for drawing: the row is dimmed a moment after the drag starts. */
  const [dimmed, setDimmed] = useState<string | null>(null)
  /** A pin moved with the keyboard keeps the keyboard once it is in its new place. Holds its folder key. */
  const refocus = useRef<string | null>(null)

  useEffect(() => {
    if (refocus.current === null) return
    pinButton(refocus.current)?.focus()
    refocus.current = null
  }, [pins])

  // Stable, so the effects below can hold it.
  const [endDrag] = useState(() => (): void => {
    dragged.current = null
    setDropAt(null)
    setDimmed(null)
  })

  // A row taken away mid-drag never sees its dragend, so the drag also ends at the document or with the pin.
  useEffect(() => {
    document.addEventListener('dragend', endDrag)
    return () => document.removeEventListener('dragend', endDrag)
  }, [endDrag])

  useEffect(() => {
    if (dragged.current !== null && !pins.some((pin) => folderKey(pin.folder) === dragged.current)) endDrag()
  }, [pins, endDrag])

  useEffect(() => {
    if (highlight) pinButton(highlight.key)?.scrollIntoView({ block: 'nearest' })
  }, [highlight])

  // Stable, so the pin groups are not drawn again for nothing.
  const [onMove] = useState(() => (folder: string, toIndex: number): void => {
    if (list.current?.contains(document.activeElement)) refocus.current = folderKey(folder)
    void movePin(folder, toIndex)
  })

  /** The pinned folders come first; folders here only for their pinned conversations follow and have no place to move. */
  const folderCount = pins.filter((pin) => !pin.onlyConversations).length

  const onDragStart = (event: DragEvent<HTMLLIElement>, key: string): void => {
    if (!event.dataTransfer.types.includes(PIN_DRAG_TYPE)) return
    dragged.current = key
    // After the browser takes its picture of the row, so the picture is not dimmed; not once the drag is over.
    setTimeout(() => {
      if (dragged.current === key) setDimmed(key)
    })
  }

  const onDragOver = (event: DragEvent<HTMLLIElement>, index: number): void => {
    if (!event.dataTransfer.types.includes(PIN_DRAG_TYPE)) return
    if (index >= folderCount) {
      setDropAt(null)
      return
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const box = event.currentTarget.getBoundingClientRect()
    const before = dropBefore(index, event.clientY, box.top, box.height)
    const from = pins.findIndex((pin) => folderKey(pin.folder) === dragged.current)
    setDropAt(from === -1 || dropMoves(from, before) ? before : null)
  }

  const onDrop = (event: DragEvent<HTMLLIElement>): void => {
    event.preventDefault()
    // The pin is found by its folder at the drop, so a list that changed during the drag still moves the right pin.
    const key = folderKey(event.dataTransfer.getData(PIN_DRAG_TYPE))
    const from = pins.findIndex((pin) => folderKey(pin.folder) === key)
    const pin = pins[from]
    if (pin && dropAt !== null && dropMoves(from, dropAt)) void movePin(pin.folder, dropIndex(from, dropAt))
    endDrag()
  }

  const onDragLeave = (event: DragEvent<HTMLUListElement>): void => {
    if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDropAt(null)
  }

  return (
    <>
      {noMatch && <NoMatchLine what="No pinned conversation" noMatch={noMatch} />}
      {pins.length === 0 ? (
        <p className={styles.hint}>
          Pin the folders you work in most, and their seshes are listed here. Use Pin in this panel's title bar, or
          right-click a folder in any panel and pick Pin folder. To keep one conversation at hand, right-click it and
          pick Pin conversation, or use the pin beside the shown sesh's name at the top.
        </p>
      ) : (
        <ul ref={list} className={styles.pins} onDragLeave={onDragLeave}>
          {pins.map((pin, index) => {
            const group = groups[index]
            if (!group) return null
            // The end of the pinned folders is drawn below the last one, not above what follows it.
            const drop =
              dropAt === index && index < folderCount
                ? 'above'
                : dropAt === folderCount && index === folderCount - 1
                  ? 'below'
                  : null
            return (
              <li
                key={group.key}
                className={[
                  styles.row,
                  group.key === highlight?.key ? styles.highlighted : '',
                  drop === 'above' ? styles.dropAbove : '',
                  drop === 'below' ? styles.dropBelow : '',
                  group.key === dimmed ? styles.dragging : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                data-drop={drop ?? undefined}
                data-dragging={group.key === dimmed || undefined}
                onDragStart={(event) => onDragStart(event, group.key)}
                onDragOver={(event) => onDragOver(event, index)}
                onDrop={onDrop}
                onDragEnd={endDrag}
              >
                <FolderGroup
                  group={group}
                  section="pinned"
                  expanded={expanded(group.key)}
                  pins={{
                    folderPinned: !pin.onlyConversations,
                    conversationIds: pinnedIds,
                    onToggleFolder: onTogglePin,
                  }}
                  missing={pin.missing}
                  {...(pin.onlyConversations
                    ? { onlyConversations: { conversationIds: pin.conversationIds ?? [] } }
                    : { place: { index, count: folderCount, onMove } })}
                  onNewSesh={onStart}
                  {...rest}
                />
              </li>
            )
          })}
        </ul>
      )}
      {highlight && (
        <p className={styles.notice} role="status">
          {highlight.message}
        </p>
      )}
    </>
  )
}

/** The Pinned panel's button: pin a folder, or pin one and start a sesh there. */
export function PinnedActions() {
  return <PinMenu onPin={() => void pickAndPin()} onPinAndStart={() => void pickPinAndStart()} />
}
