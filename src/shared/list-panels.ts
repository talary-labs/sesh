/** The sections of the session list that are panels. */
export type PanelId = 'active' | 'pinned' | 'folders'

export const PANEL_IDS: readonly PanelId[] = ['active', 'pinned', 'folders']

/** One place in the stack of panels: a plain panel, or a group of tabs when it holds more than one. */
export interface PanelPlace {
  /** In tab order. */
  panels: PanelId[]
  /** The chosen tab. */
  shown: PanelId
  /** Share of the list's height. The shares of all places add up to 1. */
  size: number
}

/** A place as saved or sent, before it is checked against the known panels. */
export interface SavedPanelPlace {
  panels: readonly string[]
  shown?: string
  size?: number
}

/** Where a panel lands when stacked next to a place. */
export type StackSide = 'above' | 'below'

/** Where a panel lands among the tabs of a place, next to one of its tabs. */
export type TabSide = 'before' | 'after'

/** Shares out of the box, used again for a panel whose saved share is unusable. */
const DEFAULT_SIZES: Record<PanelId, number> = { active: 0.25, pinned: 0.25, folders: 0.5 }

/** The smallest share a place keeps after normalising, so a saved layout cannot hide a panel entirely. */
const MIN_SIZE = 0.02

export const DEFAULT_PANELS: readonly PanelPlace[] = PANEL_IDS.map((id) => ({
  panels: [id],
  shown: id,
  size: DEFAULT_SIZES[id],
}))

export function defaultPanels(): PanelPlace[] {
  return clonePanels(DEFAULT_PANELS)
}

export function clonePanels(places: readonly PanelPlace[]): PanelPlace[] {
  return places.map((place) => ({ ...place, panels: [...place.panels] }))
}

function isPanelId(value: string): value is PanelId {
  return (PANEL_IDS as readonly string[]).includes(value)
}

/**
 * Makes any saved or sent arrangement usable: every known panel exactly once, no empty places, a chosen tab in each
 * place and shares that add up to 1. A missing panel gets a place of its own, Active at the top and the others last.
 */
export function normalisePanels(saved: readonly SavedPanelPlace[]): PanelPlace[] {
  const seen = new Set<PanelId>()
  const places: PanelPlace[] = []
  for (const place of saved) {
    const panels = place.panels.filter(isPanelId).filter((id) => !seen.has(id) && seen.add(id))
    const first = panels[0]
    if (!first) continue
    const shown =
      place.shown !== undefined && (panels as string[]).includes(place.shown) ? (place.shown as PanelId) : first
    const usable = typeof place.size === 'number' && Number.isFinite(place.size) && place.size > 0
    places.push({ panels, shown, size: usable ? (place.size as number) : DEFAULT_SIZES[first] })
  }
  for (const id of PANEL_IDS) {
    if (seen.has(id)) continue
    const place = { panels: [id], shown: id, size: DEFAULT_SIZES[id] }
    if (id === 'active') places.unshift(place)
    else places.push(place)
  }
  return withShares(places)
}

/** Scales the sizes to shares that add up to 1, none below the minimum. */
function withShares(places: PanelPlace[]): PanelPlace[] {
  const total = places.reduce((sum, place) => sum + place.size, 0)
  const floored = places.map((place) => ({ ...place, size: Math.max(MIN_SIZE, place.size / total) }))
  const flooredTotal = floored.reduce((sum, place) => sum + place.size, 0)
  return floored.map((place) => ({ ...place, size: place.size / flooredTotal }))
}

/** The index of the place that holds `id`; every panel is in exactly one place. */
export function placeOf(places: readonly PanelPlace[], id: PanelId): number {
  return places.findIndex((place) => place.panels.includes(id))
}

/** Chooses `id`'s tab. */
export function choosePanel(places: readonly PanelPlace[], id: PanelId): PanelPlace[] {
  return places.map((place) => (place.panels.includes(id) ? { ...place, shown: id } : place))
}

/** Takes `id` out of its place, which goes when it held only `id`. Returns the rest and the share `id` frees. */
function takeOut(places: readonly PanelPlace[], id: PanelId): { rest: PanelPlace[]; alone: boolean; size: number } {
  const from = placeOf(places, id)
  const source = places[from]
  if (!source) return { rest: clonePanels(places), alone: false, size: 0 }
  const rest = clonePanels(places)
  if (source.panels.length === 1) {
    rest.splice(from, 1)
    return { rest, alone: true, size: source.size }
  }
  const panels = source.panels.filter((panel) => panel !== id)
  rest[from] = { panels, shown: source.shown === id ? (panels[0] as PanelId) : source.shown, size: source.size }
  return { rest, alone: false, size: 0 }
}

/**
 * Makes `id` a tab in the place that holds `target`, chosen. A panel that was alone brings its share with it; a tab
 * taken from another group leaves that group's share as it was.
 */
export function joinPanel(places: readonly PanelPlace[], id: PanelId, target: PanelId): PanelPlace[] {
  if (placeOf(places, id) === placeOf(places, target)) return clonePanels(places)
  const { rest, size } = takeOut(places, id)
  const at = placeOf(rest, target)
  const place = rest[at] as PanelPlace
  rest[at] = { panels: [...place.panels, id], shown: id, size: place.size + size }
  return rest
}

/**
 * Makes `id` a tab just before or after the tab `target`. Within one group only the order changes and the chosen tab
 * stays; a panel that comes from elsewhere is chosen, and brings its share as in `joinPanel`.
 */
export function placeTab(places: readonly PanelPlace[], id: PanelId, target: PanelId, side: TabSide): PanelPlace[] {
  if (id === target) return clonePanels(places)
  const sameGroup = placeOf(places, id) === placeOf(places, target)
  const { rest, size } = takeOut(places, id)
  const at = placeOf(rest, target)
  const place = rest[at]
  if (!place) return clonePanels(places)
  const panels = [...place.panels]
  panels.splice(panels.indexOf(target) + (side === 'after' ? 1 : 0), 0, id)
  const shown = sameGroup ? (places[placeOf(places, id)] as PanelPlace).shown : id
  rest[at] = { panels, shown, size: place.size + size }
  return rest
}

/** Swaps the tab `id` with the tab at its left (-1) or right (1) in its group; the chosen tab stays. */
export function moveTab(places: readonly PanelPlace[], id: PanelId, step: -1 | 1): PanelPlace[] {
  const moved = clonePanels(places)
  const place = moved[placeOf(moved, id)]
  if (!place) return moved
  const from = place.panels.indexOf(id)
  const to = from + step
  if (to < 0 || to >= place.panels.length) return moved
  ;[place.panels[from], place.panels[to]] = [place.panels[to] as PanelId, place.panels[from] as PanelId]
  return moved
}

/**
 * Puts `id` in a place of its own above or below the place that holds `target`, which may be its own group of tabs.
 * A panel that was alone keeps its share; a tab taken out of a group takes half of the group's share.
 */
export function stackPanel(places: readonly PanelPlace[], id: PanelId, target: PanelId, side: StackSide): PanelPlace[] {
  const from = placeOf(places, id)
  const source = places[from]
  if (!source) return clonePanels(places)
  if (source.panels.length === 1 && target === id) return clonePanels(places)
  const { rest, alone, size } = takeOut(places, id)
  let share = size
  if (!alone) {
    const group = rest[from] as PanelPlace
    share = group.size / 2
    rest[from] = { ...group, size: group.size / 2 }
  }
  // Stacking next to itself means next to the group it came out of.
  const anchor = target === id ? from : placeOf(rest, target)
  rest.splice(anchor + (side === 'below' ? 1 : 0), 0, { panels: [id], shown: id, size: share })
  return rest
}

/** Swaps the place that holds `id` with its neighbour above (-1) or below (1). */
export function movePlace(places: readonly PanelPlace[], id: PanelId, step: -1 | 1): PanelPlace[] {
  const from = placeOf(places, id)
  const to = from + step
  const moved = clonePanels(places)
  if (from < 0 || to < 0 || to >= moved.length) return moved
  ;[moved[from], moved[to]] = [moved[to] as PanelPlace, moved[from] as PanelPlace]
  return moved
}

/** Gives the place at `upper` the share `upperPart` (0 to 1) of what it and the place below it hold together. */
export function resizePair(places: readonly PanelPlace[], upper: number, upperPart: number): PanelPlace[] {
  const resized = clonePanels(places)
  const above = resized[upper]
  const below = resized[upper + 1]
  if (!above || !below) return resized
  const pair = above.size + below.size
  const part = Math.min(1, Math.max(0, upperPart))
  above.size = pair * part
  below.size = pair - above.size
  return resized
}

/**
 * The upper part's share of a split `pair` pixels high when the upper part is dragged to `above` pixels, keeping the
 * upper part at least `minAbove` and the lower at least `minBelow` high where the pair allows.
 */
export function splitPart(above: number, pair: number, minAbove: number, minBelow: number): number {
  if (pair <= 0) return 0.5
  const clamped = Math.min(pair - minBelow, Math.max(minAbove, above))
  return Math.min(1, Math.max(0, clamped / pair))
}

export function samePanels(a: readonly PanelPlace[], b: readonly PanelPlace[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}
