import { AppWindow, Ellipsis, PictureInPicture2 } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { BROWSERS } from '../../../shared/browsers'
import type { Bookmark } from '../../../shared/bookmarks/types'
import {
  hasConversationScreen,
  shownActivity,
  type BackgroundWork,
  type OpenSesh,
  type ShownActivity,
} from '../../../shared/sesh'
import type { WebWindow } from '../../../shared/web'
import { activityText } from '../../../shared/activity-text'
import { seshNames } from '../../../shared/sesh-names'
import { shortcutKey } from '../shortcuts'
import { MORE_WIDTH, fitEntries, foldTabs, minWidthOf, tabsOf, type BarEntry } from './tab-bar-layout'
import { seshTabs, type TabItem } from './tab-list'
import { ActivityIcon } from '../sesh/ActivityIcon'
import { AddTabMenu } from './AddTabMenu'
import { FLOATING_TEXT } from '../sesh/SeshStatus'
import { TAB_ICONS, TabActions, isFloating, openTab, tabData } from './TabButtons'
import { TabListMenu } from './TabListMenu'
import styles from './SeshTabs.module.css'
import { wrapIndex } from '../key-input'

interface SeshTabsProps {
  openSesh: OpenSesh
  floatingTabIds: string[]
  /** This sesh's web windows, shown as tabs. */
  webWindows: WebWindow[]
  bookmarks: Bookmark[]
}

type Chip = Extract<BarEntry, { kind: 'chip' }>

/** An element's width, kept up to date as it resizes; undefined until measured. */
function useWidth(): [RefObject<HTMLDivElement | null>, number | undefined] {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState<number>()
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    setWidth(element.clientWidth)
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}

/**
 * A sesh's tab bar, always shown and never scrolled: its conversation, terminals, Markdown files and web pages, each
 * with its own float and close buttons, folded into chips by kind as they pile up, the ones that do not fit in a more
 * menu, then the menu to open another.
 */
export function SeshTabs({ openSesh, floatingTabIds, webWindows, bookmarks }: SeshTabsProps) {
  const { sesh, status, activity, background, shownTabId } = openSesh
  const agent = shownActivity(status, activity, background)
  const [tabsRef, width] = useWidth()
  const [menuHost, setMenuHost] = useState<HTMLDivElement | null>(null)
  const entries = foldTabs(seshTabs(openSesh, webWindows), shownTabId)
  const pinned = (index: number): boolean => {
    const entry = entries[index]
    if (entry?.kind === 'chip') return entry.tabs.some(({ id }) => id === shownTabId)
    return entry?.tab.kind === 'conversation' || entry?.tab.id === shownTabId
  }
  // A sesh not shown has no width; its tabs all stay listed, so they are found whether it is shown or not.
  const kept = width ? fitEntries(entries.map(minWidthOf), width, pinned) : entries.map((_, index) => index)
  const hiddenTabs = tabsOf(entries.filter((_, index) => !kept.includes(index)))
  const switchKeys = `${shortcutKey('previous-tab')} and ${shortcutKey('next-tab')} move between tabs`

  const tooltipOf = (tab: TabItem): string => {
    if (tab.kind === 'web') return tabTooltip(tab, sesh.folder)
    const floating = isFloating(tab, floatingTabIds)
    const tabActivity = tab.kind === 'conversation' ? agent : undefined
    return `${tabTooltip(tab, sesh.folder, tabActivity, background)}${floating ? `. ${FLOATING_TEXT}` : ''} (${switchKeys})`
  }

  /** Arrows, Home and End move the focus over every tab, chip and the more button; Enter or Space then acts on it. */
  const onKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const stops = [
      ...(event.currentTarget
        .closest('[role="tablist"]')
        ?.querySelectorAll<HTMLElement>('[role="tab"], [data-roving]') ?? []),
    ]
    const at = stops.indexOf(event.currentTarget)
    const target =
      event.key === 'ArrowRight'
        ? wrapIndex(at, 1, stops.length)
        : event.key === 'ArrowLeft'
          ? wrapIndex(at, -1, stops.length)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? stops.length - 1
              : undefined
    if (target === undefined) return
    event.preventDefault()
    stops[target]?.focus()
  }

  /** Gives the focus to the bar's shown tab when a menu went away with it and left it nowhere. */
  const onFocusLost = (): void => {
    if (document.activeElement && document.activeElement !== document.body) return
    tabsRef.current?.querySelector<HTMLElement>('[role="tab"][tabindex="0"]')?.focus()
  }

  const menuProps = {
    shownTabId,
    floatingTabIds,
    tooltipOf,
    popupHost: menuHost,
    barWidth: width,
    onFocusLost,
    onBarKey: onKey,
  }

  const renderTab = (entry: Extract<BarEntry, { kind: 'tab' }>) => {
    const { tab } = entry
    const Icon = TAB_ICONS[tab.kind]
    const shown = tab.id === shownTabId
    const floating = isFloating(tab, floatingTabIds)
    const tabActivity = tab.kind === 'conversation' ? agent : undefined
    return (
      <div
        key={tab.id}
        className={`${styles.tab} ${shown ? styles.shown : ''}`}
        style={{ minWidth: minWidthOf(entry) }}
        {...tabData(tab)}
      >
        <button
          type="button"
          role="tab"
          aria-selected={shown}
          tabIndex={shown ? 0 : -1}
          data-floating={floating}
          data-activity={tabActivity}
          className={styles.tabButton}
          title={tooltipOf(tab)}
          onClick={() => openTab(tab)}
          onKeyDown={onKey}
        >
          <Icon size={14} aria-hidden className={styles.icon} />
          <span className={styles.label} data-tab-label>
            {tab.label}
          </span>
          {tabActivity && <ActivityIcon activity={tabActivity} background={background} seshId={sesh.id} size={12} />}
          {floating && <PictureInPicture2 size={12} className={styles.mark} aria-label={FLOATING_TEXT} />}
          {tab.kind === 'web' && (
            <AppWindow
              size={12}
              className={styles.mark}
              aria-label={
                tab.browserTab
                  ? `In a ${BROWSERS[tab.window.browser].name} window`
                  : `In its own ${BROWSERS[tab.window.browser].name} window`
              }
            />
          )}
        </button>
        <TabActions
          tab={tab}
          floating={floating}
          noScreen={tab.kind === 'conversation' && !hasConversationScreen(status)}
          className={styles.small}
        />
      </div>
    )
  }

  return (
    <div className={styles.bar}>
      <div className={styles.tabs} role="tablist" aria-label="Tabs of this sesh" ref={tabsRef}>
        {kept.map((index) => {
          const entry = entries[index]
          if (entry?.kind !== 'chip') return entry && renderTab(entry)
          return (
            <TabListMenu
              key={entry.key}
              icon={TAB_ICONS[entry.tabKind]}
              label={entry.name}
              count={entry.tabs.length}
              tooltip={chipTooltip(entry, seshNames(sesh).name)}
              menuName={`${entry.name}, ${entry.tabs.length} tabs`}
              tabs={entry.tabs}
              width={{ min: minWidthOf(entry) }}
              data-tab-chip={entry.key}
              {...menuProps}
            />
          )
        })}
        {hiddenTabs.length > 0 && (
          <TabListMenu
            icon={Ellipsis}
            label={`${hiddenTabs.length} more`}
            tooltip={`${hiddenTabs.length} more ${hiddenTabs.length === 1 ? 'tab does' : 'tabs do'} not fit in the bar. Click to list them and find one by name`}
            menuName="Tabs that do not fit in the bar"
            tabs={hiddenTabs}
            search
            width={{ fixed: MORE_WIDTH }}
            data-tab-more
            {...menuProps}
          />
        )}
      </div>
      <div ref={setMenuHost} className={styles.menuHost} />
      <AddTabMenu seshId={sesh.id} folder={sesh.folder} bookmarks={bookmarks} />
    </div>
  )
}

function chipTooltip(chip: Chip, groupName: string): string {
  const count = chip.tabs.length
  const [first] = chip.tabs
  const what =
    chip.tabKind === 'terminal'
      ? `${count} terminals`
      : chip.tabKind === 'markdown'
        ? `${count} Markdown files`
        : first?.kind === 'web' && first.browserTab
          ? `${count} pages of this sesh in one ${BROWSERS[first.window.browser].name} window, in its tab group "${groupName}"`
          : `${count} pages on ${chip.name}, each in its own browser window`
  return `${what}. Click to list them, and show${chip.tabKind === 'web' ? '' : ', float'} or close one`
}

function tabTooltip(tab: TabItem, folder: string, activity?: ShownActivity, background?: BackgroundWork): string {
  switch (tab.kind) {
    case 'conversation':
      return ['Show the Claude Code conversation', activity && activityText(activity, background)]
        .filter(Boolean)
        .join('. ')
    case 'terminal':
      return `Show ${tab.label}, ${tab.shell} in ${folder}`
    case 'markdown':
      return `Show ${tab.path}, formatted and kept up to date as it changes`
    case 'web': {
      const browser = BROWSERS[tab.window.browser].name
      return tab.browserTab
        ? `${tab.label}\n${tab.browserTab.address}\nA tab of a ${browser} window of this sesh, so it keeps your sign-ins, and cannot dock. Click to select it in ${browser} and bring its window forward`
        : `${tab.label}\n${tab.window.address}\nIn its own ${browser} window, so it keeps your sign-ins, and cannot dock. Click to bring that window forward`
    }
  }
}
