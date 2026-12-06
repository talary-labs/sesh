import { Circle, CircleDashed, CircleStop, SquareTerminal } from 'lucide-react'
import { memo, type CSSProperties } from 'react'
import { shownActivity, type OpenSesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { folderName } from '../../../shared/folders'
import type { ListEntry } from '../../../shared/sesh-list'
import { entryLabel, sameEntry, type ConversationPin } from './list-view'
import { NOTHING_TO_PIN_TEXT, toggleConversationPin } from './pin-actions'
import { fullDateTime, relativeTime } from './relative-time'
import { activityText } from '../../../shared/activity-text'
import { statusText } from '../sesh/sesh-labels'
import { useAppStore } from '../store'
import { ActivityIcon } from '../sesh/ActivityIcon'
import { LargeMemory, memoryLine } from '../sesh/Memory'
import { StatusIcon } from '../sesh/SeshStatus'
import styles from './FolderGroup.module.css'
import { isMenuKey, menuAnchor, type EntrySection, type OnMenu } from './ListMenu'
import { PinToggle } from './PinToggle'

/** How an entry looks and what clicking it does, by the state of its sesh. */
type EntryLook = 'running' | 'ended' | 'closed' | 'outside'

const OPEN_TEXT = 'Open. Click to switch to it'

const DESCRIPTIONS: Partial<Record<EntryLook, string>> = {
  closed: 'Closed. Click to reopen it and carry on where it left off',
  outside: 'Started outside sesh. Click to open it in a new sesh and carry on where it left off',
}

const MENU_TEXT: Record<EntrySection, string> = {
  pinned: 'Right-click for more: hide it, pin or unpin it, or open its folder in the file manager',
  folders: 'Right-click for more: hide it, pin or unpin it, or open its folder in the file manager',
  hidden: 'Right-click for more: unhide it, pin or unpin it, or open its folder in the file manager',
}

/** What clicking a row's pin in Pinned does. */
function pinTooltip(pin: ConversationPin): string {
  if (pin.pinned) return 'Pinned. Click to unpin this conversation. It stays here while its folder is pinned'
  if (pin.id === undefined) return NOTHING_TO_PIN_TEXT
  return 'Here because its folder is pinned. Click to pin this conversation too, so it stays here when the folder is unpinned'
}

function EntryIcon({ look }: { look: EntryLook }) {
  switch (look) {
    case 'running':
      return <Circle size={10} fill="currentColor" className={styles.running} aria-hidden />
    case 'ended':
      return <CircleStop size={14} className={styles.ended} aria-hidden />
    case 'closed':
      return <CircleDashed size={14} className={styles.closedIcon} aria-hidden />
    case 'outside':
      return <SquareTerminal size={14} className={styles.closedIcon} aria-hidden />
  }
}

/** The mark of an open sesh: what its agent does, else whether its conversation runs, as on its Active entry. */
function OpenIcon({ open }: { open: OpenSesh }) {
  const activity = shownActivity(open.status, open.activity, open.background)
  return activity ? (
    <ActivityIcon activity={activity} background={open.background} seshId={open.sesh.id} />
  ) : (
    <StatusIcon status={open.status} />
  )
}

interface ListEntryRowProps {
  entry: ListEntry
  /** The section the entry is drawn in. */
  section: EntrySection
  /** The sesh this window shows. */
  shown: boolean
  /** Set while the entry's sesh is open. */
  open: OpenSesh | undefined
  now: Date
  onOpen: (entry: ListEntry) => void
  onMenu: OnMenu
  /** Shows the folder's name on the row, for a list not grouped by folder. */
  showFolder?: boolean
  /** Only in Pinned: whether its conversation is pinned, for the pin at its left. */
  pin?: ConversationPin
}

/** One sesh or conversation. Drawn again only when something it shows changed. */
export const ListEntryRow = memo(
  function ListEntryRow({ entry, section, shown, open, now, onOpen, onMenu, showFolder, pin }: ListEntryRowProps) {
    // An open sesh's own status is newer than the entry's, which follows the saved list.
    const look: EntryLook = open ? open.status.state : entry.kind === 'sesh' ? entry.state : 'outside'
    const label = entryLabel(entry)
    const lastActive = fullDateTime(entry.lastActiveAt)
    const activity = open && shownActivity(open.status, open.activity, open.background)
    const bytes = useAppStore((state) => (open ? state.memory[open.sesh.id] : undefined))
    const tooltip = [
      label,
      entry.folder,
      open ? OPEN_TEXT : DESCRIPTIONS[look],
      open && statusText(open.status),
      activity && activityText(activity, open.background),
      memoryLine(bytes),
      lastActive && `Last active ${lastActive}`,
      MENU_TEXT[section],
    ]
    const ids =
      entry.kind === 'sesh' ? { 'data-sesh-id': entry.seshId } : { 'data-conversation-id': entry.conversationId }
    const colour = open?.sesh.colour ?? (entry.kind === 'sesh' ? entry.colour : undefined)
    return (
      <li className={pin ? styles.pinnedRow : undefined}>
        {pin && (
          <PinToggle
            what="conversation"
            pinned={pin.pinned}
            tooltip={pinTooltip(pin)}
            disabled={pin.id === undefined}
            onToggle={() => toggleConversationPin(pin, entry.folder)}
          />
        )}
        <button
          type="button"
          className={[
            styles.entry,
            shown ? styles.shown : '',
            open ? styles.open : '',
            look === 'closed' || look === 'outside' ? styles.closed : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={
            open && colour !== undefined
              ? ({ '--sesh-colour': seshColour(colour).background } as CSSProperties)
              : undefined
          }
          aria-current={shown ? 'true' : undefined}
          data-state={look}
          data-open={open !== undefined}
          data-activity={activity}
          {...ids}
          title={tooltip.filter(Boolean).join('\n')}
          data-list-item
          onClick={() => onOpen(entry)}
          onContextMenu={(event) => {
            event.preventDefault()
            onMenu({ kind: 'entry', entry, section }, menuAnchor(event))
          }}
          onKeyDown={(event) => {
            if (!isMenuKey(event)) return
            event.preventDefault()
            onMenu({ kind: 'entry', entry, section }, menuAnchor(event))
          }}
        >
          {!open && colour !== undefined && (
            <span
              className={styles.colour}
              style={{ background: seshColour(colour).background }}
              data-colour={colour}
              aria-hidden
            />
          )}
          {open ? <OpenIcon open={open} /> : <EntryIcon look={look} />}
          <span className={styles.label}>{label}</span>
          {showFolder && (
            <span className={styles.rowFolder} data-row-folder>
              {folderName(entry.folder)}
            </span>
          )}
          <LargeMemory bytes={bytes} />
          <span className={styles.time}>{relativeTime(entry.lastActiveAt, now)}</span>
        </button>
      </li>
    )
  },
  (a, b) =>
    sameEntry(a.entry, b.entry) &&
    a.section === b.section &&
    a.shown === b.shown &&
    openLook(a.open) === openLook(b.open) &&
    a.now === b.now &&
    a.onOpen === b.onOpen &&
    a.onMenu === b.onMenu &&
    a.showFolder === b.showFolder &&
    a.pin?.pinned === b.pin?.pinned &&
    a.pin?.id === b.pin?.id,
)

/** What an open sesh's row shows of it, so status updates that change none of it skip the row. */
function openLook(open: OpenSesh | undefined): string {
  if (!open) return ''
  const { status, activity, sesh, background } = open
  return [
    status.state,
    status.state === 'ended' && status.unexpected,
    activity,
    sesh.colour,
    JSON.stringify(background),
  ].join(' ')
}
