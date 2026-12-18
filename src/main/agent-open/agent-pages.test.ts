import { describe, expect, it } from 'vitest'
import type { BrowserId } from '../../shared/browsers'
import type { AgentOpenChoice } from '../../shared/settings'
import type { OpenWebResult } from '../../shared/web'
import { AgentPages, inBrowser, resolveNamed } from './agent-pages'
import { AgentRequests } from './agent-requests'

/** `alreadyOpen` holds the pages open in the sesh, each as `browser address`. */
function setup(choice: AgentOpenChoice = 'always', alreadyOpen: string[] = []) {
  const settings = { choice }
  const installed: BrowserId[] = ['edge', 'chrome']
  const opened: [string, string][] = []
  const openedIn: (BrowserId | undefined)[] = []
  const outside: string[] = []
  const shown: string[] = []
  let result: (seshId: string, address: string, browser?: BrowserId) => OpenWebResult = (seshId, address, browser) => ({
    outcome: 'opened',
    window: { id: 'w', seshId, address, browser: browser ?? 'edge', openedAt: 0 },
  })
  const requests = new AgentRequests()
  const clock = { now: 0 }
  const quiet = { on: false, canOpenInBackground: true }
  const background: boolean[] = []
  const raised: boolean[] = []
  const noted: string[] = []
  const pages = new AgentPages({
    requests,
    choice: () => settings.choice,
    web: {
      open: (seshId, address, browser, options) => {
        opened.push([seshId, address])
        openedIn.push(browser)
        background.push(options?.background ?? false)
        return Promise.resolve(result(seshId, address, browser))
      },
      canOpenInBackground: () => quiet.canOpenInBackground,
      showOpen: (_seshId, address, browser, options) =>
        alreadyOpen.some((page) => {
          raised.push(options?.raise ?? true)
          const [openIn, openAddress] = page.split(' ')
          return openAddress === address && (browser === undefined || browser === openIn)
        }),
      installedBrowsers: () => installed,
    },
    openOutside: (address) => {
      outside.push(address)
      return Promise.resolve()
    },
    shown: (seshId, address) => shown.push(`${seshId} ${address}`),
    now: () => clock.now,
    doNotDisturb: () => quiet.on,
    noted: (seshId, kind, address) => noted.push(`${seshId} ${kind} ${address}`),
  })
  return {
    pages,
    quiet,
    background,
    raised,
    noted,
    clock,
    shown,
    requests,
    settings,
    opened,
    openedIn,
    outside,
    failWith: (next: typeof result) => (result = next),
  }
}

describe('AgentPages', () => {
  it('opens a link the user clicked in the sesh with no question, also with Ask first', async () => {
    const { pages, opened, requests, shown } = setup('ask')
    await pages.openClicked('a', 'https://example.com/docs')
    expect(opened).toEqual([['a', 'https://example.com/docs']])
    expect(requests.list()).toEqual([])
    expect(shown).toEqual(['a https://example.com/docs'])
  })

  it('opens a clicked link outside sesh with Never', async () => {
    const { pages, opened, outside } = setup('never')
    await pages.openClicked('a', 'https://example.com/docs')
    expect(outside).toEqual(['https://example.com/docs'])
    expect(opened).toEqual([])
  })

  it('brings a clicked link that is already open forward instead of opening it again', async () => {
    const { pages, opened, outside, shown } = setup('always', ['edge https://example.com/docs'])
    await pages.openClicked('a', 'https://example.com/docs')
    expect(opened).toEqual([])
    expect(outside).toEqual([])
    expect(shown).toEqual(['a https://example.com/docs'])
  })

  it('opens a clicked link outside sesh when the sesh cannot take it', async () => {
    const { pages, outside, failWith } = setup()
    failWith(() => ({
      outcome: 'problem',
      problem: { kind: 'browser-not-found', message: 'Microsoft Edge was not found.' },
    }))
    await pages.openClicked('a', 'https://example.com/docs')
    expect(outside).toEqual(['https://example.com/docs'])
  })

  it('lets the agent open a page whose click failed to open', async () => {
    const { pages, opened, failWith } = setup()
    failWith(() => {
      throw new Error('no browser')
    })
    await expect(pages.openClicked('a', 'https://example.com/docs')).rejects.toThrow('no browser')
    failWith((seshId, address) => ({
      outcome: 'opened',
      window: { id: 'w', seshId, address, browser: 'edge', openedAt: 0 },
    }))
    expect(await pages.handle('a', 'https://example.com/docs')).toMatchObject({ outcome: 'opened' })
    expect(opened).toHaveLength(2)
  })

  it('counts the two seconds from when a clicked page has opened', async () => {
    const { pages, opened, clock, failWith } = setup()
    failWith((seshId, address) => {
      clock.now = 5000
      return { outcome: 'opened', window: { id: 'w', seshId, address, browser: 'edge', openedAt: 0 } }
    })
    await pages.openClicked('a', 'https://example.com/docs')
    clock.now = 6999
    expect(await pages.handle('a', 'https://example.com/docs')).toMatchObject({ outcome: 'already-open' })
    expect(opened).toHaveLength(1)
  })

  it('knows a clicked page when the agent writes its address another way', async () => {
    const { pages, opened } = setup()
    await pages.openClicked('a', 'HTTPS://Example.com:443/docs')
    expect(await pages.handle('a', 'example.com/docs')).toMatchObject({ outcome: 'already-open' })
    expect(opened).toHaveLength(1)
  })

  it.each(['always', 'ask', 'never'] as const)(
    'does not open a page again that the user just clicked, with %s',
    async (choice) => {
      const { pages, opened, outside, requests, clock } = setup(choice)
      await pages.openClicked('a', 'https://example.com/docs')
      clock.now = 1999
      expect(await pages.handle('a', 'example.com/docs')).toEqual({
        outcome: 'already-open',
        message: 'The user opened https://example.com/docs from the terminal.',
      })
      expect(opened.length + outside.length).toBe(1)
      expect(requests.list()).toEqual([])
    },
  )

  it('opens a clicked page again for the agent after two seconds, and at once for another sesh', async () => {
    const { pages, outside, clock } = setup('never')
    await pages.openClicked('a', 'https://example.com/docs')
    await pages.handle('b', 'https://example.com/docs')
    expect(outside).toHaveLength(2)
    clock.now = 2000
    await pages.handle('a', 'https://example.com/docs')
    expect(outside).toHaveLength(3)
  })

  it('opens a page in the sesh by default', async () => {
    const { pages, opened } = setup()
    expect(await pages.handle('a', 'example.com')).toEqual({
      outcome: 'opened',
      message: 'Opened https://example.com/ in a web window of this sesh.',
    })
    expect(opened).toEqual([['a', 'https://example.com/']])
  })

  it('brings a page already open forward instead of opening it again', async () => {
    const { pages, opened } = setup('always', ['edge https://example.com/'])
    expect(await pages.handle('a', 'https://example.com')).toMatchObject({ outcome: 'already-open' })
    expect(opened).toEqual([])
  })

  it('opens the page outside sesh with Never, even when the sesh has it open', async () => {
    const { pages, opened, outside } = setup('never', ['edge https://example.com/'])
    expect(await pages.handle('a', 'example.com')).toMatchObject({ outcome: 'opened-outside' })
    expect(outside).toEqual(['https://example.com/'])
    expect(opened).toEqual([])
  })

  it('refuses text that is not a web address, and passes on why a page did not open', async () => {
    const fixture = setup()
    expect(await fixture.pages.handle('a', 'file:///etc/passwd')).toMatchObject({ outcome: 'problem' })
    fixture.failWith(() => ({
      outcome: 'problem',
      problem: { kind: 'browser-not-found', message: 'Microsoft Edge was not found.' },
    }))
    expect(await fixture.pages.handle('a', 'example.com')).toEqual({
      outcome: 'problem',
      message: 'Microsoft Edge was not found.',
    })
  })

  it('with Ask first, keeps one request per address, and opens it once the user agrees', async () => {
    const { pages, requests, opened } = setup('ask')
    expect(await pages.handle('a', 'example.com')).toMatchObject({ outcome: 'asked' })
    await pages.handle('a', 'https://example.com/')
    await pages.handle('b', 'example.com')
    expect(opened).toEqual([])
    expect(requests.list().map(({ seshId, kind, target }) => [seshId, kind, target])).toEqual([
      ['a', 'page', 'https://example.com/'],
      ['b', 'page', 'https://example.com/'],
    ])
    expect(await pages.accept({ id: 'r', seshId: 'a', kind: 'page', target: 'https://example.com/' })).toBeUndefined()
    expect(opened).toEqual([['a', 'https://example.com/']])
  })

  it('reads the setting for every page', async () => {
    const fixture = setup('ask')
    await fixture.pages.handle('a', 'example.com')
    fixture.settings.choice = 'always'
    expect(await fixture.pages.handle('a', 'example.com')).toMatchObject({ outcome: 'opened' })
    fixture.settings.choice = 'never'
    expect(await fixture.pages.handle('a', 'example.com')).toMatchObject({ outcome: 'opened-outside' })
    expect(fixture.outside).toEqual(['https://example.com/'])
  })

  it('names a bookmark in the answer and in the request', async () => {
    const fixture = setup()
    const address = 'https://x.deskly.com/a/tickets/4521'
    expect(await fixture.pages.handle('a', address, { label: 'Deskly ticket 4521' })).toEqual({
      outcome: 'opened',
      message: `Opened Deskly ticket 4521 (${address}) in a web window of this sesh.`,
    })
    fixture.settings.choice = 'ask'
    expect(await fixture.pages.handle('b', address, { label: 'Deskly ticket 4521' })).toMatchObject({
      outcome: 'asked',
      message: expect.stringContaining('Deskly ticket 4521') as unknown,
    })
    expect(fixture.requests.list()).toMatchObject([
      { seshId: 'b', kind: 'page', target: address, label: 'Deskly ticket 4521' },
    ])
  })

  it('opens a page in the browser the agent names, and says so', async () => {
    const { pages, openedIn } = setup()
    expect(await pages.handle('a', 'example.com', { browserName: 'Chrome' })).toEqual({
      outcome: 'opened',
      message: 'Opened https://example.com/ in Google Chrome, in a web window of this sesh.',
    })
    expect(openedIn).toEqual(['chrome'])
  })

  it('opens in the usual browser when the named one is not installed, or not one sesh supports, and says why', async () => {
    const { pages, openedIn } = setup()
    expect((await pages.handle('a', 'example.com', { browserName: 'vivaldi' })).message).toBe(
      "Opened https://example.com/ in Microsoft Edge, in a web window of this sesh. Vivaldi is not installed, so the user's usual browser was used.",
    )
    expect((await pages.handle('a', 'github.com', { browserName: 'firefox' })).message).toBe(
      'Opened https://github.com/ in Microsoft Edge, in a web window of this sesh. "firefox" is not a browser sesh can open pages in (it can: edge, chrome), so the user\'s usual browser was used.',
    )
    expect(openedIn).toEqual([undefined, undefined])
  })

  it('counts a page as already open only in the named browser, or in any browser when none is named', async () => {
    const { pages, opened } = setup('always', ['chrome https://example.com/'])
    expect(await pages.handle('a', 'example.com')).toMatchObject({ outcome: 'already-open' })
    expect(await pages.handle('a', 'example.com', { browserName: 'chrome' })).toMatchObject({
      outcome: 'already-open',
      message: 'https://example.com/ is already open in Google Chrome in this sesh.',
    })
    expect(await pages.handle('a', 'example.com', { browserName: 'edge' })).toMatchObject({ outcome: 'opened' })
    expect(opened).toHaveLength(1)
  })

  it('counts a page open in the usual browser as already open when the named browser is not installed', async () => {
    const { pages, opened } = setup('always', ['edge https://example.com/'])
    expect(await pages.handle('a', 'example.com', { browserName: 'vivaldi' })).toMatchObject({
      outcome: 'already-open',
    })
    const ask = setup('ask', ['edge https://example.com/'])
    expect(await ask.pages.handle('a', 'example.com', { browserName: 'vivaldi' })).toMatchObject({
      outcome: 'already-open',
    })
    expect(ask.requests.list()).toEqual([])
    expect(opened).toEqual([])
  })

  it('with Ask first, keeps the named browser on the request and opens the page in it', async () => {
    const { pages, requests, openedIn } = setup('ask')
    expect((await pages.handle('a', 'example.com', { browserName: 'chrome' })).message).toBe(
      'sesh asked the user whether to open https://example.com/ in Google Chrome. It opens in this sesh if they agree.',
    )
    await pages.handle('a', 'example.com')
    expect(requests.list().map(({ browser }) => browser)).toEqual(['chrome', undefined])
    await pages.accept({ id: 'r', seshId: 'a', kind: 'page', target: 'https://example.com/', browser: 'chrome' })
    expect(openedIn).toEqual(['chrome'])
  })

  it('with Never, says the named browser was not used', async () => {
    const { pages } = setup('never')
    expect((await pages.handle('a', 'example.com', { browserName: 'chrome' })).message).toBe(
      "Opened https://example.com/ in the browser, outside sesh, as the user's settings say. The browser you named was not used.",
    )
  })
})

describe('resolveNamed', () => {
  it('takes an installed browser by any of its names, and explains a name it cannot use', () => {
    const installed = ['edge', 'chrome'] as const
    expect(resolveNamed(undefined, installed)).toEqual({ note: '' })
    expect(resolveNamed('Google-Chrome', installed)).toEqual({ browser: 'chrome', note: '' })
    expect(resolveNamed('brave', installed)).toEqual({
      note: " Brave is not installed, so the user's usual browser was used.",
    })
    expect(resolveNamed('lynx', installed)).toEqual({
      note: ' "lynx" is not a browser sesh can open pages in (it can: edge, chrome), so the user\'s usual browser was used.',
    })
  })

  it('names a browser for a message, or nothing', () => {
    expect(inBrowser('opera')).toBe(' in Opera')
    expect(inBrowser()).toBe('')
  })
})

describe('pages shown', () => {
  it('counts each page shown that no bookmark opened, in sesh, already open, outside or once accepted', async () => {
    const { pages, shown, settings } = setup('always', ['edge https://open.example.com/'])
    await pages.handle('a', 'example.com')
    await pages.handle('a', 'open.example.com')
    await pages.handle('a', 'bookmarked.example.com', { label: 'Ticket 1' })
    settings.choice = 'never'
    await pages.handle('a', 'outside.example.com')
    await pages.accept({ id: 'r1', seshId: 'b', kind: 'page', target: 'https://asked.example.com/' })
    await pages.accept({ id: 'r2', seshId: 'b', kind: 'page', target: 'https://x.example.com/', label: 'Ticket 2' })
    expect(shown).toEqual([
      'a https://example.com/',
      'a https://open.example.com/',
      'a https://outside.example.com/',
      'b https://asked.example.com/',
    ])
  })
})

describe('pages during Do not disturb', () => {
  it('opens a page in the background, notes it and tells the agent', async () => {
    const { pages, quiet, background, noted, opened } = setup()
    await pages.handle('a', 'before.example.com')
    quiet.on = true
    const answer = await pages.handle('a', 'example.com')
    expect(answer.outcome).toBe('opened')
    expect(answer.message).toContain('in the background')
    expect(opened).toHaveLength(2)
    expect(background).toEqual([false, true])
    expect(noted).toEqual(['a opened https://example.com/'])
  })

  it('does not bring a page that is already open forward', async () => {
    const { pages, quiet, raised, noted } = setup('always', ['edge https://open.example.com/'])
    quiet.on = true
    expect(await pages.handle('a', 'open.example.com')).toMatchObject({ outcome: 'already-open' })
    expect(raised).toEqual([false])
    expect(noted).toEqual([])
  })

  it('holds a page that would open outside sesh, and opens it outside once the user says yes', async () => {
    const { pages, quiet, requests, outside, noted, opened } = setup('never')
    quiet.on = true
    const answer = await pages.handle('a', 'example.com')
    expect(answer.outcome).toBe('asked')
    expect(answer.message).toContain('Do not disturb')
    expect(outside).toEqual([])
    expect(noted).toEqual(['a held https://example.com/'])
    const [request] = requests.list()
    if (!request) throw new Error('no request')
    expect(request).toMatchObject({ seshId: 'a', kind: 'page', target: 'https://example.com/' })
    expect(await pages.accept(request)).toBeUndefined()
    expect(outside).toEqual(['https://example.com/'])
    expect(opened).toEqual([])
  })

  it('holds a page where no browser can open it in the background', async () => {
    const { pages, quiet, requests, opened, noted } = setup()
    quiet.on = true
    quiet.canOpenInBackground = false
    expect(await pages.handle('a', 'example.com', { browserName: 'chrome' })).toMatchObject({ outcome: 'asked' })
    expect(opened).toEqual([])
    expect(requests.list()).toMatchObject([{ target: 'https://example.com/', browser: 'chrome' }])
    expect(noted).toEqual(['a held https://example.com/'])
  })

  it('notes a page that waits with Ask first, and opens a link the user clicks as always', async () => {
    const { pages, quiet, noted, background, settings } = setup('ask')
    quiet.on = true
    expect(await pages.handle('a', 'example.com')).toMatchObject({ outcome: 'asked' })
    expect(await pages.handle('a', 'example.com')).toMatchObject({ outcome: 'asked' })
    expect(noted).toEqual(['a held https://example.com/'])
    settings.choice = 'always'
    await pages.openClicked('a', 'https://clicked.example.com/')
    expect(background).toEqual([false])
  })
})
