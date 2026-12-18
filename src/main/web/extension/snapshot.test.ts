import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseExtensionMessage } from './protocol'

interface SnapshotModule {
  browserOf: (userAgent: string) => string
  snapshotOf: (windows: unknown[], groups: unknown[]) => unknown[]
  requestOf: (message: unknown) => unknown
  menuItemsOf: (seshes: unknown[]) => unknown[]
  seshOfMenuItem: (menuItemId: unknown) => string | undefined
  restorePlan: (urls: string[], recentlyClosed: unknown[], closedAfter?: number) => unknown[]
  failureOf: (message: unknown) => unknown
}

const file = path.join(__dirname, '../../../../resources/browser-extension/snapshot.js')
const load = async (): Promise<SnapshotModule> => (await import(pathToFileURL(file).href)) as SnapshotModule

describe("the extension's snapshot", () => {
  it('tells Edge from Chrome by the user agent', async () => {
    const { browserOf } = await load()
    expect(browserOf('Mozilla/5.0 ... Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0')).toBe('edge')
    expect(browserOf('Mozilla/5.0 ... Chrome/140.0.0.0 Safari/537.36')).toBe('chrome')
  })

  it('sends normal windows only, with their tabs in order and their groups, as sesh reads them', async () => {
    const { snapshotOf } = await load()
    const windows = snapshotOf(
      [
        {
          id: 1,
          type: 'normal',
          incognito: false,
          focused: true,
          tabs: [
            { id: 12, index: 1, title: 'Notion', url: 'https://notion.so/', active: false, groupId: -1 },
            {
              id: 11,
              index: 0,
              title: 'Miro',
              pendingUrl: 'https://miro.com/',
              active: true,
              groupId: 7,
              lastAccessed: 9,
            },
          ],
        },
        { id: 2, type: 'popup', incognito: false, tabs: [] },
        { id: 3, type: 'normal', incognito: true, tabs: [] },
      ],
      [
        { id: 7, windowId: 1, title: 'support', color: 'blue', collapsed: true },
        { id: 8, windowId: 3, title: 'private', color: 'red', collapsed: false },
      ],
    )
    expect(windows).toEqual([
      {
        id: 1,
        focused: true,
        tabs: [
          { id: 11, title: 'Miro', url: 'https://miro.com/', active: true, groupId: 7, lastAccessed: 9 },
          { id: 12, title: 'Notion', url: 'https://notion.so/', active: false, groupId: -1 },
        ],
        groups: [{ id: 7, title: 'support', color: 'blue', collapsed: true }],
      },
    ])
    expect(parseExtensionMessage({ type: 'tabs', windows })).toBeDefined()
  })

  it("acts only on sesh's requests, and opens only web addresses", async () => {
    const { requestOf } = await load()
    expect(requestOf({ type: 'sync' })).toEqual({ type: 'sync' })
    expect(requestOf({ type: 'close-tab', tabId: 4 })).toEqual({ type: 'close-tab', tabId: 4 })
    expect(requestOf({ type: 'close-tab', tabId: '4' })).toBeUndefined()
    expect(requestOf({ type: 'open', requestId: 1, url: 'https://a.com/', groupId: 7 })).toEqual({
      type: 'open',
      requestId: 1,
      url: 'https://a.com/',
      groupId: 7,
    })
    const group = { title: 'support', color: 'blue' }
    expect(requestOf({ type: 'open', requestId: 1, url: 'https://a.com/', group })).toMatchObject({ group })
    expect(requestOf({ type: 'open', requestId: 1, url: 'https://a.com/', group, background: true })).toMatchObject({
      background: true,
    })
    expect(requestOf({ type: 'open', requestId: 1, url: 'https://a.com/', groupId: 7, background: 'yes' })).toEqual({
      type: 'open',
      requestId: 1,
      url: 'https://a.com/',
      groupId: 7,
    })
    expect(requestOf({ type: 'open', requestId: 1, url: 'javascript:alert(1)', groupId: 7 })).toBeUndefined()
    expect(
      requestOf({ type: 'open', requestId: 1, url: 'https://a.com/', group: { title: 's', color: 'gold' } }),
    ).toBeUndefined()
    expect(requestOf({ type: 'update-group', groupId: 7, title: 'billing', color: 'red' })).toEqual({
      type: 'update-group',
      groupId: 7,
      title: 'billing',
      color: 'red',
    })
    expect(requestOf({ type: 'cancel-open', requestId: 3 })).toEqual({ type: 'cancel-open', requestId: 3 })
    expect(requestOf({ type: 'eval', code: 'x' })).toBeUndefined()
  })

  it('collapses groups, puts tabs in groups and lists seshes only as asked well formed', async () => {
    const { requestOf } = await load()
    expect(requestOf({ type: 'collapse-group', groupId: 7, collapsed: true })).toEqual({
      type: 'collapse-group',
      groupId: 7,
      collapsed: true,
    })
    expect(requestOf({ type: 'collapse-group', groupId: 7, collapsed: 'yes' })).toBeUndefined()
    expect(requestOf({ type: 'group-tab', requestId: 1, tabId: 4, groupId: 7 })).toEqual({
      type: 'group-tab',
      requestId: 1,
      tabId: 4,
      groupId: 7,
    })
    const group = { title: 'support', color: 'blue' }
    expect(requestOf({ type: 'group-tab', requestId: 1, tabId: 4, group })).toEqual({
      type: 'group-tab',
      requestId: 1,
      tabId: 4,
      group,
    })
    expect(requestOf({ type: 'group-tab', requestId: 1, tabId: -4, groupId: 7 })).toBeUndefined()
    const seshes = [{ id: 'a1', name: 'support', color: 'blue' }]
    expect(requestOf({ type: 'seshes', seshes })).toEqual({ type: 'seshes', seshes })
    expect(requestOf({ type: 'seshes', seshes: [{ id: '', name: 'x', color: 'blue' }] })).toBeUndefined()
    expect(requestOf({ type: 'seshes', seshes: [{ id: 'a', name: 'x', color: 'gold' }] })).toBeUndefined()
  })

  it('brings a group back only on web addresses, and restores the most recent closed tab on each once', async () => {
    const { requestOf, restorePlan } = await load()
    const group = { title: 'support', color: 'blue' }
    const urls = ['https://a.com/', 'https://b.com/', 'https://a.com/']
    expect(requestOf({ type: 'restore-group', requestId: 1, group, urls })).toEqual({
      type: 'restore-group',
      requestId: 1,
      group,
      urls,
    })
    expect(requestOf({ type: 'restore-group', requestId: 1, group, urls: ['file:///c:/x'] })).toBeUndefined()
    expect(requestOf({ type: 'restore-group', requestId: 1, group, urls: [] })).toBeUndefined()
    expect(requestOf({ type: 'restore-group', requestId: 1, group, urls, closedAfter: 5 })).toMatchObject({
      closedAfter: 5,
    })
    const closed = [
      { lastModified: 3, tab: { sessionId: 's3', url: 'https://a.com/' } },
      { lastModified: 2, window: { sessionId: 'w2', tabs: [{ sessionId: 's2', url: 'https://b.com/' }] } },
      { lastModified: 1, tab: { sessionId: 's1', url: 'https://a.com/' } },
    ]
    expect(restorePlan(urls, closed, 2000)).toEqual([
      { url: 'https://a.com/', sessionId: 's3' },
      { url: 'https://b.com/', sessionId: 's2' },
      { url: 'https://a.com/' },
    ])
    expect(restorePlan(urls, closed)).toEqual([
      { url: 'https://a.com/', sessionId: 's3' },
      { url: 'https://b.com/', sessionId: 's2' },
      { url: 'https://a.com/', sessionId: 's1' },
    ])
  })

  it('answers a request it cannot take at once, so sesh does not wait for nothing', async () => {
    const { failureOf } = await load()
    expect(failureOf({ type: 'restore-group', requestId: 4, urls: ['edge://newtab/'] })).toEqual({
      type: 'restore-failed',
      requestId: 4,
    })
    expect(failureOf({ type: 'open', requestId: 5 })).toEqual({ type: 'open-failed', requestId: 5 })
    expect(failureOf({ type: 'group-tab', requestId: 6 })).toEqual({ type: 'group-failed', requestId: 6 })
    expect(failureOf({ type: 'close-tab', tabId: 'x' })).toBeUndefined()
    expect(failureOf({ type: 'open', requestId: -1 })).toBeUndefined()
  })

  it('builds Move to sesh on web pages, one item per sesh, and reads the sesh back from a clicked item', async () => {
    const { menuItemsOf, seshOfMenuItem } = await load()
    expect(menuItemsOf([])).toEqual([])
    const web = { contexts: ['page'], documentUrlPatterns: ['http://*/*', 'https://*/*'] }
    expect(
      menuItemsOf([
        { id: 'a1', name: 'support', color: 'blue' },
        { id: 'b2', name: 'billing', color: 'red' },
      ]),
    ).toEqual([
      { id: 'move-to-sesh', title: 'Move to sesh', ...web },
      { id: 'sesh:a1', parentId: 'move-to-sesh', title: 'support', ...web },
      { id: 'sesh:b2', parentId: 'move-to-sesh', title: 'billing', ...web },
    ])
    expect(seshOfMenuItem('sesh:a1')).toBe('a1')
    expect(seshOfMenuItem('move-to-sesh')).toBeUndefined()
    expect(seshOfMenuItem(7)).toBeUndefined()
  })

  it('takes back an open sesh gave up on, whether the cancel comes before or after it finished', async () => {
    const { Opens } = (await import(pathToFileURL(file).href)) as { Opens: new () => OpensLike }
    const opens = new Opens()
    const first = opens.start(1)
    expect(opens.cancel(1)).toBeUndefined()
    expect(opens.finish(first, { tabId: 5 })).toBe(false)
    const second = opens.start(2)
    expect(opens.finish(second, { windowId: 6 })).toBe(true)
    expect(opens.cancel(2)).toEqual({ windowId: 6 })
    expect(opens.cancel(2)).toBeUndefined()
    const third = opens.start(3)
    opens.cancelRunning()
    expect(opens.finish(third, { tabId: 7 })).toBe(false)
    expect(opens.cancel(99)).toBeUndefined()
  })

  it("never takes a new connection's cancel for an earlier connection's page, and takes back what the old one left running", async () => {
    const { Opens } = (await import(pathToFileURL(file).href)) as { Opens: new () => OpensLike }
    const opens = new Opens()
    opens.connected()
    expect(opens.finish(opens.start(1), { windowId: 6 })).toBe(true)
    const late = opens.start(2)
    // sesh restarts: the connection goes, and the new one's ids start again from 1.
    opens.cancelRunning()
    opens.connected()
    const fresh = opens.start(1)
    expect(opens.cancel(1)).toBeUndefined()
    expect(opens.finish(fresh, { tabId: 9 })).toBe(false)
    expect(opens.finish(late, { tabId: 8 })).toBe(false)
    expect(opens.finish(opens.start(2), { tabId: 10 })).toBe(true)
  })
})

interface OpensLike {
  connected: () => void
  start: (requestId: number) => string
  finish: (key: string, made: unknown) => boolean
  cancel: (requestId: number) => unknown
  cancelRunning: () => void
}
