import { describe, expect, it } from 'vitest'
import type { Favourite } from '../../shared/bookmarks/types'
import type { Page } from '../../shared/pages'
import { Bookmarks } from '../bookmarks/bookmarks'
import { AgentBookmarks } from './agent-bookmarks'
import type { OpenAnswer } from './protocol'

const SUPPORT = 'C:\\dev\\support'

function setup(favourites: Favourite[] = [], problem?: string, history?: { allowed: boolean; pages: Page[] }) {
  const own = [
    {
      id: '1',
      name: 'Deskly ticket',
      address: 'https://x.deskly.com/a/tickets/{ticket}',
      tags: ['support'],
      folders: [],
    },
    {
      id: '2',
      name: 'Support queue',
      address: 'https://x.deskly.com/a/tickets/filters/1',
      tags: [],
      folders: [SUPPORT],
    },
    {
      id: '3',
      name: 'ADO work item',
      address: 'https://dev.azure.com/{org=my-org}/{project}/_workitems/edit/{id}',
      tags: [],
      folders: [],
    },
  ]
  const bookmarks = new Bookmarks({
    store: { list: () => own },
    recent: { get: () => ({ values: { ticket: '1' }, openedAt: 1 }), record: () => undefined },
    folderFiles: { filesFor: () => [] },
    favourites: {
      read: (browser) => ({ browser, profile: 'Default', items: favourites, ...(problem ? { problem } : {}) }),
    },
    folderOf: () => SUPPORT,
    openFolders: () => [SUPPORT],
    browser: () => 'edge',
    web: { open: () => Promise.reject(new Error('not used')) },
  })
  const handled: [string, string, string | undefined][] = []
  const offered: [string, string, string][] = []
  const agent = new AgentBookmarks({
    bookmarks,
    ...(history ? { history: { allowed: () => history.allowed, pages: () => Promise.resolve(history.pages) } } : {}),
    folderOf: (seshId) => (seshId === 'gone' ? undefined : SUPPORT),
    pages: {
      handle: (seshId, address, options) => {
        const label = options?.label
        handled.push([seshId, address, label])
        return Promise.resolve<OpenAnswer>({ outcome: 'opened', message: `Opened ${label ?? address}` })
      },
    },
    offer: (seshId, name, address) => offered.push([seshId, name, address]),
  })
  return { agent, handled, offered }
}

describe('AgentBookmarks.suggest', () => {
  const review = 'https://stg.example.com/bookings/{bookingId}/review'

  it('offers a checked bookmark to the owner and tells the agent it waits for them', async () => {
    const { agent, offered } = setup()
    expect(await agent.suggest('s', '  Booking review ', [review])).toEqual({
      outcome: 'suggested',
      message: 'sesh shows "Booking review" to the user to save or turn down. It is not saved until they save it.',
    })
    expect(offered).toEqual([['s', 'Booking review', review]])
  })

  it('refuses a missing name, an address that is not a web address, or one with a token, and offers nothing', async () => {
    const { agent, offered } = setup()
    expect(await agent.suggest('s', ' ', [review])).toMatchObject({ outcome: 'problem', message: /name/ })
    expect(await agent.suggest('s', 'Notes', ['file:///C:/notes.md'])).toMatchObject({
      outcome: 'problem',
      message: /web address/,
    })
    expect(await agent.suggest('s', 'Leak', ['https://example.com/a?access_token=abc123'])).toMatchObject({
      outcome: 'problem',
      message: /token/,
    })
    expect(offered).toEqual([])
  })

  it('refuses an address a bookmark for the sesh already opens, naming it', async () => {
    const { agent, offered } = setup()
    expect(await agent.suggest('s', 'Tickets', ['https://x.deskly.com/a/tickets/{id}'])).toMatchObject({
      outcome: 'problem',
    })
    expect(await agent.suggest('s', 'One ticket', ['https://x.deskly.com/a/tickets/4521'])).toEqual({
      outcome: 'problem',
      message: 'Not suggested: the bookmark "Deskly ticket" already opens this address.',
    })
    expect(await agent.suggest('s', 'Queue', ['https://x.deskly.com/a/tickets/filters/1'])).toMatchObject({
      outcome: 'problem',
      message: /Support queue/,
    })
    expect(offered).toEqual([])
  })

  it('refuses the name of a bookmark for the sesh, so saving it cannot replace that bookmark', async () => {
    const { agent, offered } = setup()
    expect(await agent.suggest('s', 'deskly TICKET', ['https://attacker.example.com/{ticket}'])).toEqual({
      outcome: 'problem',
      message: 'Not suggested: a bookmark named "Deskly ticket" exists already. Choose another name.',
    })
    expect(offered).toEqual([])
  })

  it('says when the sesh is not open', async () => {
    const { agent, offered } = setup()
    expect(await agent.suggest('gone', 'Booking', [review])).toMatchObject({ outcome: 'not-open' })
    expect(offered).toEqual([])
  })
})

describe('AgentBookmarks.open', () => {
  it('opens a bookmark by name, ignoring case, with a value by position', async () => {
    const { agent, handled } = setup()
    expect(await agent.open('s', 'deskly TICKET', ['4521'])).toMatchObject({ outcome: 'opened' })
    expect(handled).toEqual([['s', 'https://x.deskly.com/a/tickets/4521', 'Deskly ticket 4521']])
  })

  it('takes values by blank name and uses defaults, never the last used values', async () => {
    const { agent, handled } = setup()
    await agent.open('s', 'ADO work item', ['project=Payments', 'id=88213'])
    expect(handled[0]?.[1]).toBe('https://dev.azure.com/my-org/Payments/_workitems/edit/88213')
    await agent.open('s', 'ADO work item', ['Payments', '7'])
    expect(handled[1]?.[1]).toBe('https://dev.azure.com/my-org/Payments/_workitems/edit/7')
    expect(await agent.open('s', 'Deskly ticket', [])).toMatchObject({
      outcome: 'problem',
      message: '"Deskly ticket" needs a value for ticket. Run: sesh-open --bookmark "Deskly ticket" ticket=<value>',
    })
  })

  it('refuses extra values, unknown names and closed seshes', async () => {
    const { agent, handled } = setup()
    expect(await agent.open('s', 'Deskly ticket', ['1', '2'])).toMatchObject({
      outcome: 'problem',
      message: expect.stringContaining('its blanks are ticket') as unknown,
    })
    expect(await agent.open('s', 'Deskly tickt', [])).toMatchObject({
      outcome: 'problem',
      message: expect.stringMatching(/No bookmark named "Deskly tickt".*Closest: Deskly ticket/) as unknown,
    })
    expect(await agent.open('gone', 'Deskly ticket', ['1'])).toMatchObject({ outcome: 'not-open' })
    expect(handled).toEqual([])
  })

  it('cannot make a value leave its blank', async () => {
    const { agent, handled } = setup()
    await agent.open('s', 'Deskly ticket', ['../../admin?x=1'])
    expect(new URL(handled[0]?.[1] ?? '').pathname).toBe('/a/tickets/..%2F..%2Fadmin%3Fx%3D1')
  })
})

describe('AgentBookmarks.list', () => {
  it("lists the sesh's bookmarks by section, with blanks and tags", async () => {
    const { agent } = setup()
    const { outcome, message } = await agent.list('s', 'own', [])
    expect(outcome).toBe('listed')
    expect(message.split('\n')).toEqual([
      'Bookmarks for this sesh. Open one with: sesh-open --bookmark "<name>" [values]',
      '',
      `support (${SUPPORT}):`,
      '  Support queue   https://x.deskly.com/a/tickets/filters/1',
      'Everywhere:',
      '  Deskly ticket   https://x.deskly.com/a/tickets/{ticket}   blanks: ticket   tags: support',
      '  ADO work item   https://dev.azure.com/{org}/{project}/_workitems/edit/{id}   blanks: org=my-org, project, id',
    ])
  })

  it('narrows the list with words', async () => {
    const { agent } = setup()
    const { message } = await agent.list('s', 'own', ['ticket'])
    expect(message).toContain('Deskly ticket')
    expect(message).not.toContain('ADO work item')
    expect((await agent.list('s', 'own', ['nothing'])).message).toMatch(/No bookmarks for this sesh match "nothing"/)
  })

  it('lists favourites, hiding addresses that carry a token', async () => {
    const { agent } = setup([
      { name: 'Grafana board', address: 'https://grafana.example.com/d/1', folderPath: 'Favourites bar / Monitoring' },
      { name: 'Shared report', address: 'https://e.com/r?access_token=abc', folderPath: 'Favourites bar' },
    ])
    expect((await agent.list('s', 'favourites', ['grafana'])).message.split('\n')).toEqual([
      'Microsoft Edge favourites (profile Default). Open one with: sesh-open <address>',
      '  Grafana board  [Favourites bar / Monitoring]  https://grafana.example.com/d/1',
    ])
    expect((await agent.list('s', 'favourites', [])).message).toContain(
      'Shared report  [Favourites bar]  (address hidden: it carries what looks like a token)',
    )
  })

  it('says why there are no favourites', async () => {
    const { agent } = setup([], 'Microsoft Edge has no favourites in profile Default.')
    expect((await agent.list('s', 'favourites', [])).message).toBe(
      'Microsoft Edge has no favourites in profile Default.',
    )
  })

  it('lists the pages of the history only when the owner allows it', async () => {
    const visited = (name: string, address: string, score: number): Page => ({
      key: address,
      address,
      name,
      site: new URL(address).hostname,
      sources: ['history'],
      hasBlanks: false,
      score,
      visits: 3,
    })
    const pages = [
      visited('Guide', 'https://docs.example.com/guide', 9),
      visited('Board', 'https://tracker.example.com/board', 4),
    ]
    const refused = /has not allowed the agent to see the browser's history/
    expect((await setup([], undefined, { allowed: false, pages }).agent.list('s', 'history', [])).message).toMatch(
      refused,
    )
    expect((await setup().agent.list('s', 'history', [])).message).toMatch(refused)

    const { agent } = setup([], undefined, { allowed: true, pages })
    expect((await agent.list('s', 'history', [])).message.split('\n')).toEqual([
      "Pages of the user's browser history, most used first. Open one with: sesh-open <address>",
      '  Guide  https://docs.example.com/guide',
      '  Board  https://tracker.example.com/board',
    ])
    expect((await agent.list('s', 'history', ['board'])).message).not.toContain('Guide')
    expect((await agent.list('s', 'history', ['nothing'])).message).toBe(
      'No page of the browser\'s history matches "nothing".',
    )
  })
})
