import { describe, expect, it } from 'vitest'
import {
  choosePanel,
  defaultPanels,
  joinPanel,
  movePlace,
  moveTab,
  normalisePanels,
  placeOf,
  placeTab,
  resizePair,
  samePanels,
  splitPart,
  stackPanel,
  type PanelPlace,
} from './list-panels'

/** The arrangement without sizes, as `panels/shown` per place, for short expectations. */
function shape(places: readonly PanelPlace[]): string[] {
  return places.map((place) => `${place.panels.join('|')}/${place.shown}`)
}

function sizes(places: readonly PanelPlace[]): number[] {
  return places.map((place) => Number(place.size.toFixed(4)))
}

const mixed: PanelPlace[] = [
  { panels: ['active'], shown: 'active', size: 0.3 },
  { panels: ['pinned', 'folders'], shown: 'folders', size: 0.7 },
]

describe('normalisePanels', () => {
  it('keeps a usable arrangement as it is', () => {
    expect(normalisePanels(mixed)).toEqual(mixed)
    expect(normalisePanels(defaultPanels())).toEqual(defaultPanels())
  })

  it('drops unknown panels, repeats and empty places, and fixes the chosen tab', () => {
    const places = normalisePanels([
      { panels: ['terminal', 'pinned', 'pinned'], shown: 'terminal', size: 1 },
      { panels: ['other'], size: 1 },
      { panels: ['folders', 'pinned', 'active'], shown: 'active', size: 1 },
    ])
    expect(shape(places)).toEqual(['pinned/pinned', 'folders|active/active'])
    expect(sizes(places)).toEqual([0.5, 0.5])
  })

  it('adds a missing panel in a place of its own, Active at the top and the others last', () => {
    expect(shape(normalisePanels([{ panels: ['folders'], size: 1 }]))).toEqual([
      'active/active',
      'folders/folders',
      'pinned/pinned',
    ])
    expect(shape(normalisePanels([]))).toEqual(shape(defaultPanels()))
  })

  it('gives unusable sizes the default and scales the shares to add up to 1', () => {
    const places = normalisePanels([
      { panels: ['active'], size: Number.NaN },
      { panels: ['pinned'], size: -1 },
      { panels: ['folders'], size: 1.5 },
    ])
    expect(sizes(places)).toEqual([0.125, 0.125, 0.75])
  })

  it('keeps a tiny share visible', () => {
    const places = normalisePanels([
      { panels: ['active'], size: 1e-9 },
      { panels: ['pinned'], size: 1 },
      { panels: ['folders'], size: 1 },
    ])
    expect(places[0]?.size).toBeGreaterThan(0.01)
    expect(places.reduce((sum, place) => sum + place.size, 0)).toBeCloseTo(1)
  })
})

const allTabs: PanelPlace[] = [{ panels: ['active', 'pinned', 'folders'], shown: 'active', size: 1 }]

describe('placeTab', () => {
  it('puts a tab before or after another tab of its group, and keeps the chosen tab', () => {
    expect(shape(placeTab(allTabs, 'folders', 'active', 'before'))).toEqual(['folders|active|pinned/active'])
    expect(shape(placeTab(allTabs, 'active', 'pinned', 'after'))).toEqual(['pinned|active|folders/active'])
    expect(shape(placeTab(allTabs, 'active', 'folders', 'after'))).toEqual(['pinned|folders|active/active'])
    expect(shape(placeTab(allTabs, 'pinned', 'active', 'before'))).toEqual(['pinned|active|folders/active'])
    expect(sizes(placeTab(allTabs, 'folders', 'active', 'before'))).toEqual([1])
  })

  it('changes nothing for a tab on itself or beside the neighbour it is next to already', () => {
    expect(placeTab(allTabs, 'active', 'active', 'after')).toEqual(allTabs)
    expect(placeTab(allTabs, 'active', 'pinned', 'before')).toEqual(allTabs)
    expect(placeTab(allTabs, 'folders', 'pinned', 'after')).toEqual(allTabs)
  })

  it('takes a lone panel into a group at the chosen position, chosen, with its share', () => {
    const before = placeTab(mixed, 'active', 'folders', 'before')
    expect(shape(before)).toEqual(['pinned|active|folders/active'])
    expect(sizes(before)).toEqual([1])
    expect(shape(placeTab(mixed, 'active', 'pinned', 'before'))).toEqual(['active|pinned|folders/active'])
    expect(shape(placeTab(mixed, 'active', 'folders', 'after'))).toEqual(['pinned|folders|active/active'])
  })

  it('takes a tab from one group next to a lone panel, leaving the shares as they were', () => {
    const joined = placeTab(mixed, 'folders', 'active', 'before')
    expect(shape(joined)).toEqual(['folders|active/folders', 'pinned/pinned'])
    expect(sizes(joined)).toEqual([0.3, 0.7])
  })

  it('does not change the places it is given', () => {
    const copy = structuredClone(allTabs)
    placeTab(allTabs, 'folders', 'active', 'before')
    moveTab(allTabs, 'active', 1)
    expect(allTabs).toEqual(copy)
  })
})

describe('moveTab', () => {
  it('swaps a tab with the tab at its left or right, and keeps the chosen tab', () => {
    expect(shape(moveTab(allTabs, 'active', 1))).toEqual(['pinned|active|folders/active'])
    expect(shape(moveTab(allTabs, 'folders', -1))).toEqual(['active|folders|pinned/active'])
    expect(shape(moveTab(mixed, 'folders', -1))).toEqual(['active/active', 'folders|pinned/folders'])
  })

  it('changes nothing at the ends of a group, or for a lone panel', () => {
    expect(moveTab(allTabs, 'active', -1)).toEqual(allTabs)
    expect(moveTab(allTabs, 'folders', 1)).toEqual(allTabs)
    expect(moveTab(mixed, 'active', 1)).toEqual(mixed)
  })
})

describe('joinPanel', () => {
  it('makes a lone panel a chosen tab of another, bringing its share', () => {
    const joined = joinPanel(defaultPanels(), 'folders', 'pinned')
    expect(shape(joined)).toEqual(['active/active', 'pinned|folders/folders'])
    expect(sizes(joined)).toEqual([0.25, 0.75])
  })

  it('moves a tab from one group to another, leaving the shares as they were', () => {
    const joined = joinPanel(mixed, 'pinned', 'active')
    expect(shape(joined)).toEqual(['active|pinned/pinned', 'folders/folders'])
    expect(sizes(joined)).toEqual([0.3, 0.7])
  })

  it('makes all three tabs', () => {
    const all = joinPanel(joinPanel(defaultPanels(), 'pinned', 'active'), 'folders', 'pinned')
    expect(shape(all)).toEqual(['active|pinned|folders/folders'])
    expect(sizes(all)).toEqual([1])
  })

  it('does nothing when both are in the same place', () => {
    expect(joinPanel(mixed, 'folders', 'pinned')).toEqual(mixed)
    expect(joinPanel(mixed, 'active', 'active')).toEqual(mixed)
  })
})

describe('stackPanel', () => {
  it('takes a tab out of its group below it, with half the group share', () => {
    const out = stackPanel(mixed, 'pinned', 'pinned', 'below')
    expect(shape(out)).toEqual(['active/active', 'folders/folders', 'pinned/pinned'])
    expect(sizes(out)).toEqual([0.3, 0.35, 0.35])
  })

  it('stacks a tab above another place', () => {
    const out = stackPanel(mixed, 'folders', 'active', 'above')
    expect(shape(out)).toEqual(['folders/folders', 'active/active', 'pinned/pinned'])
    expect(sizes(out)).toEqual([0.35, 0.3, 0.35])
  })

  it('moves a lone panel with its share', () => {
    const out = stackPanel(defaultPanels(), 'folders', 'active', 'above')
    expect(shape(out)).toEqual(['folders/folders', 'active/active', 'pinned/pinned'])
    expect(sizes(out)).toEqual([0.5, 0.25, 0.25])
  })

  it('does nothing to a lone panel stacked next to itself', () => {
    expect(stackPanel(defaultPanels(), 'pinned', 'pinned', 'above')).toEqual(defaultPanels())
  })

  it('stacks next to a place of its own group', () => {
    const out = stackPanel(mixed, 'folders', 'pinned', 'above')
    expect(shape(out)).toEqual(['active/active', 'folders/folders', 'pinned/pinned'])
  })
})

describe('movePlace', () => {
  it('swaps a place with its neighbour', () => {
    expect(shape(movePlace(defaultPanels(), 'folders', -1))).toEqual([
      'active/active',
      'folders/folders',
      'pinned/pinned',
    ])
    expect(shape(movePlace(mixed, 'pinned', -1))).toEqual(['pinned|folders/folders', 'active/active'])
  })

  it('does nothing past either end', () => {
    expect(movePlace(defaultPanels(), 'active', -1)).toEqual(defaultPanels())
    expect(movePlace(defaultPanels(), 'folders', 1)).toEqual(defaultPanels())
  })
})

describe('resizePair', () => {
  it('shares the pair between the two places only', () => {
    expect(sizes(resizePair(defaultPanels(), 1, 0.25))).toEqual([0.25, 0.1875, 0.5625])
  })

  it('ignores a bar with no place below it', () => {
    expect(resizePair(defaultPanels(), 2, 0.5)).toEqual(defaultPanels())
  })
})

describe('splitPart', () => {
  it('gives the upper part its share of the pair', () => {
    expect(splitPart(100, 400, 48, 84)).toBe(0.25)
  })

  it('keeps both parts at least their least height', () => {
    expect(splitPart(10, 400, 48, 84)).toBe(0.12)
    expect(splitPart(390, 400, 48, 84)).toBe(0.79)
  })

  it('splits a pair with no height in half', () => {
    expect(splitPart(0, 0, 48, 84)).toBe(0.5)
  })

  it('stays between 0 and 1 when the pair is shorter than both least heights', () => {
    const part = splitPart(50, 100, 48, 84)
    expect(part).toBeGreaterThanOrEqual(0)
    expect(part).toBeLessThanOrEqual(1)
  })
})

describe('choosing and finding', () => {
  it('chooses a tab and finds where a panel is', () => {
    const chosen = choosePanel(mixed, 'pinned')
    expect(shape(chosen)).toEqual(['active/active', 'pinned|folders/pinned'])
    expect(placeOf(chosen, 'folders')).toBe(1)
  })

  it('compares arrangements', () => {
    expect(samePanels(defaultPanels(), defaultPanels())).toBe(true)
    expect(samePanels(defaultPanels(), mixed)).toBe(false)
  })
})
