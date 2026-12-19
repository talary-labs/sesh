import {
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpToLine,
  RotateCcw,
  Ungroup,
} from 'lucide-react'
import {
  Fragment,
  useCallback,
  useRef,
  useState,
  type DragEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import {
  choosePanel,
  defaultPanels,
  joinPanel,
  movePlace,
  moveTab,
  placeOf,
  placeTab,
  samePanels,
  stackPanel,
  type PanelId,
  type PanelPlace,
  type StackSide,
  type TabSide,
} from '../../../shared/list-panels'
import { updateListLayout } from '../actions'
import { ListMenu, isMenuKey, menuAnchor, type MenuAnchor, type MenuItem } from './ListMenu'
import styles from './ListPanels.module.css'
import { PanelResizeBar } from './PanelResizeBar'

/** The drag data type of a panel's title or tab, so drops of anything else are ignored. */
const PANEL_DRAG_TYPE = 'application/x-sesh-panel'

/** The most a drop zone at a place's top or bottom edge takes, in pixels; it is at most a quarter of the place. */
const EDGE_ZONE = 40

/** The least a place's top or bottom edge zone takes, so it can be hit in a short place too. */
const EDGE_ZONE_MIN = 8

/** The top of a tab that still counts as the top edge of its place, so a group of tabs can be stacked above. */
const TAB_TOP_EDGE = 6

/** What one panel shows, handed in by the list. */
export interface PanelContent {
  title: string
  /** Shown beside the title, such as how many seshes are open. */
  count?: { value: number; label: string }
  /** Says what the panel holds; the title's tooltip adds how to arrange it. */
  about: string
  /** The id of the panel's title or tab, for regions labelled by it. */
  headingId: string
  /** Attributes of the element around the panel, such as its region's name. */
  region: HTMLAttributes<HTMLElement> & Record<`data-${string}`, string>
  /** Buttons in the title bar while the panel is in view. */
  actions?: ReactNode
  body: ReactNode
}

/** Where a dragged panel would land: in a tab of the place, or stacked above or below it. */
type DropZone = 'tab' | StackSide

/** A drop on a place; with `beside`, on one of its tabs, to land just before or after it. */
interface Drop {
  place: number
  zone: DropZone
  beside?: { tab: PanelId; side: TabSide }
}

interface ListPanelsProps {
  places: readonly PanelPlace[]
  content: Record<PanelId, PanelContent>
  /** Draws only the Active panel, filling the list, as when the rest of the list is hidden. */
  activeOnly: boolean
  /** Buttons for the whole list, at the right of the top place's title bar. */
  listActions?: ReactNode
}

/** The only place drawn while the rest of the list is hidden. */
const ACTIVE_ONLY: readonly PanelPlace[] = [{ panels: ['active'], shown: 'active', size: 1 }]

/**
 * The session list's panels as a stack of places, each a panel or a group of tabs, with bars between them to share the
 * height. A panel's title or tab is dragged to make a tab, order the tabs or move it, and right-clicked for a menu
 * that does the same.
 */
export function ListPanels({ places: saved, content, activeOnly, listActions }: ListPanelsProps) {
  const stack = useRef<HTMLDivElement>(null)
  /** The heights while a bar is dragged; kept only once the user lets go. */
  const [live, setLive] = useState<PanelPlace[] | null>(null)
  const dragged = useRef<PanelId | null>(null)
  const [drop, setDrop] = useState<Drop | null>(null)
  const [menu, setMenu] = useState<{ panel: PanelId; anchor: MenuAnchor } | null>(null)
  const closeMenu = useCallback(() => setMenu(null), [])

  const places = activeOnly ? ACTIVE_ONLY : (live ?? saved)
  const arrangeable = !activeOnly

  const apply = (next: PanelPlace[]): void => {
    if (!samePanels(next, saved)) updateListLayout({ panels: next })
  }

  /** The arrangement after dropping the dragged panel in `zone` of `place`. */
  const dropped = (id: PanelId, place: PanelPlace, zone: DropZone): PanelPlace[] =>
    zone === 'tab' ? joinPanel(saved, id, place.shown) : stackPanel(saved, id, place.shown, zone)

  const onDragOver = (event: DragEvent<HTMLElement>, index: number): void => {
    const id = dragged.current
    const place = places[index]
    if (!id || !place || !event.dataTransfer.types.includes(PANEL_DRAG_TYPE)) return
    const zone = zoneAt(event.clientY, event.currentTarget.getBoundingClientRect())
    // A drop that changes nothing, such as a lone panel onto itself, is refused and shows no mark.
    if (samePanels(dropped(id, place, zone), saved)) {
      if (drop) setDrop(null)
      return
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (drop?.place !== index || drop.zone !== zone || drop.beside) setDrop({ place: index, zone })
  }

  /** Over a tab of a group: its left half takes the dragged panel before it, its right half after it. */
  const onTabDragOver = (event: DragEvent<HTMLElement>, index: number, tab: PanelId): void => {
    const id = dragged.current
    if (!id || !event.dataTransfer.types.includes(PANEL_DRAG_TYPE)) return
    const box = event.currentTarget.getBoundingClientRect()
    // The very top of a tab is left to the place, as its top edge; below it the tab takes the drop itself.
    if (event.clientY < box.top + TAB_TOP_EDGE) return
    event.stopPropagation()
    const side: TabSide = event.clientX < box.left + box.width / 2 ? 'before' : 'after'
    if (samePanels(placeTab(saved, id, tab, side), saved)) {
      if (drop) setDrop(null)
      return
    }
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (drop?.place !== index || drop.beside?.tab !== tab || drop.beside.side !== side) {
      setDrop({ place: index, zone: 'tab', beside: { tab, side } })
    }
  }

  const onDrop = (event: DragEvent<HTMLElement>): void => {
    const id = dragged.current
    const place = drop ? places[drop.place] : undefined
    event.preventDefault()
    if (id && place && drop) {
      apply(drop.beside ? placeTab(saved, id, drop.beside.tab, drop.beside.side) : dropped(id, place, drop.zone))
    }
    endDrag()
  }

  const onDragLeave = (event: DragEvent<HTMLElement>, index: number): void => {
    if (drop?.place === index && !event.currentTarget.contains(event.relatedTarget as Node | null)) setDrop(null)
  }

  const endDrag = (): void => {
    dragged.current = null
    setDrop(null)
  }

  /** The props that make a title or tab draggable and give it the panel menu. */
  const handle = (id: PanelId) => ({
    'data-panel-title': id,
    draggable: arrangeable,
    title: arrangeable
      ? `${content[id].about}. Drag to make a tab or move this panel, or onto a tab to put it before or after that tab; right-click for more`
      : content[id].about,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      dragged.current = id
      event.dataTransfer.setData(PANEL_DRAG_TYPE, id)
      event.dataTransfer.effectAllowed = 'move'
    },
    onDragEnd: endDrag,
    onContextMenu: (event: MouseEvent<HTMLElement>) => {
      if (!arrangeable) return
      event.preventDefault()
      setMenu({ panel: id, anchor: menuAnchor(event) })
    },
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      if (!arrangeable || !isMenuKey(event)) return
      event.preventDefault()
      setMenu({ panel: id, anchor: menuAnchor(event) })
    },
  })

  const label = (id: PanelId): ReactNode => (
    <>
      <span className={styles.titleText}>{content[id].title}</span>
      {content[id].count && (
        <span className={styles.count} aria-label={content[id].count.label}>
          {content[id].count.value}
        </span>
      )}
    </>
  )

  /** Left and right arrows on a tab choose the tab beside it. */
  const onTabKey = (event: KeyboardEvent<HTMLElement>, place: PanelPlace): void => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    event.preventDefault()
    const at = place.panels.indexOf(place.shown)
    const next = place.panels[(at + step + place.panels.length) % place.panels.length] as PanelId
    apply(choosePanel(saved, next))
    requestAnimationFrame(() => focusTitle(next))
  }

  return (
    <div ref={stack} className={styles.stack}>
      {places.map((place, index) => {
        const shown = content[place.shown]
        const tabs = place.panels.length > 1
        const here = drop?.place === index ? drop : null
        const mark = here && !here.beside ? here.zone : null
        const above = places[index - 1]
        return (
          <Fragment key={place.panels.join('|')}>
            {above && (
              <PanelResizeBar
                places={places}
                upper={index - 1}
                names={[placeName(above, content), placeName(place, content)]}
                stack={stack}
                onResize={(next, done) => {
                  setLive(done ? null : next)
                  if (done) apply(next)
                }}
              />
            )}
            <section
              {...shown.region}
              className={styles.place}
              style={{ flex: `${place.size} 1 0px` }}
              data-panel-place={place.panels.join(' ')}
              data-shown-panel={place.shown}
              onDragOver={(event) => onDragOver(event, index)}
              onDragLeave={(event) => onDragLeave(event, index)}
              onDrop={onDrop}
            >
              <div className={styles.titleBar}>
                {tabs ? (
                  <div
                    role="tablist"
                    aria-label={`Panels: ${place.panels.map((id) => content[id].title).join(', ')}`}
                    className={styles.tabs}
                  >
                    {place.panels.map((id) => {
                      const { onKeyDown, ...drag } = handle(id)
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          id={content[id].headingId}
                          aria-selected={id === place.shown}
                          tabIndex={id === place.shown ? 0 : -1}
                          className={styles.tab}
                          data-insert={here?.beside?.tab === id ? here.beside.side : undefined}
                          onDragOver={(event) => onTabDragOver(event, index, id)}
                          onClick={() => apply(choosePanel(saved, id))}
                          onKeyDown={(event) => {
                            onKeyDown(event)
                            onTabKey(event, place)
                          }}
                          {...drag}
                        >
                          {label(id)}
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <h2 id={shown.headingId} className={styles.title} tabIndex={0} {...handle(place.shown)}>
                    {label(place.shown)}
                  </h2>
                )}
                {(shown.actions || (index === 0 && listActions)) && (
                  <div className={styles.actions}>
                    {shown.actions}
                    {index === 0 && listActions}
                  </div>
                )}
              </div>
              <div className={styles.body} data-panel={place.shown}>
                {shown.body}
              </div>
              {mark && (
                <div className={styles.dropMark} data-zone={mark} aria-hidden>
                  <span className={styles.dropLabel}>{DROP_LABELS[mark]}</span>
                </div>
              )}
            </section>
          </Fragment>
        )
      })}
      {menu && (
        <ListMenu
          anchor={menu.anchor}
          label={`${content[menu.panel].title} panel`}
          items={panelMenuItems(saved, menu.panel, (next) => {
            apply(next)
            // A moved panel's title can be drawn anew, so it is found again a frame later.
            requestAnimationFrame(() => focusTitle(menu.panel))
          })}
          onClose={closeMenu}
        />
      )}
    </div>
  )
}

const DROP_LABELS: Record<DropZone, string> = { tab: 'Make a tab here', above: 'Stack above', below: 'Stack below' }

/** The top or bottom edge of a place stacks the dragged panel there; the rest makes it a tab. */
function zoneAt(y: number, box: DOMRect): DropZone {
  const edge = Math.max(EDGE_ZONE_MIN, Math.min(EDGE_ZONE, box.height / 4))
  if (y < box.top + edge) return 'above'
  if (y > box.bottom - edge) return 'below'
  return 'tab'
}

function placeName(place: PanelPlace, content: Record<PanelId, PanelContent>): string {
  return place.panels.map((id) => content[id].title).join(' and ')
}

function focusTitle(id: PanelId): void {
  document.querySelector<HTMLElement>(`[data-panel-title="${id}"]`)?.focus()
}

/** The panel menu's items: those that would change something, and for a tab its two moves, off at the ends. */
function panelMenuItems(places: readonly PanelPlace[], id: PanelId, apply: (next: PanelPlace[]) => void): MenuItem[] {
  const index = placeOf(places, id)
  const place = places[index]
  const above = places[index - 1]
  const below = places[index + 1]
  const inTabs = (place?.panels.length ?? 0) > 1
  const what = inTabs ? 'this group of tabs' : 'this panel'
  const items: MenuItem[] = []
  if (above) {
    items.push({
      label: 'Make a tab with the panel above',
      icon: ArrowUpToLine,
      tooltip: 'Put this panel in the place above as a tab. Click a tab to choose it',
      onSelect: () => apply(joinPanel(places, id, above.shown)),
    })
  }
  if (below) {
    items.push({
      label: 'Make a tab with the panel below',
      icon: ArrowDownToLine,
      tooltip: 'Put this panel in the place below as a tab. Click a tab to choose it',
      onSelect: () => apply(joinPanel(places, id, below.shown)),
    })
  }
  if (inTabs) {
    items.push({
      label: 'Move out of the tabs',
      icon: Ungroup,
      tooltip: 'Take this panel out of its tabs and stack it below them, with a height of its own',
      onSelect: () => apply(stackPanel(places, id, id, 'below')),
    })
  }
  if (place && inTabs) {
    const at = place.panels.indexOf(id)
    const first = at === 0
    const last = at === place.panels.length - 1
    items.push(
      {
        label: 'Move left',
        icon: ArrowLeft,
        tooltip: first ? 'This tab is the first of its tabs already' : 'Put this tab before the tab at its left',
        disabled: first,
        onSelect: () => apply(moveTab(places, id, -1)),
      },
      {
        label: 'Move right',
        icon: ArrowRight,
        tooltip: last ? 'This tab is the last of its tabs already' : 'Put this tab after the tab at its right',
        disabled: last,
        onSelect: () => apply(moveTab(places, id, 1)),
      },
    )
  }
  if (above) {
    items.push({
      label: 'Move up',
      icon: ArrowUp,
      tooltip: `Move ${what} one place up the list`,
      onSelect: () => apply(movePlace(places, id, -1)),
    })
  }
  if (below) {
    items.push({
      label: 'Move down',
      icon: ArrowDown,
      tooltip: `Move ${what} one place down the list`,
      onSelect: () => apply(movePlace(places, id, 1)),
    })
  }
  items.push({
    label: 'Reset panel layout',
    icon: RotateCcw,
    tooltip: 'Stack Active, Pinned and Conversations again in that order, with their first heights',
    onSelect: () => apply(defaultPanels()),
  })
  return items
}
