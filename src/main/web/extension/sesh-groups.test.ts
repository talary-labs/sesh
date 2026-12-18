import { describe, expect, it } from 'vitest'
import { FakeBrowserTabs, reportedWindow } from './fake-tabs'
import { MAX_URL_LENGTH } from './protocol'
import {
  FORGET_AFTER_MS,
  MAX_KEPT_TABS,
  RESTORE_SETTLE_MS,
  SeshGroups,
  groupColourOf,
  lastLookedAt,
} from './sesh-groups'

const looks = (entries: [string, string, number][]) =>
  new Map(entries.map(([id, name, colour]) => [id, { name, colour }]))

describe('groupColourOf', () => {
  it('gives each sesh colour its nearest group colour', () => {
    expect([0, 1, 6, 8, 9].map(groupColourOf)).toEqual(['blue', 'orange', 'cyan', 'green', 'orange'])
    expect(groupColourOf(99)).toBe('grey')
  })
})

describe('SeshGroups', () => {
  it("lists exactly the tabs in a sesh's groups, wherever they are", () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:1', 'a', { name: 'support', colour: 0 })
    tabs.report([
      reportedWindow(1, [
        ['miro.com', 1],
        ['inbox.com', -1],
        ['notion.so', 1],
      ]),
      reportedWindow(2, [
        ['jira.com', 1],
        ['news.com', 2],
      ]),
    ])
    expect(groups.tabsIn('edge:1', 'a')?.map(({ title }) => title)).toEqual(['miro.com', 'notion.so'])
    expect(groups.tabsIn('edge:9', 'a')).toBeUndefined()
    expect(groups.windowsOf('a').map(({ windowKey, tabs: found }) => [windowKey, found.length])).toEqual([
      ['edge:1', 2],
      ['edge:2', 1],
    ])
    expect(groups.windowsOf('b')).toEqual([])
    expect(groups.tabOn('a', 'https://jira.com/')).toEqual({ windowKey: 'edge:2', browser: 'edge', tabId: 200 })
    expect(groups.tabOn('a', 'https://news.com/')).toBeUndefined()
  })

  it('takes back a group named after exactly one open sesh, and names and colours its groups once', () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    tabs.report([
      reportedWindow(
        1,
        [
          ['miro.com', 1],
          ['jira.com', 2],
          ['x.com', 3],
        ],
        { 1: 'support', 2: 'twin', 3: '' },
      ),
    ])
    groups.update(
      looks([
        ['a', 'support', 0],
        ['b', 'twin', 1],
        ['c', 'twin', 2],
      ]),
    )
    expect(groups.windowsOf('a')).toHaveLength(1)
    expect(groups.windowsOf('b')).toEqual([])
    // Taken back, then given the sesh's colour; asked once only.
    expect(tabs.sent).toEqual([['update-group', 'edge:1', 'support', 'blue']])
    groups.update(looks([['a', 'support', 0]]))
    expect(tabs.sent).toHaveLength(1)
    groups.update(looks([['a', 'billing', 0]]))
    expect(tabs.sent.at(-1)).toEqual(['update-group', 'edge:1', 'billing', 'blue'])
  })

  it('opens more pages in the group in the focused window', () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:1', 'a', { name: 's', colour: 0 })
    groups.own('edge:2', 'a', { name: 's', colour: 0 })
    tabs.report([reportedWindow(1, [['a.com', 1]]), { ...reportedWindow(2, [['b.com', 2]]), focused: true }])
    expect(groups.groupFor('a', 'edge')).toBe('edge:2')
    expect(groups.groupFor('a', 'chrome')).toBeUndefined()
    expect(groups.groupFor('b', 'edge')).toBeUndefined()
  })

  it('tells the tab the user looked at last', () => {
    expect(
      lastLookedAt([
        { active: true, lastAccessed: 1 },
        { active: false, lastAccessed: 5 },
      ]),
    ).toEqual({
      active: false,
      lastAccessed: 5,
    })
    expect(lastLookedAt([{ active: false }, { active: true }])).toEqual({ active: true })
    expect(lastLookedAt<{ active: boolean }>([])).toBeUndefined()
  })

  it('keeps which sesh each group is across a restart, before taking any back by name', () => {
    const tabs = new FakeBrowserTabs()
    const before = new SeshGroups(tabs)
    before.own('edge:1', 'a', { name: 'twin', colour: 0 })
    before.own('edge:2', 'b', { name: 'twin', colour: 1 })
    const after = new SeshGroups(tabs)
    after.restore(before.toSave())
    tabs.report([
      reportedWindow(
        1,
        [
          ['a.com', 1],
          ['b.com', 2],
        ],
        { 1: 'twin', 2: 'twin' },
      ),
    ])
    after.update(
      looks([
        ['a', 'twin', 0],
        ['b', 'twin', 1],
      ]),
    )
    expect(after.windowsOf('a').flatMap(({ tabs: found }) => found.map(({ title }) => title))).toEqual(['a.com'])
    expect(after.windowsOf('b').flatMap(({ tabs: found }) => found.map(({ title }) => title))).toEqual(['b.com'])
  })

  it('forgets groups gone from a report, and groups of a browser run not reported for an hour', () => {
    const tabs = new FakeBrowserTabs()
    let now = 0
    const groups = new SeshGroups(tabs, () => now)
    groups.restore([
      { key: 'edge:1', seshId: 'a' },
      { key: 'edge:2', seshId: 'a' },
      { key: 'gone:3', seshId: 'a' },
    ])
    tabs.report([reportedWindow(1, [['a.com', 1]])])
    groups.update(new Map())
    expect(groups.toSave().map(({ key }) => key)).toEqual(['edge:1', 'gone:3'])
    now = FORGET_AFTER_MS + 1
    groups.update(new Map())
    expect(groups.toSave().map(({ key }) => key)).toEqual(['edge:1'])
    // A later browser run that numbers a group the same does not inherit the sesh.
    tabs.report([reportedWindow(1, [['other.com', 2]])])
    groups.update(new Map())
    expect(groups.windowsOf('a')).toEqual([])
  })

  it('keeps the groups of a browser run whose report left something out', () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.restore([{ key: 'edge:2', seshId: 'a' }])
    tabs.skipping.add('edge')
    tabs.report([reportedWindow(1, [['a.com', 1]])])
    groups.update(new Map())
    expect(groups.toSave().map(({ key }) => key)).toEqual(['edge:2'])
    tabs.skipping.clear()
    groups.update(new Map())
    expect(groups.toSave()).toEqual([])
  })

  it("expands the shown sesh's groups first, then collapses only the other open seshes' open groups", () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:1', 'a', { name: 'support', colour: 0 })
    groups.own('edge:2', 'b', { name: 'billing', colour: 1 })
    groups.own('edge:3', 'b', { name: 'billing', colour: 1 })
    groups.own('edge:4', 'closed', { name: 'old', colour: 2 })
    const window = reportedWindow(1, [
      ['a.com', 1],
      ['b.com', 2],
      ['b2.com', 3],
      ['old.com', 4],
      ['own.com', 5],
    ])
    const collapsed = new Set([1, 3])
    window.groups = window.groups.map((group) => ({ ...group, collapsed: collapsed.has(group.id) }))
    tabs.report([window])
    groups.show(new Set(['a']), new Set(['a', 'b']))
    expect(tabs.sent).toEqual([
      ['collapse', 'edge:1', false],
      ['collapse', 'edge:2', true],
    ])
  })

  it('leaves a window as it is when collapsing would leave it no open tab', () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:1', 'a', { name: 'support', colour: 0 })
    groups.own('edge:2', 'b', { name: 'billing', colour: 1 })
    groups.own('edge:3', 'b', { name: 'billing', colour: 1 })
    const lone = reportedWindow(1, [['b.com', 2]])
    const shared = reportedWindow(2, [
      ['a.com', 1],
      ['b2.com', 3],
    ])
    shared.groups = shared.groups.map((group) => ({ ...group, collapsed: group.id === 1 }))
    tabs.report([lone, shared])
    groups.show(new Set(['a']), new Set(['a', 'b']))
    expect(tabs.sent).toEqual([
      ['collapse', 'edge:1', false],
      ['collapse', 'edge:3', true],
    ])
  })

  it("finds a sesh's group in one window only", () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:2', 'a', { name: 'support', colour: 0 })
    tabs.report([reportedWindow(1, [['x.com', -1]]), reportedWindow(2, [['a.com', 2]])])
    expect(groups.groupIn('a', 'edge:2')).toBe('edge:2')
    expect(groups.groupIn('a', 'edge:1')).toBeUndefined()
    expect(groups.groupIn('b', 'edge:2')).toBeUndefined()
  })

  it("keeps each group's window and tabs in order, and saves them", () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs, () => 7)
    groups.own('edge:5', 'a', { name: 'support', colour: 0 })
    tabs.report([
      reportedWindow(1, [
        ['miro.com', 5],
        ['own.com', -1],
        ['notion.so', 5],
      ]),
    ])
    groups.update(looks([['a', 'support', 0]]))
    const saved = groups.toSave()
    expect(saved).toEqual([
      {
        key: 'edge:5',
        seshId: 'a',
        browser: 'edge',
        windowKey: 'edge:1',
        tabs: [
          { address: 'https://miro.com/', title: 'miro.com' },
          { address: 'https://notion.so/', title: 'notion.so' },
        ],
        seenAt: 7,
      },
    ])
    const after = new SeshGroups(new FakeBrowserTabs())
    after.restore(saved)
    expect(after.toSave()).toEqual(saved)
    expect(after.keptIn('edge:1').map(({ key }) => key)).toEqual(['edge:5'])
  })

  it('keeps only web tabs whose address was not cut short, at most a hundred', () => {
    const tabs = new FakeBrowserTabs()
    const groups = new SeshGroups(tabs)
    groups.own('edge:5', 'a', { name: 'support', colour: 0 })
    const window = reportedWindow(
      1,
      Array.from({ length: 105 }, (_, index): [string, number] => [`site${index}.com`, 5]),
    )
    const [newTab, long] = window.tabs
    if (newTab) newTab.url = 'edge://newtab/'
    if (long) long.url = `https://a.com/${'x'.repeat(MAX_URL_LENGTH)}`.slice(0, MAX_URL_LENGTH)
    tabs.report([window])
    groups.update(looks([['a', 'support', 0]]))
    const kept = groups.toSave()[0]?.tabs ?? []
    expect(kept).toHaveLength(MAX_KEPT_TABS)
    expect(kept[0]?.address).toBe('https://site2.com/')
  })

  it("brings back an open sesh's groups once a new browser run has reported for a moment, each once", () => {
    const tabs = new FakeBrowserTabs()
    let now = 0
    const groups = new SeshGroups(tabs, () => now)
    const kept = { browser: 'edge' as const, windowKey: 'old1234:1', tabs: [{ address: 'https://a.com/', title: 'a' }] }
    groups.restore([
      { key: 'old1234:5', seshId: 'a', ...kept },
      { key: 'old1234:6', seshId: 'closed', ...kept },
      { key: 'old1234:7', seshId: 'a', ...kept, browser: 'chrome' },
    ])
    expect(groups.takePending(new Set(['a']))).toEqual({ ready: [] })
    tabs.report([reportedWindow(1, [['x.com', -1]])])
    groups.update(looks([['a', 'support', 0]]))
    expect(groups.takePending(new Set(['a']))).toEqual({ ready: [], waitMs: RESTORE_SETTLE_MS })
    now = RESTORE_SETTLE_MS
    expect(groups.takePending(new Set(['a']))).toEqual({ ready: [{ key: 'old1234:5', seshId: 'a', ...kept }] })
    expect(groups.takePending(new Set(['a']))).toEqual({ ready: [] })
    groups.replace('old1234:5', 'edge:9', 'a', { name: 'support', colour: 0 })
    expect(groups.toSave().map(({ key }) => key)).toEqual(['old1234:6', 'old1234:7', 'edge:9'])
  })

  it("keeps an open sesh's group to bring back however long the browser stays closed", () => {
    const tabs = new FakeBrowserTabs()
    let now = 0
    const groups = new SeshGroups(tabs, () => now)
    const kept = { browser: 'edge' as const, windowKey: 'old1234:1', tabs: [{ address: 'https://a.com/', title: 'a' }] }
    groups.restore([
      { key: 'old1234:5', seshId: 'a', ...kept },
      { key: 'old1234:6', seshId: 'closed', ...kept },
    ])
    now = FORGET_AFTER_MS + 1
    groups.update(looks([['a', 'support', 0]]))
    expect(groups.toSave().map(({ key }) => key)).toEqual(['old1234:5'])
  })

  it('brings nothing back for a sesh the browser gave a group again, taken by its name', () => {
    const tabs = new FakeBrowserTabs()
    let now = 0
    const groups = new SeshGroups(tabs, () => now)
    groups.restore([
      {
        key: 'old1234:5',
        seshId: 'a',
        browser: 'edge',
        windowKey: 'old1234:1',
        tabs: [{ address: 'https://a.com/', title: 'a' }],
      },
    ])
    tabs.report([reportedWindow(1, [['a.com', 3]], { 3: 'support' })])
    groups.update(looks([['a', 'support', 0]]))
    now = RESTORE_SETTLE_MS
    expect(groups.takePending(new Set(['a']))).toEqual({ ready: [] })
    expect(groups.toSave().map(({ key }) => key)).toEqual(['edge:3'])
  })
})
