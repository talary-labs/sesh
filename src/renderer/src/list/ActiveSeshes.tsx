import {
  Columns2,
  Maximize2,
  ChevronsDownUp,
  ChevronsUpDown,
  PictureInPicture2,
  SquareArrowDownLeft,
  SquareArrowOutUpRight,
  X,
} from 'lucide-react'
import { useEffect, useState, type CSSProperties, type DragEvent, type KeyboardEvent } from 'react'
import { hasConversationScreen, shownActivity, type OpenSesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { requestClose, showSesh, toggleActiveGrouping, toggleFloating, toggleList } from '../actions'
import { activeGroupKey, type ActiveGroup, type ActiveSplit } from './list-view'
import { SPLIT_FULL_TEXT } from '../../../shared/splits'
import { seshNames } from '../../../shared/sesh-names'
import { activeDrop, type ActiveDrop, type ActivePlace } from '../split/drop-zones'
import {
  PANE_DRAG_TYPE,
  SESH_DRAG_TYPE,
  addToSplit,
  joinSplit,
  endSeshDrag,
  leaveSplit,
  setSeshDrag,
  startSeshDrag,
} from '../split/split-actions'
import { activityText } from '../../../shared/activity-text'
import { statusText } from '../sesh/sesh-labels'
import { shortcutKey } from '../shortcuts'
import { useAppStore } from '../store'
import { ActivityIcon } from '../sesh/ActivityIcon'
import { LargeMemory, memoryLine } from '../sesh/Memory'
import { Button } from '../components/Button'
import { SeshNames } from '../sesh/SeshNames'
import { FLOATING_TEXT, StatusIcon } from '../sesh/SeshStatus'
import styles from './ActiveSeshes.module.css'
import { FolderHeader } from './FolderGroup'
import { GroupingSwitch } from './GroupingSwitch'
import { NoMatchLine, type NoMatch } from './ListEmpty'
import { isMenuKey, menuAnchor, type OnMenu } from './ListMenu'
import { wrapIndex } from '../key-input'

const MENU_TEXT =
  'Drag onto the shown sesh, or onto another sesh here, to show them together as a split. Right-click for more: split, pin or unpin its conversation, or open its folder in the file manager'

interface ActiveSeshesProps {
  /** Newest activity first, held still while the pointer or the keyboard is on them. */
  seshes: OpenSesh[]
  shownSeshId: string | null
  /** Seshes whose terminal floats in a window of its own. Their entries say so. */
  floatingTabIds: string[]
  /** Whether the rest of the session list is hidden. */
  listHidden: boolean
  /** Set when the open seshes are grouped by folder: the folders of the seshes in no split. */
  groups: ActiveGroup[] | null
  /** The splits among the open seshes, each drawn as one group. */
  splits: ActiveSplit[]
  /** Collapse keys of the collapsed groups. */
  collapsed: ReadonlySet<string>
  onToggleGroup: (key: string) => void
  onNewSesh: (folder: string) => void
  onMenu: OnMenu
  /** Set while a search matches none of the open seshes, so the panel says so. */
  noMatch: NoMatch | null
}

/**
 * The Active panel's content: the open seshes, as one list or grouped by folder, one entry each, to switch, float, dock
 * and close them.
 */
export function ActiveSeshes(props: ActiveSeshesProps) {
  const { seshes, shownSeshId, floatingTabIds, listHidden, groups } = props
  const empty = seshes.length === 0
  // Rows that go away under the pointer never report it leaving, so the hold is let go here too.
  useEffect(() => {
    const release = (): void => {
      useAppStore.getState().holdActiveOrder('pointer', false)
      useAppStore.getState().holdActiveOrder('focus', false)
    }
    if (empty) release()
    return release
  }, [empty])
  const { splits } = props
  const drag = useAppStore((state) => state.seshDrag)
  const allSplits = useAppStore((state) => state.splits)
  const floatingSplits = useAppStore((state) => state.floatingSplits)
  const floats = (splitId: string): boolean => floatingSplits.some((floating) => floating.splitId === splitId)
  /** The split's group, or the place outside every group, that the dragged sesh is over. */
  const [overPlace, setOverPlace] = useState<string | null>(null)
  const over = drag ? overPlace : null
  const drawn = groups
    ? [
        ...splits.flatMap((split) => split.seshes),
        ...groups.flatMap((group) => (props.collapsed.has(activeGroupKey(group.key)) ? [] : group.seshes)),
      ]
    : seshes
  const dropFor = (place: ActivePlace): ActiveDrop => (drag ? activeDrop(allSplits, drag.seshId, place) : 'none')
  /** Marks what the drag is over when a drop there does something, or would if the split had room. */
  const onDragOver = (event: DragEvent<HTMLElement>, place: ActivePlace): void => {
    if (!carriesSesh(event)) return
    // A group and a row answer for themselves, so the list around them never offers to take the sesh out there.
    if (place !== null) event.stopPropagation()
    const drop = dropFor(place)
    if (drop === 'none') {
      setOverPlace(null)
      return
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = drop === 'full' ? 'none' : 'move'
    setOverPlace(placeKey(place))
  }
  const onDragLeave = (event: DragEvent<HTMLElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOverPlace(null)
  }
  const onDrop = (event: DragEvent<HTMLElement>, place: ActivePlace): void => {
    if (!drag || !carriesSesh(event)) return
    event.preventDefault()
    event.stopPropagation()
    const drop = dropFor(place)
    setOverPlace(null)
    setSeshDrag(null)
    const group = place && 'split' in place ? allSplits.find((split) => split.id === place.split) : undefined
    if (drop === 'join' && group) addToSplit(drag.seshId, group)
    else if (drop === 'split' && place && 'sesh' in place) void joinSplit(drag.seshId, place.sesh, 'after')
    else if (drop === 'leave') leaveSplit(drag.seshId)
  }
  const blockOf = new Map(splits.flatMap((block) => block.seshes.map((open) => [open.sesh.id, block] as const)))
  const names = new Map(seshes.map(({ sesh }) => [sesh.id, seshNames(sesh).name]))
  const shownSplitId = shownSeshId === null ? undefined : blockOf.get(shownSeshId)?.split.id
  /** What an entry says of its split: the other seshes, and whether it is the pane that fills the split. */
  const splitMark = (seshId: string): SplitMark | undefined => {
    const split = blockOf.get(seshId)?.split
    if (!split) return undefined
    const others = split.seshIds.filter((id) => id !== seshId).map((id) => names.get(id) ?? 'a sesh not listed')
    return {
      others,
      maximised: split.maximised === seshId,
      hidden: split.maximised !== undefined,
      floating: floats(split.id),
    }
  }
  const splitGroup = (block: ActiveSplit) => {
    const { split } = block
    const drop = over === split.id ? dropFor({ split: split.id }) : 'none'
    const members = split.seshIds.map((id) => names.get(id)).filter(Boolean)
    return (
      <div
        key={split.id}
        role="group"
        aria-label={`Split of ${members.join(', ')}`}
        className={styles.split}
        data-split-group={split.id}
        data-shown={split.id === shownSplitId}
        data-floating={floats(split.id)}
        data-drop={drop}
        onDragOver={(event) => onDragOver(event, { split: split.id })}
        onDragLeave={onDragLeave}
        onDrop={(event) => onDrop(event, { split: split.id })}
      >
        {/* Only while a sesh is dragged over the group, so the rows keep their place otherwise. */}
        {drop !== 'none' && (
          <p className={styles.splitDrop}>{drop === 'full' ? SPLIT_FULL_TEXT : 'Add to this split'}</p>
        )}
        {block.seshes.map(entry)}
      </div>
    )
  }
  /** The flat list: each split as one group where its first sesh comes, the other seshes on their own. */
  const flat = (): React.ReactNode[] => {
    const placed = new Set<ActiveSplit>()
    return seshes.flatMap((open) => {
      const block = blockOf.get(open.sesh.id)
      if (!block) return [entry(open)]
      if (placed.has(block)) return []
      placed.add(block)
      return [splitGroup(block)]
    })
  }
  const canLeave = dropFor(null) === 'leave'
  // Tab reaches the shown sesh, or the first entry drawn when the shown one is in a collapsed group.
  const tabStop = drawn.some(({ sesh }) => sesh.id === shownSeshId) ? shownSeshId : drawn[0]?.sesh.id
  const entry = (open: OpenSesh) => (
    <ActiveEntry
      key={open.sesh.id}
      open={open}
      shown={open.sesh.id === shownSeshId}
      tabStop={open.sesh.id === tabStop}
      floating={floatingTabIds.includes(open.sesh.id)}
      split={splitMark(open.sesh.id)}
      // A sesh in no split is a place to drop another sesh, to make a split of the two.
      dropTarget={
        blockOf.has(open.sesh.id)
          ? undefined
          : {
              over: over === placeKey({ sesh: open.sesh.id }),
              onDragOver: (event) => onDragOver(event, { sesh: open.sesh.id }),
              onDragLeave,
              onDrop: (event) => onDrop(event, { sesh: open.sesh.id }),
            }
      }
      onMenu={props.onMenu}
    />
  )

  return (
    <>
      {props.noMatch ? (
        <NoMatchLine what="No open sesh" noMatch={props.noMatch} />
      ) : seshes.length === 0 ? (
        <p className={styles.empty}>
          {listHidden
            ? 'No open seshes. Start one with New sesh, or show the list to reopen one.'
            : 'No open seshes. Start one with New sesh, or click an entry below to reopen it.'}
        </p>
      ) : (
        <div
          className={styles.entries}
          role="tablist"
          aria-orientation="vertical"
          aria-label="Open seshes"
          onKeyDown={onEntryKey}
          // The rows hold still under the pointer and while the keyboard is in them, so none moves away mid-use.
          onPointerEnter={() => useAppStore.getState().holdActiveOrder('pointer', true)}
          onPointerLeave={() => useAppStore.getState().holdActiveOrder('pointer', false)}
          onFocus={() => useAppStore.getState().holdActiveOrder('focus', true)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              useAppStore.getState().holdActiveOrder('focus', false)
          }}
          onDragOver={(event) => onDragOver(event, null)}
          onDragLeave={onDragLeave}
          onDrop={(event) => onDrop(event, null)}
        >
          {groups && splits.map(splitGroup)}
          {groups
            ? groups.map((group) => {
                const key = activeGroupKey(group.key)
                const expanded = !props.collapsed.has(key)
                return (
                  // No role of its own, so the tab list holds the tabs and their folders' buttons only.
                  <section
                    key={group.key}
                    role="none"
                    className={styles.group}
                    data-folder={group.folder}
                    data-section="active"
                  >
                    <FolderHeader
                      group={{ ...group, key }}
                      count={group.seshes.length}
                      section="active"
                      expanded={expanded}
                      onToggle={props.onToggleGroup}
                      onNewSesh={props.onNewSesh}
                      onMenu={(anchor) => props.onMenu({ kind: 'group', group, section: 'active' }, anchor)}
                    />
                    {expanded && group.seshes.map(entry)}
                  </section>
                )
              })
            : flat()}
          {canLeave && (
            <p className={styles.dropOut} data-drop-out={over === OUTSIDE}>
              Drop here to take it out of the split
            </p>
          )}
        </div>
      )}
    </>
  )
}

/** The place outside every split's group, as a drag is over it. */
const OUTSIDE = 'outside'

/** A name for a place in the Active section, to remember which one the drag is over. */
function placeKey(place: ActivePlace): string {
  if (place === null) return OUTSIDE
  return 'split' in place ? place.split : `sesh:${place.sesh}`
}

function carriesSesh(event: DragEvent): boolean {
  const { types } = event.dataTransfer
  return types.includes(SESH_DRAG_TYPE) || types.includes(PANE_DRAG_TYPE)
}

/** The Active panel's buttons: group the open seshes by folder, and hide or show the rest of the list. */
export function ActiveActions({ grouped, listHidden }: { grouped: boolean; listHidden: boolean }) {
  return (
    <>
      <GroupingSwitch
        grouped={grouped}
        tooltips={{
          on: 'Group by folder is on. Click to show the open seshes as one list, most recent first. Also in Settings',
          off: 'Group by folder is off. Click to group the open seshes by folder, like the folder groups. Also in Settings',
        }}
        onToggle={toggleActiveGrouping}
      />
      <Button
        className={styles.listToggle}
        icon={listHidden ? ChevronsUpDown : ChevronsDownUp}
        label={listHidden ? 'Show list' : undefined}
        tooltip={
          listHidden
            ? `Show the pinned folders, the search and the folder groups again (${shortcutKey('toggle-list')})`
            : `Hide the pinned folders, the search and the folder groups, keeping the open seshes (${shortcutKey('toggle-list')})`
        }
        onClick={toggleList}
      />
    </>
  )
}

/** Up and down arrows on an entry show the one above or below it, in the order shown. */
function onEntryKey(event: KeyboardEvent<HTMLElement>): void {
  const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  const current = (event.target as HTMLElement).closest<HTMLElement>('[role=tab]')
  if (step === 0 || !current) return
  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=tab]')]
  const next = tabs[wrapIndex(tabs.indexOf(current), step, tabs.length)]?.dataset.seshId
  if (!next) return
  event.preventDefault()
  const list = event.currentTarget
  showSesh(next, { focus: false })
  // A frame later, as the shown sesh's terminal takes focus as it shows; the next arrow press steps on from here.
  requestAnimationFrame(() => list.querySelector<HTMLElement>(`[data-sesh-id="${next}"]`)?.focus())
}

interface ActiveEntryProps {
  open: OpenSesh
  shown: boolean
  /** The one entry Tab reaches. */
  tabStop: boolean
  floating: boolean
  /** Set for a sesh in a split. */
  split: SplitMark | undefined
  /** Set for a sesh in no split: another sesh can be dropped on it, and `over` says one is over it now. */
  dropTarget:
    | {
        over: boolean
        onDragOver: (event: DragEvent<HTMLElement>) => void
        onDragLeave: (event: DragEvent<HTMLElement>) => void
        onDrop: (event: DragEvent<HTMLElement>) => void
      }
    | undefined
  onMenu: OnMenu
}

/** What an Active entry shows of its sesh's split. */
interface SplitMark {
  /** The names of the split's other seshes. */
  others: string[]
  /** Whether this sesh's pane fills the split now. */
  maximised: boolean
  /** Whether another pane fills the split, so this one is hidden. */
  hidden: boolean
  /** Whether the split floats in a window of its own. */
  floating: boolean
}

/** Said of a sesh whose split floats. */
const SPLIT_FLOATS_TEXT = 'Its split floats in a window of its own: click to bring that window forward'

function splitText({ others, maximised, hidden, floating }: SplitMark): string {
  const withOthers = `In a split with ${others.join(', ')}${floating ? `. ${SPLIT_FLOATS_TEXT}` : ''}`
  if (maximised) return `${withOthers}. Maximised: the other panes are hidden`
  return hidden ? `${withOthers}. Hidden while another pane is maximised: click to maximise this one` : withOthers
}

/** One open sesh: switch to it, float or dock its terminal, close it, and its menu. */
function ActiveEntry({
  open: { sesh, status, activity, background },
  shown,
  tabStop,
  floating,
  split,
  dropTarget,
  onMenu,
}: ActiveEntryProps) {
  const agent = shownActivity(status, activity, background)
  const bytes = useAppStore((state) => state.memory[sesh.id])
  return (
    <div
      className={`${styles.entry} ${shown ? styles.shown : ''}`}
      style={{ '--sesh-colour': seshColour(sesh.colour).background } as CSSProperties}
      data-colour={sesh.colour}
      draggable
      onDragStart={(event) => startSeshDrag(event.dataTransfer, { seshId: sesh.id, from: 'active' })}
      onDragEnd={endSeshDrag}
      data-drop={dropTarget?.over ? 'split' : undefined}
      onDragOver={dropTarget?.onDragOver}
      onDragLeave={dropTarget?.onDragLeave}
      onDrop={dropTarget?.onDrop}
      onAuxClick={(event) => event.button === 1 && void requestClose(sesh.id)}
    >
      <button
        type="button"
        role="tab"
        aria-selected={shown}
        tabIndex={tabStop ? 0 : -1}
        data-sesh-id={sesh.id}
        data-state={status.state}
        data-floating={floating}
        className={styles.entryButton}
        data-activity={agent}
        title={[
          sesh.folder,
          sesh.title,
          statusText(status),
          agent && activityText(agent, background),
          memoryLine(bytes),
          floating && FLOATING_TEXT,
          split && splitText(split),
          MENU_TEXT,
        ]
          .filter(Boolean)
          .join('\n')}
        onClick={() => showSesh(sesh.id, { focus: true })}
        onContextMenu={(event) => {
          event.preventDefault()
          onMenu({ kind: 'sesh', sesh, section: 'active' }, menuAnchor(event))
        }}
        onKeyDown={(event) => {
          if (!isMenuKey(event)) return
          event.preventDefault()
          onMenu({ kind: 'sesh', sesh, section: 'active' }, menuAnchor(event))
        }}
      >
        {agent ? (
          <ActivityIcon activity={agent} background={background} seshId={sesh.id} />
        ) : (
          <StatusIcon status={status} />
        )}
        <SeshNames sesh={sesh} classes={styles} />
        <LargeMemory bytes={bytes} />
        {split &&
          (split.maximised ? (
            <Maximize2
              size={12}
              className={styles.maximisedMark}
              data-split-mark="maximised"
              aria-label={splitText(split)}
            />
          ) : (
            <Columns2 size={12} className={styles.splitMark} data-split-mark="split" aria-label={splitText(split)} />
          ))}
        {split?.floating && !floating && (
          <PictureInPicture2
            size={14}
            className={styles.floatingMark}
            data-split-floats
            aria-label={SPLIT_FLOATS_TEXT}
          />
        )}
        {floating && <PictureInPicture2 size={14} className={styles.floatingMark} aria-label={FLOATING_TEXT} />}
        {dropTarget?.over && <span className={styles.entryDrop}>Split with this sesh</span>}
      </button>
      <Button
        className={styles.entryAction}
        icon={floating ? SquareArrowDownLeft : SquareArrowOutUpRight}
        tooltip={
          floating
            ? `Dock this sesh's terminal back into this window (${shortcutKey('float-sesh')})`
            : hasConversationScreen(status)
              ? `Float this sesh's terminal in its own window (${shortcutKey('float-sesh')})`
              : 'Nothing runs in this conversation, so there is nothing to float'
        }
        disabled={!floating && !hasConversationScreen(status)}
        onClick={() => toggleFloating(sesh.id)}
      />
      <Button
        className={styles.entryAction}
        icon={X}
        tooltip={`Close this sesh (${shortcutKey('close-sesh')}, or middle-click the entry)`}
        onClick={() => void requestClose(sesh.id)}
      />
    </div>
  )
}
