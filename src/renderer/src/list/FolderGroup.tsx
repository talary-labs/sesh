import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderGit2,
  GripVertical,
  PinOff,
  Plus,
  TriangleAlert,
} from 'lucide-react'
import { memo, type KeyboardEvent, type ReactNode } from 'react'
import type { OpenSesh } from '../../../shared/sesh'
import type { ListEntry } from '../../../shared/sesh-list'
import { conversationIdsOf, conversationPin, entryKey, sameGroup, type FolderGroup as Group } from './list-view'
import { PIN_DRAG_TYPE, pinKeyAction } from './pins'
import { unpinConversation } from './pin-actions'
import { Button } from '../components/Button'
import styles from './FolderGroup.module.css'
import { ListEntryRow } from './ListEntryRow'
import { isMenuKey, menuAnchor, type EntrySection, type ListSection, type MenuAnchor, type OnMenu } from './ListMenu'
import { PinToggle } from './PinToggle'

const WORKTREE_TEXT = 'A git worktree: one piece of work checked out beside its repo'
const MISSING_TEXT =
  'This folder cannot be found. It may have been moved, deleted or be on a drive that is not connected'
const PIN_KEYS_TEXT = 'Drag it, or use Alt+Up and Alt+Down, to reorder the pinned folders. Delete unpins it'
const GRIP_TEXT = 'Drag to reorder pinned folders; Alt+Up/Alt+Down from the keyboard'

const ONLY_CONVERSATIONS_MENU_TEXT =
  'Here for its pinned conversations only. Right-click for more: pin the whole folder, unpin its conversations, start a sesh in it, or open it in the file manager'

const MENU_TEXT: Record<ListSection, string> = {
  active: 'Right-click for more: pin this folder, start a sesh in it, or open it in the file manager',
  pinned: 'Right-click for more: unpin this folder, start a sesh in it, or open it in the file manager',
  folders: 'Right-click for more: pin or hide this folder, start a sesh in it, or open it in the file manager',
  hidden: 'Right-click for more: pin or unhide this folder, start a sesh in it, or open it in the file manager',
}

interface FolderHeaderProps {
  group: Pick<Group, 'key' | 'folder' | 'name' | 'worktree'>
  count: number
  section: ListSection
  expanded: boolean
  missing?: boolean
  /** Called with the group's key: collapses or expands it. */
  onToggle: (key: string) => void
  /** Called with the group's folder. */
  onNewSesh: (folder: string) => void
  /** Left out for groups that have no menu. */
  onMenu?: (anchor: MenuAnchor) => void
  /** Keys the section adds, such as moving a pin. */
  onKey?: (event: KeyboardEvent) => void
  /** Buttons the section adds before New sesh. */
  actions?: ReactNode
  /** What the section puts before the folder's name, such as its pin in Pinned. */
  lead?: ReactNode
  /** Set when the header can be dragged, to the folder the drag carries. */
  dragFolder?: string
  /** Set for a folder in Pinned for its pinned conversations alone. */
  onlyConversations?: boolean
}

/**
 * The top line of a folder group: its kind and name (full path on hover), how many entries, and New sesh. Shared by
 * every section, so a folder looks and works the same wherever it is listed.
 */
export function FolderHeader({
  group,
  count,
  section,
  expanded,
  missing = false,
  onToggle,
  onNewSesh,
  onMenu,
  onKey,
  actions,
  lead,
  dragFolder,
  onlyConversations = false,
}: FolderHeaderProps) {
  const Chevron = expanded ? ChevronDown : ChevronRight
  const FolderIcon = missing ? TriangleAlert : group.worktree ? FolderGit2 : Folder
  const tooltip = [
    group.folder,
    missing && MISSING_TEXT,
    group.worktree && WORKTREE_TEXT,
    expanded ? 'Click to collapse this folder' : 'Click to show the seshes in this folder',
    section === 'pinned' && !onlyConversations && PIN_KEYS_TEXT,
    onMenu && (onlyConversations ? ONLY_CONVERSATIONS_MENU_TEXT : MENU_TEXT[section]),
  ]
  return (
    <div
      className={styles.header}
      draggable={dragFolder !== undefined}
      onDragStart={(event) => {
        if (dragFolder === undefined) return
        event.dataTransfer.setData(PIN_DRAG_TYPE, dragFolder)
        event.dataTransfer.effectAllowed = 'move'
      }}
      onContextMenu={(event) => {
        if (!onMenu) return
        event.preventDefault()
        onMenu(menuAnchor(event))
      }}
    >
      {lead}
      {section === 'pinned' && <Grip draggable={dragFolder !== undefined} />}
      <button
        type="button"
        className={`${styles.toggle} ${missing ? styles.missing : ''}`}
        aria-expanded={expanded}
        title={tooltip.filter(Boolean).join('\n')}
        data-worktree={group.worktree}
        data-pin={section === 'pinned' ? group.folder : undefined}
        data-missing={section === 'pinned' ? missing : undefined}
        data-list-item
        onClick={() => onToggle(group.key)}
        onKeyDown={(event) => {
          if (onMenu && isMenuKey(event)) {
            event.preventDefault()
            onMenu(menuAnchor(event))
          } else onKey?.(event)
        }}
      >
        <Chevron size={14} aria-hidden />
        <FolderIcon
          size={14}
          className={missing ? styles.missingIcon : group.worktree ? styles.worktreeIcon : styles.folderIcon}
          aria-label={missing ? 'Missing' : group.worktree ? 'Git worktree' : 'Folder'}
        />
        <span className={styles.name}>{group.name}</span>
        <span className={styles.count} aria-label={`${count} ${count === 1 ? 'entry' : 'entries'}`}>
          {count}
        </span>
      </button>
      {actions}
      <Button
        className={styles.headerAction}
        icon={Plus}
        tooltip={`New sesh in this folder: ${group.folder}`}
        onClick={() => onNewSesh(group.folder)}
      />
    </div>
  )
}

/** Says a pinned folder can be dragged; an empty space of the same width for one that cannot, so names line up. */
function Grip({ draggable }: { draggable: boolean }) {
  return draggable ? (
    <span className={styles.grip} title={GRIP_TEXT} aria-hidden data-grip>
      <GripVertical size={12} />
    </span>
  ) : (
    <span className={styles.gripSpace} aria-hidden />
  )
}

/** A pin's place among the pins, and how to move it. */
export interface PinPlace {
  index: number
  count: number
  /** Moves the pin to a place in the list, counted once the pin is taken out of it. */
  onMove: (folder: string, toIndex: number) => void
}

/** What Pinned knows of its pins, so a group there draws a pin at the left of itself and of each row. */
export interface PinsShown {
  /** Whether the group's folder is pinned itself, not only shown for its pinned conversations. */
  folderPinned: boolean
  /** The ids of every pinned conversation. */
  conversationIds: ReadonlySet<string>
  /** Called with the group's folder and whether it is pinned now. */
  onToggleFolder: (folder: string, pinned: boolean) => void
}

interface FolderGroupProps {
  group: Group
  /** The section the group is drawn in. */
  section: EntrySection
  expanded: boolean
  shownSeshId: string | null
  /** The open seshes by id, so their rows show they are open. */
  open: ReadonlyMap<string, OpenSesh>
  now: Date
  /** Called with the group's folder key. */
  onToggle: (key: string) => void
  onOpen: (entry: ListEntry) => void
  /** Called with the group's folder. */
  onNewSesh: (folder: string) => void
  /** Only in Pinned. */
  pins?: PinsShown
  onMenu: OnMenu
  /** Whether a search narrows the entries, so an empty group says nothing matches. */
  searching: boolean
  /** Only for a pin. */
  missing?: boolean
  /** Only for a pin. */
  place?: PinPlace
  /** Only for a folder in Pinned for its pinned conversations alone: their ids, so they can be unpinned. */
  onlyConversations?: { conversationIds: string[] }
}

const SECTION_NAMES: Record<EntrySection, string> = { pinned: 'Pinned', folders: '', hidden: 'Hidden' }

/** What an expanded group with no entries says. */
function emptyText(searching: boolean, missing: boolean, onlyConversations: boolean): string {
  if (searching) return 'No conversations in this folder match the search.'
  if (onlyConversations) return 'The conversations pinned here are no longer listed.'
  if (missing) return 'This folder cannot be found. Unpin it, or connect the drive it is on.'
  return 'No conversations in this folder. Use + to start a sesh here.'
}

/** One folder: its header and, when expanded, its entries. Drawn again only when something it shows changed. */
export const FolderGroup = memo(function FolderGroup(props: FolderGroupProps) {
  const { group, section, expanded, place, pins } = props
  const onPinKey = (event: KeyboardEvent): void => {
    const action = place && pinKeyAction(event)
    if (!place || !action) return
    event.preventDefault()
    if (action === 'unpin') pins?.onToggleFolder(group.folder, true)
    else if (action === 'move-up' && place.index > 0) place.onMove(group.folder, place.index - 1)
    else if (action === 'move-down' && place.index < place.count - 1) place.onMove(group.folder, place.index + 1)
  }
  return (
    <section
      className={styles.group}
      aria-label={SECTION_NAMES[section] ? `${SECTION_NAMES[section]}: ${group.folder}` : group.folder}
      data-folder={group.folder}
      data-section={section}
    >
      <FolderHeader
        group={group}
        count={group.entries.length}
        section={section}
        expanded={expanded}
        missing={props.missing}
        onToggle={props.onToggle}
        onNewSesh={props.onNewSesh}
        onlyConversations={props.onlyConversations !== undefined}
        onMenu={(anchor) => props.onMenu({ kind: 'group', group, section }, anchor)}
        onKey={place && onPinKey}
        actions={place && <MoveButtons name={group.name} folder={group.folder} place={place} />}
        lead={pins && <FolderPin folder={group.folder} pins={pins} />}
        dragFolder={place && group.folder}
      />
      {expanded &&
        (group.entries.length === 0 ? (
          <p className={styles.emptyGroup}>
            {emptyText(props.searching, props.missing ?? false, props.onlyConversations !== undefined)}
            {props.onlyConversations && !props.searching && (
              <Button
                className={styles.emptyAction}
                icon={PinOff}
                label="Unpin"
                tooltip="Remove these pins, and the folder with them, from Pinned"
                onClick={() => props.onlyConversations?.conversationIds.forEach(unpinConversation)}
              />
            )}
          </p>
        ) : (
          <ul className={styles.entries}>
            {group.entries.map((entry) => (
              <ListEntryRow
                key={entryKey(entry)}
                entry={entry}
                section={section}
                shown={entry.kind === 'sesh' && entry.seshId === props.shownSeshId}
                open={entry.kind === 'sesh' ? props.open.get(entry.seshId) : undefined}
                now={props.now}
                onOpen={props.onOpen}
                onMenu={props.onMenu}
                pin={pins && conversationPin(conversationIdsOf(entry), pins.conversationIds)}
              />
            ))}
          </ul>
        ))}
    </section>
  )
}, sameProps)

interface FlatEntriesProps {
  entries: ListEntry[]
  section: EntrySection
  shownSeshId: string | null
  open: ReadonlyMap<string, OpenSesh>
  now: Date
  onOpen: (entry: ListEntry) => void
  onMenu: OnMenu
}

/** Entries as one list, not grouped by folder, each row naming its folder. */
export function FlatEntries({ entries, open, shownSeshId, ...rest }: FlatEntriesProps) {
  return (
    <ul className={styles.entries} data-flat-list>
      {entries.map((entry) => (
        <ListEntryRow
          key={entryKey(entry)}
          entry={entry}
          shown={entry.kind === 'sesh' && entry.seshId === shownSeshId}
          open={entry.kind === 'sesh' ? open.get(entry.seshId) : undefined}
          showFolder
          {...rest}
        />
      ))}
    </ul>
  )
}

/** The pin at the left of a folder in Pinned: lit when the folder is pinned, unlit when only its conversations are. */
function FolderPin({ folder, pins }: { folder: string; pins: PinsShown }) {
  const { folderPinned, onToggleFolder } = pins
  return (
    <PinToggle
      what="folder"
      pinned={folderPinned}
      tooltip={
        folderPinned
          ? `Pinned. Click to unpin this folder (Delete). Conversations pinned on their own stay: ${folder}`
          : `Only its pinned conversations are here. Click to pin the whole folder, so everything in it is listed: ${folder}`
      }
      onToggle={() => onToggleFolder(folder, folderPinned)}
    />
  )
}

function MoveButtons({ name, folder, place }: { name: string; folder: string; place: PinPlace }) {
  return (
    <>
      <Button
        className={styles.headerAction}
        icon={ArrowUp}
        tooltip={`Move ${name} up (Alt+Up)`}
        disabled={place.index === 0}
        onClick={() => place.onMove(folder, place.index - 1)}
      />
      <Button
        className={styles.headerAction}
        icon={ArrowDown}
        tooltip={`Move ${name} down (Alt+Down)`}
        disabled={place.index === place.count - 1}
        onClick={() => place.onMove(folder, place.index + 1)}
      />
    </>
  )
}

function sameProps(a: FolderGroupProps, b: FolderGroupProps): boolean {
  return (
    sameGroup(a.group, b.group) &&
    a.section === b.section &&
    a.expanded === b.expanded &&
    a.shownSeshId === b.shownSeshId &&
    a.open === b.open &&
    a.now === b.now &&
    a.onToggle === b.onToggle &&
    a.onOpen === b.onOpen &&
    a.onNewSesh === b.onNewSesh &&
    a.pins?.folderPinned === b.pins?.folderPinned &&
    a.pins?.conversationIds === b.pins?.conversationIds &&
    a.pins?.onToggleFolder === b.pins?.onToggleFolder &&
    a.onMenu === b.onMenu &&
    a.searching === b.searching &&
    a.missing === b.missing &&
    a.place?.index === b.place?.index &&
    a.place?.count === b.place?.count &&
    a.place?.onMove === b.place?.onMove &&
    a.onlyConversations?.conversationIds.join() === b.onlyConversations?.conversationIds.join()
  )
}
