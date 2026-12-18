import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { seshNames } from '../../../shared/sesh-names'
import { useCallback, useMemo, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { folderName } from '../../../shared/folders'
import type { PanelId } from '../../../shared/list-panels'
import type { ListEntry } from '../../../shared/sesh-list'
import {
  newSesh,
  newSeshIn,
  openEntry,
  showSesh,
  toggleConversationGrouping,
  toggleGroup,
  toggleListCollapsed,
  updateListLayout,
} from '../actions'
import { fileManagerName } from '../file-manager'
import { hiddenGroupKey } from './hide-actions'
import { useNow } from '../hooks/useNow'
import { shortcutKey } from '../shortcuts'
import { Button } from '../components/Button'
import {
  activeGroups,
  activeSplits,
  outsideSplits,
  entryCount,
  byRecent,
  entryLabel,
  filterGroupEntries,
  filterGroups,
  filterOpenSeshes,
  flatEntries,
  groupByFolder,
  pinGroups,
  pinnedGroupKey,
  splitHidden,
  type FolderGroup as Group,
  type ListFilter,
} from './list-view'
import { pinFolder, unpinFolder } from './pin-actions'
import { useAppStore } from '../store'
import { ActiveActions, ActiveSeshes } from './ActiveSeshes'
import { FlatEntries, FolderGroup } from './FolderGroup'
import { FoldersSplit } from './FoldersSplit'
import { GroupingSwitch } from './GroupingSwitch'
import { HiddenEmpty, ListEmpty, type EmptyReason } from './ListEmpty'
import { ListMenu, type EntrySection, type MenuAnchor, type MenuTarget } from './ListMenu'
import { ListToolbar } from './ListToolbar'
import { ListPanels, type PanelContent } from './ListPanels'
import { keptWhileListHidden, menuItems } from './menu-items'
import { PinnedActions, PinnedFolders } from './PinnedFolders'
import { ResizeHandle } from './ResizeHandle'
import styles from './Sidebar.module.css'

/** Relative times ("5 min ago") are brought up to date this often. */
const CLOCK_MS = 30_000

// Handlers that never change, so groups and rows that show the same are not drawn again.
const onOpen = (entry: ListEntry): void => {
  // An open sesh is switched to; anything else is reopened or adopted.
  if (entry.kind === 'sesh' && useAppStore.getState().seshes.some(({ sesh }) => sesh.id === entry.seshId)) {
    showSesh(entry.seshId, { focus: true })
  } else void openEntry(entry)
}
const onNewSeshIn = (folder: string): void => void newSeshIn(folder)
const onTogglePin = (folder: string, pinned: boolean): void => void (pinned ? unpinFolder(folder) : pinFolder(folder))
const onToggleHidden = (key: string): void => toggleGroup(hiddenGroupKey(key))
const onTogglePinned = (key: string): void => toggleGroup(pinnedGroupKey(key))

/**
 * The session list on the left, in panels the user arranges: the open seshes, the pins, and every conversation by
 * folder, with one search over them all. Hiding the list keeps the open seshes.
 */
export function Sidebar() {
  const {
    seshes,
    splits,
    floatingSplits,
    heldActiveOrder,
    floatingTabIds,
    listEntries,
    listLayout,
    listFilter,
    shownSeshId,
    pins,
    grouped,
    conversationsGrouped,
    setListFilter,
  } = useAppStore(
    useShallow((state) => ({
      seshes: state.seshes,
      splits: state.splits,
      floatingSplits: state.floatingSplits,
      heldActiveOrder: state.heldActiveOrder,
      floatingTabIds: state.floatingTabIds,
      listEntries: state.listEntries,
      pins: state.pins,
      listLayout: state.listLayout,
      listFilter: state.listFilter,
      shownSeshId: state.shownSeshId,
      grouped: state.settings?.groupActiveByFolder ?? false,
      conversationsGrouped: state.settings?.groupConversationsByFolder ?? true,
      setListFilter: state.setListFilter,
    })),
  )
  // While the rest of the list is hidden its search box is too, so nothing is narrowed.
  const filter = listLayout?.hidden ? NO_FILTER : listFilter
  const now = useNow(CLOCK_MS)
  const open = useMemo(() => new Map(seshes.map((openSesh) => [openSesh.sesh.id, openSesh])), [seshes])
  const hiddenFolders = listLayout?.hiddenFolders
  const hiddenEntries = listLayout?.hiddenEntries
  const { groups, hiddenGroups } = useMemo(() => {
    const split = splitHidden(listEntries, { folders: new Set(hiddenFolders), entries: new Set(hiddenEntries) })
    return { groups: groupByFolder(split.shown), hiddenGroups: groupByFolder(split.hidden) }
  }, [listEntries, hiddenFolders, hiddenEntries])
  const allPinGroups = useMemo(
    () => pinGroups(pins, listEntries, new Set(hiddenEntries)),
    [pins, listEntries, hiddenEntries],
  )
  const visible = useMemo(() => filterGroups(groups, filter), [groups, filter])
  const visibleHidden = useMemo(() => filterGroups(hiddenGroups, filter), [hiddenGroups, filter])
  const visiblePins = useMemo(
    () => allPinGroups.map((group) => filterGroupEntries(group, filter)),
    [allPinGroups, filter],
  )
  const visibleSeshes = useMemo(() => filterOpenSeshes(seshes, listEntries, filter), [seshes, listEntries, filter])
  const recent = useMemo(
    () => byRecent(visibleSeshes, listEntries, heldActiveOrder, grouped, splits),
    [visibleSeshes, listEntries, heldActiveOrder, grouped, splits],
  )
  const splitGroups = useMemo(() => activeSplits(recent, splits), [recent, splits])
  const active = useMemo(
    () => (grouped ? activeGroups(outsideSplits(recent, splits), listEntries) : null),
    [grouped, recent, splits, listEntries],
  )
  const [menu, setMenu] = useState<{ target: MenuTarget; anchor: MenuAnchor } | null>(null)
  const onMenu = useCallback((target: MenuTarget, anchor: MenuAnchor) => setMenu({ target, anchor }), [])
  const closeMenu = useCallback(() => setMenu(null), [])
  const listHidden = listLayout?.hidden ?? false
  const [wasHidden, setWasHidden] = useState(listHidden)
  // Hiding the list takes away every row but Active's, so a menu opened on one of them closes.
  if (listHidden !== wasHidden) {
    setWasHidden(listHidden)
    if (listHidden && menu && !keptWhileListHidden(menu.target)) setMenu(null)
  }
  /** The width while the user drags the edge; kept only once they let go. */
  const [dragWidth, setDragWidth] = useState<number | null>(null)
  if (!listLayout) return null

  if (listLayout.collapsed) {
    return (
      <aside className={styles.collapsedList} aria-label="Session list" data-session-list="">
        <Button
          className={styles.expandButton}
          icon={PanelLeftOpen}
          label={`Session list (${seshes.length} open)`}
          tooltip={`Expand the session list (${shortcutKey('toggle-list-collapsed')})`}
          aria-expanded={false}
          data-list-collapse=""
          onClick={toggleListCollapsed}
        />
      </aside>
    )
  }

  const hidden = listLayout.hidden
  const query = filter.query.trim()
  const searching = query !== ''
  const clearSearch = (): void => setListFilter({ query: '' })
  const noMatch = { query, onClear: clearSearch }
  const pinMatches = entryCount(visiblePins)
  const collapsed = new Set(listLayout.collapsedFolders)
  // A search shows its matches even inside collapsed groups.
  const expanded = (key: string): boolean => searching || !collapsed.has(key)
  const hiddenCount = entryCount(visibleHidden)
  const emptyReason = emptyReasonOf(listEntries.length, searching, visibleHidden.length > 0)

  const drawGroups = (shown: Group[], section: EntrySection) =>
    shown.map((group) => (
      <FolderGroup
        key={group.key}
        group={group}
        section={section}
        expanded={expanded(section === 'hidden' ? hiddenGroupKey(group.key) : group.key)}
        shownSeshId={shownSeshId}
        open={open}
        now={now}
        onToggle={section === 'hidden' ? onToggleHidden : toggleGroup}
        onOpen={onOpen}
        onNewSesh={onNewSeshIn}
        onMenu={onMenu}
        searching={searching}
      />
    ))

  /** A part of the Conversations panel: folder groups, or one newest-first list when grouping is off. */
  const drawList = (shown: Group[], section: EntrySection) =>
    conversationsGrouped ? (
      drawGroups(shown, section)
    ) : (
      <FlatEntries
        entries={flatEntries(shown)}
        section={section}
        shownSeshId={shownSeshId}
        open={open}
        now={now}
        onOpen={onOpen}
        onMenu={onMenu}
      />
    )

  const showHidden = (): void => updateListLayout({ hiddenExpanded: true })
  const foldersBody = (
    <FoldersSplit
      folders={
        <section aria-labelledby="folders-heading" className={styles.groups}>
          {visible.length === 0 ? (
            <ListEmpty
              reason={emptyReason}
              filter={listFilter}
              hiddenExpanded={listLayout.hiddenExpanded}
              onNewSesh={() => void newSesh()}
              onClearSearch={clearSearch}
              onShowHidden={showHidden}
            />
          ) : (
            drawList(visible, 'folders')
          )}
        </section>
      }
      hidden={
        visibleHidden.length > 0 ? (
          drawList(visibleHidden, 'hidden')
        ) : (
          <HiddenEmpty query={searching && hiddenGroups.length > 0 ? query : null} />
        )
      }
      hiddenCount={hiddenCount}
      searching={searching}
      expanded={listLayout.hiddenExpanded}
      size={listLayout.hiddenSize}
      onToggle={() => updateListLayout({ hiddenExpanded: !listLayout.hiddenExpanded })}
      onResize={(hiddenSize) => updateListLayout({ hiddenSize })}
    />
  )

  const content: Record<PanelId, PanelContent> = {
    active: {
      title: 'Active',
      count: searching ? matchCount(visibleSeshes.length) : { value: seshes.length, label: `${seshes.length} open` },
      about: 'Active: the open seshes',
      headingId: 'active-seshes-heading',
      region: { 'aria-labelledby': 'active-seshes-heading' },
      actions: <ActiveActions grouped={active !== null} listHidden={hidden} />,
      body: (
        <ActiveSeshes
          seshes={recent}
          shownSeshId={shownSeshId}
          floatingTabIds={floatingTabIds}
          listHidden={hidden}
          groups={active}
          splits={splitGroups}
          collapsed={searching ? NOTHING_COLLAPSED : collapsed}
          onToggleGroup={toggleGroup}
          onNewSesh={onNewSeshIn}
          onMenu={onMenu}
          noMatch={searching && visibleSeshes.length === 0 && seshes.length > 0 ? noMatch : null}
        />
      ),
    },
    pinned: {
      title: 'Pinned',
      ...(searching ? { count: matchCount(pinMatches) } : {}),
      about:
        'Pinned: the folders you pinned, with their seshes and conversations, and conversations pinned on their own, under their folder',
      headingId: 'pinned-heading',
      region: { 'aria-label': 'Pinned folders', 'data-list-section': '' },
      actions: <PinnedActions />,
      body: (
        <PinnedFolders
          pins={pins}
          groups={visiblePins}
          expanded={(key) => expanded(pinnedGroupKey(key))}
          searching={searching}
          shownSeshId={shownSeshId}
          open={open}
          now={now}
          onToggle={onTogglePinned}
          onOpen={onOpen}
          onTogglePin={onTogglePin}
          onMenu={onMenu}
          noMatch={searching && pins.length > 0 && pinMatches === 0 ? noMatch : null}
        />
      ),
    },
    folders: {
      title: 'Conversations',
      ...(searching ? { count: matchCount(entryCount(visible) + hiddenCount) } : {}),
      about: 'Conversations: every sesh and conversation, by folder or as one list, and what you hid',
      actions: (
        <GroupingSwitch
          grouped={conversationsGrouped}
          tooltips={{
            on: 'Group by folder is on. Click to show every sesh and conversation as one list, newest first, each naming its folder. Also in Settings',
            off: 'Group by folder is off. Click to group the seshes and conversations by folder again. Also in Settings',
          }}
          onToggle={toggleConversationGrouping}
        />
      ),
      headingId: 'folders-heading',
      region: {},
      body: foldersBody,
    },
  }

  return (
    <aside
      className={styles.sidebar}
      style={{ width: dragWidth ?? listLayout.width }}
      aria-label="Session list"
      data-session-list=""
    >
      {!hidden && <ListToolbar filter={listFilter} onFilterChange={setListFilter} />}
      <ListPanels
        places={listLayout.panels}
        content={content}
        activeOnly={hidden}
        listActions={
          <Button
            icon={PanelLeftClose}
            tooltip={`Collapse list: fold the whole session list to a strip at the left (${shortcutKey('toggle-list-collapsed')})`}
            aria-expanded={true}
            data-list-collapse=""
            onClick={toggleListCollapsed}
          />
        }
      />
      {menu && (
        <ListMenu
          anchor={menu.anchor}
          label={menuLabel(menu.target)}
          items={menuItems(menu.target, listLayout, pins, fileManagerName(window.sesh.platform), {
            splits,
            floatingSplitIds: floatingSplits.map(({ splitId }) => splitId),
            shownSeshId,
            name: (seshId) => {
              const sesh = open.get(seshId)?.sesh
              return sesh ? seshNames(sesh).name : 'a closed sesh'
            },
          })}
          onClose={closeMenu}
        />
      )}
      <ResizeHandle
        width={dragWidth ?? listLayout.width}
        onResize={(width, done) => {
          setDragWidth(done ? null : width)
          if (done) updateListLayout({ width })
        }}
      />
    </aside>
  )
}

/** What a menu is named for screen readers: the folder, row or sesh it was opened on. */
function menuLabel(target: MenuTarget): string {
  if (target.kind === 'group') return target.group.name
  if (target.kind === 'entry') return entryLabel(target.entry)
  return target.sesh.title ?? folderName(target.sesh.folder)
}

/** No group collapsed, so a search shows its matches inside groups the user collapsed. */
const NOTHING_COLLAPSED: ReadonlySet<string> = new Set()

/** A filter that narrows nothing. */
const NO_FILTER: ListFilter = { query: '' }

/** A panel's count while searching: how many of its entries match. */
function matchCount(value: number): { value: number; label: string } {
  return { value, label: `${value} ${value === 1 ? 'entry matches' : 'entries match'} the search` }
}

/** Why the folder groups show nothing; `somethingHidden` is whether the Hidden section shows anything. */
function emptyReasonOf(entryCount: number, searching: boolean, somethingHidden: boolean): EmptyReason {
  if (entryCount === 0) return 'nothing-yet'
  if (searching) return somethingHidden ? 'hidden-match' : 'no-match'
  return 'all-hidden'
}
