import { describe, expect, it } from 'vitest'
import type { WebWindow } from '../../../shared/web'
import {
  CHIP_MIN_WIDTH,
  MORE_WIDTH,
  fitEntries,
  foldTabs,
  minWidthOf,
  siteOf,
  tabsOf,
  type BarEntry,
} from './tab-bar-layout'
import type { TabItem } from './tab-list'

const conversation: TabItem = { kind: 'conversation', id: 's1', label: 'Claude' }
const terminal = (n: number): TabItem => ({ kind: 'terminal', id: `s1/t${n}`, label: `Terminal ${n}`, shell: 'pwsh' })
const markdown = (n: number): TabItem => ({ kind: 'markdown', id: `s1/m${n}`, label: `${n}.md`, path: `C:/${n}.md` })
const window = (id: string, address = `https://${id}.com/`): WebWindow => ({
  id,
  seshId: 's1',
  address,
  browser: 'edge',
  openedAt: 0,
})
const page = (id: string, address?: string): TabItem => ({
  kind: 'web',
  id: `s1/w${id}`,
  label: id,
  window: window(id, address),
})
const grouped = (windowId: string, tabId: number): TabItem => ({
  kind: 'web',
  id: `s1/w${windowId}/${tabId}`,
  label: `Page ${tabId}`,
  window: window(windowId),
  browserTab: { id: tabId, title: `Page ${tabId}`, address: `https://a.com/${tabId}`, selected: false },
})

/** Each entry as a short string: a tab's id, or a chip's name and count. */
const shape = (entries: BarEntry[]): string[] =>
  entries.map((entry) => (entry.kind === 'tab' ? entry.tab.id : `${entry.name} (${entry.tabs.length})`))

describe('foldTabs', () => {
  it('leaves two of a kind as tabs', () => {
    expect(shape(foldTabs([conversation, terminal(1), terminal(2)], 's1'))).toEqual(['s1', 's1/t1', 's1/t2'])
  })

  it('folds three terminals into one chip where the first was, keeping the order of the rest', () => {
    const tabs = [conversation, terminal(1), markdown(1), terminal(2), terminal(3)]
    expect(shape(foldTabs(tabs, 's1'))).toEqual(['s1', 'Terminals (3)', 's1/m1'])
  })

  it('shows the shown tab right after its chip', () => {
    const tabs = [conversation, terminal(1), terminal(2), terminal(3), markdown(1)]
    expect(shape(foldTabs(tabs, 's1/t2'))).toEqual(['s1', 'Terminals (3)', 's1/t2', 's1/m1'])
  })

  it('folds Markdown files on their own', () => {
    const tabs = [conversation, markdown(1), markdown(2), markdown(3), terminal(1)]
    expect(shape(foldTabs(tabs, 's1'))).toEqual(['s1', 'Markdown (3)', 's1/t1'])
  })

  it('names the chip of the only extension window "Web"', () => {
    const tabs = [conversation, grouped('1', 1), grouped('1', 2), grouped('1', 3)]
    expect(shape(foldTabs(tabs, 's1'))).toEqual(['s1', 'Web (3)'])
  })

  it('names each extension window after its browser when there are several, numbering later windows of a browser', () => {
    const chrome = (tab: TabItem): TabItem =>
      tab.kind === 'web' ? { ...tab, window: { ...tab.window, browser: 'chrome' } } : tab
    const tabs = [
      conversation,
      ...[1, 2, 3].map((n) => grouped('1', n)),
      ...[4, 5, 6].map((n) => grouped('2', n)),
      ...[7, 8, 9].map((n) => chrome(grouped('3', n))),
      grouped('4', 10),
    ]
    expect(shape(foldTabs(tabs, 's1'))).toEqual(['s1', 'Edge (3)', 'Edge window 2 (3)', 'Chrome (3)', 's1/w4/10'])
  })

  it('folds pages in their own windows by site, without www', () => {
    const tabs = [
      conversation,
      page('a', 'https://www.notion.so/1'),
      page('b', 'https://notion.so/2'),
      page('c', 'https://github.com/'),
      page('d', 'https://notion.so/3'),
    ]
    expect(shape(foldTabs(tabs, 's1'))).toEqual(['s1', 'notion.so (3)', 's1/wc'])
  })

  it('never folds the conversation', () => {
    expect(shape(foldTabs([conversation], 's1'))).toEqual(['s1'])
  })
})

describe('siteOf', () => {
  it('reads the host, or keeps what is not an address', () => {
    expect(siteOf('https://www.example.com/a')).toBe('example.com')
    expect(siteOf('not an address')).toBe('not an address')
  })
})

describe('fitEntries', () => {
  const never = (): boolean => false

  it('keeps every entry when all fit', () => {
    expect(fitEntries([100, 100, 100], 300, never)).toEqual([0, 1, 2])
  })

  it('hides from the end, leaving room for the more button', () => {
    expect(fitEntries([100, 100, 100, 100, 100], 300 + MORE_WIDTH - 1, never)).toEqual([0, 1])
  })

  it('keeps a pinned entry at the end and hides earlier ones instead', () => {
    expect(fitEntries([100, 100, 100, 100], 200 + MORE_WIDTH, (index) => index === 0 || index === 3)).toEqual([0, 3])
  })

  it('stops at the first entry that does not fit, even if a later one would', () => {
    expect(fitEntries([100, 200, 50], 150 + MORE_WIDTH, never)).toEqual([0])
  })
})

describe('minWidthOf and tabsOf', () => {
  it('gives a tab more room for each of its buttons, and a chip its own width', () => {
    const tab = minWidthOf({ kind: 'tab', tab: conversation })
    expect(minWidthOf({ kind: 'tab', tab: terminal(1) })).toBeGreaterThan(tab)
    expect(minWidthOf({ kind: 'chip', key: 'terminal', tabKind: 'terminal', name: 'T', tabs: [] })).toBe(CHIP_MIN_WIDTH)
  })

  it('lists the tabs of entries once, chips opened out', () => {
    const entries = foldTabs([conversation, terminal(1), terminal(2), terminal(3)], 's1/t2')
    expect(tabsOf(entries).map(({ id }) => id)).toEqual(['s1', 's1/t1', 's1/t2', 's1/t3'])
  })
})
