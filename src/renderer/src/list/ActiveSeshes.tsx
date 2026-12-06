import {
  ChevronsDownUp,
  ChevronsUpDown,
  PictureInPicture2,
  SquareArrowDownLeft,
  SquareArrowOutUpRight,
  X,
} from 'lucide-react'
import { useEffect, type CSSProperties, type KeyboardEvent } from 'react'
import { hasConversationScreen, shownActivity, type OpenSesh } from '../../../shared/sesh'
import { seshColour } from '../../../shared/sesh-colours'
import { requestClose, showSesh, toggleActiveGrouping, toggleFloating, toggleList } from '../actions'
import { activeGroupKey, type ActiveGroup } from './list-view'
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

const MENU_TEXT = 'Right-click for more: pin or unpin its conversation, or open its folder in the file manager'

interface ActiveSeshesProps {
  /** Newest activity first, held still while the pointer or the keyboard is on them. */
  seshes: OpenSesh[]
  shownSeshId: string | null
  /** Seshes whose terminal floats in a window of its own. Their entries say so. */
  floatingTabIds: string[]
  /** Whether the rest of the session list is hidden. */
  listHidden: boolean
  /** Set when the open seshes are grouped by folder. */
  groups: ActiveGroup[] | null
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
  const drawn = groups
    ? groups.flatMap((group) => (props.collapsed.has(activeGroupKey(group.key)) ? [] : group.seshes))
    : seshes
  // Tab reaches the shown sesh, or the first entry drawn when the shown one is in a collapsed group.
  const tabStop = drawn.some(({ sesh }) => sesh.id === shownSeshId) ? shownSeshId : drawn[0]?.sesh.id
  const entry = (open: OpenSesh) => (
    <ActiveEntry
      key={open.sesh.id}
      open={open}
      shown={open.sesh.id === shownSeshId}
      tabStop={open.sesh.id === tabStop}
      floating={floatingTabIds.includes(open.sesh.id)}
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
        >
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
            : seshes.map(entry)}
        </div>
      )}
    </>
  )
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
  onMenu: OnMenu
}

/** One open sesh: switch to it, float or dock its terminal, close it, and its menu. */
function ActiveEntry({
  open: { sesh, status, activity, background },
  shown,
  tabStop,
  floating,
  onMenu,
}: ActiveEntryProps) {
  const agent = shownActivity(status, activity, background)
  const bytes = useAppStore((state) => state.memory[sesh.id])
  return (
    <div
      className={`${styles.entry} ${shown ? styles.shown : ''}`}
      style={{ '--sesh-colour': seshColour(sesh.colour).background } as CSSProperties}
      data-colour={sesh.colour}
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
        {floating && <PictureInPicture2 size={14} className={styles.floatingMark} aria-label={FLOATING_TEXT} />}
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
