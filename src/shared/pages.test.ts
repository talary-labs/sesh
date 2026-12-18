import { describe, expect, it } from 'vitest'
import { secretIn } from './bookmarks/secrets'
import type { BookmarkItem } from './bookmarks/types'
import {
  bookmarkPage,
  cleanAddress,
  groupBySite,
  historyPages,
  mergePages,
  noiseReason,
  pageScore,
  pinnedPages,
  prepareSearch,
  searchPages,
  searchPrepared,
  siteOf,
  visitedSecret,
  withPin,
  type HistoryRow,
  type Page,
} from './pages'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.UTC(2026, 10, 20, 12)

function row(address: string, over: Partial<HistoryRow> = {}): HistoryRow {
  return { address, title: '', visits: 5, typed: 0, visitedAt: NOW - DAY, hidden: false, ...over }
}

function page(name: string, address: string, score: number, over: Partial<Page> = {}): Page {
  return {
    key: address,
    address,
    name,
    site: siteOf(address),
    sources: ['history'],
    hasBlanks: false,
    score,
    visits: 1,
    ...over,
  }
}

function item(name: string, address: string, source: 'own' | 'favourite' = 'own', blanks: string[] = []): BookmarkItem {
  return {
    ref: source === 'own' ? { source: 'own', id: name } : { source: 'favourite', name, address },
    name,
    address,
    tags: [],
    blanks: blanks.map((blank) => ({ name: blank })),
    places: [],
    lastValues: {},
    openedAt: 0,
  }
}

describe('cleanAddress', () => {
  it('drops the part after # and the parts that only track, and keeps what chooses the page', () => {
    expect(cleanAddress('https://Docs.Example.com/guide?utm_source=mail&page=2&fbclid=abc#top')).toBe(
      'https://docs.example.com/guide?page=2',
    )
    expect(cleanAddress('https://docs.example.com')).toBe('https://docs.example.com/')
  })

  it('answers nothing for what is no web address', () => {
    for (const address of ['edge://settings', 'file:///c:/x.html', 'chrome-extension://abc/page.html', 'not one', '']) {
      expect(cleanAddress(address)).toBeUndefined()
    }
  })
})

describe('cleanAddress and the part after #', () => {
  it('keeps it when it chooses the page, and drops a plain anchor', () => {
    expect(cleanAddress('https://portal.example.com/#@tenant/resource/groups/shop')).toBe(
      'https://portal.example.com/#@tenant/resource/groups/shop',
    )
    expect(cleanAddress('https://app.example.com/#/orders/7')).toBe('https://app.example.com/#/orders/7')
    expect(cleanAddress('https://app.example.com/#!inbox')).toBe('https://app.example.com/#!inbox')
    expect(cleanAddress('https://app.example.com/#settings/billing')).toBe('https://app.example.com/#settings/billing')
    expect(cleanAddress('https://docs.example.com/guide#install')).toBe('https://docs.example.com/guide')
  })
})

describe('siteOf', () => {
  it('is the host without www', () => {
    expect(siteOf('https://www.Example.com/a')).toBe('example.com')
    expect(siteOf('https://docs.example.com:8443/a')).toBe('docs.example.com')
    expect(siteOf('nothing')).toBe('')
  })
})

describe('noiseReason', () => {
  it('keeps a page visited often or lately', () => {
    expect(noiseReason(row('https://docs.example.com/guide'), NOW)).toBeUndefined()
    expect(noiseReason(row('https://docs.example.com/new', { visits: 1 }), NOW)).toBeUndefined()
    expect(noiseReason(row('https://tracker.example.com/tickets?status=open&page=2'), NOW)).toBeUndefined()
  })

  it.each([
    ['hidden by the browser', row('https://docs.example.com/step', { hidden: true })],
    ['not a web page', row('edge://settings/profiles')],
    ['not a web page', row('file:///c:/notes.html')],
    ['not an address', row('just words')],
    ['a very long address', row(`https://docs.example.com/${'guide/'.repeat(100)}`)],
    ['a very long address', row(`https://docs.example.com/list?filter=${'a'.repeat(200)}`)],
    ['a sign-in or redirect page', row('https://login.example.com/')],
    ['a sign-in or redirect page', row('https://sso2.example.com/start')],
    ['a sign-in or redirect page', row('https://app.example.com/oauth2/authorize')],
    ['a sign-in or redirect page', row('https://app.example.com/users/sign_in')],
    ['a sign-in or redirect page', row('https://app.example.com/auth/callback')],
    ['a sign-in or redirect page', row('https://app.example.com/welcome?redirect_uri=https%3A%2F%2Fa.example.com')],
    ['a sign-in or redirect page', row('https://app.example.com/start?ReturnUrl=%2Fhome')],
    ['a search result', row('https://www.google.com/search?q=made+up+words')],
    ['a search result', row('https://www.bing.com/search?q=made+up')],
    ['a search result', row('https://duckduckgo.com/?q=made+up')],
    ['a search result', row('https://tracker.example.com/search?query=broken+build')],
    ['it may hold a secret', row('https://files.example.com/report?access_token=abcdef')],
    ['one visit long ago', row('https://docs.example.com/once', { visits: 1, visitedAt: NOW - 15 * DAY })],
  ])('leaves out %s: %j', (reason, noisy) => {
    expect(noiseReason(noisy, NOW)).toBe(reason)
  })

  it('keeps a page typed once long ago, a search page with no words, and a page that only names signing in', () => {
    expect(
      noiseReason(row('https://docs.example.com/once', { visits: 1, typed: 1, visitedAt: NOW - 90 * DAY }), NOW),
    ).toBeUndefined()
    expect(noiseReason(row('https://www.google.com/'), NOW)).toBeUndefined()
    expect(noiseReason(row('https://tracker.example.com/search'), NOW)).toBeUndefined()
    expect(noiseReason(row('https://docs.example.com/login-guide/intro-to-logins'), NOW)).toBeUndefined()
    expect(noiseReason(row('https://app.example.com/login.aspx'), NOW)).toBe('a sign-in or redirect page')
    expect(noiseReason(row('https://docs.example.com/blogging/catalogin'), NOW)).toBeUndefined()
  })
})

describe('visitedSecret', () => {
  const secret = (address: string): boolean => visitedSecret(new URL(address))

  it.each([
    'https://files.example.com/d/0123456789abcdef0123456789abcdef',
    'https://files.example.com/share/Ab3dEf6hIj9kLm2nOp5qRs8tUv1wXy4z/view',
    'https://files.example.com/share/aB3-xY9_kL2-mN4_pQ6-rS8_tU0-vW2_xY4z',
    'https://notes.example.com/Release-plan-0123456789abcdef0123456789abcdef',
    'https://app.example.com/join/a1b2c3d4e5f6g7h8i9j0k1',
    'https://app.example.com/done?state=xyz',
    'https://app.example.com/done?code=4411',
    'https://app.example.com/check?otp=123456',
    'https://app.example.com/check?PIN=1234',
    'https://app.example.com/cas?ticket=ST-1',
    'https://app.example.com/v?token_hash=abc',
    'https://app.example.com/v?hash=abc',
    'https://files.example.com/f?sig=abc',
    'https://files.example.com/f?Signature=abc',
    'https://files.example.com/f?sv=2024-01-01&se=2026-12-01&sp=r',
    'https://maps.example.com/tiles?key=abc',
    'https://maps.example.com/tiles?apikey=abc',
    'https://maps.example.com/tiles?accessKey=abc',
    'https://files.example.com/f?AWSAccessKeyId=abc',
    'https://files.example.com/f?subscriptionKey=abc',
    'https://app.example.com/a?csrfToken=abc',
    'https://app.example.com/a?clientSecret=abc',
    'https://app.example.com/a?session=abc',
    'https://app.example.com/a?sid=abc',
    'https://app.example.com/a?auth=abc',
    'https://app.example.com/a?jwt=abc',
    'https://app.example.com/a?password=abc',
    'https://app.example.com/a?pwd=abc',
    'https://app.example.com/#access_token=abc',
    'https://app.example.com/#/done?code=4411',
    'https://app.example.com/#/share/0123456789abcdef0123456789abcdef',
    'https://user:pass@app.example.com/',
  ])('finds what may be a secret in %s', (address) => {
    expect(secret(address)).toBe(true)
  })

  it.each([
    'https://docs.example.com/guide/install',
    'https://docs.example.com/blog/how-to-release-the-shop-api-in-ten-small-steps',
    'https://docs.example.com/blog/release-notes-2026-for-the-shop-api-team',
    'https://tracker.example.com/tickets/4521',
    'https://tracker.example.com/tickets?status=open&page=2',
    'https://code.example.com/shop-api/commit/0123abc',
    'https://app.example.com/list?state=',
    'https://portal.example.com/#@tenant/resource/groups/shop',
    'https://builds.example.com/runs/11111111-2222-3333-4444-555555555555',
  ])('finds none in %s', (address) => {
    expect(secret(address)).toBe(false)
  })

  it('leaves what a bookmark may keep as it was', () => {
    expect(secretIn('https://app.example.com/done?state=xyz')).toBeUndefined()
    expect(secretIn('https://files.example.com/d/0123456789abcdef0123456789abcdef')).toBeUndefined()
  })
})

describe('noiseReason for one-time pages and long pages', () => {
  it.each([
    'https://app.example.com/reset',
    'https://app.example.com/account/reset-password',
    'https://app.example.com/password/new',
    'https://app.example.com/verify',
    'https://app.example.com/email/confirm',
    'https://app.example.com/magic-link',
    'https://app.example.com/magic',
    'https://app.example.com/invite/shop-team',
    'https://app.example.com/Activate',
    'https://news.example.com/unsubscribe',
    'https://app.example.com/oauth/start',
    'https://app.example.com/SSO',
  ])('leaves out %s', (address) => {
    expect(noiseReason(row(address), NOW)).toBe('a sign-in or redirect page')
  })

  it('measures the length without the tracking parts, and keeps a real page of 500 characters', () => {
    const long = `https://docs.example.com/${'guide/'.repeat(79)}`
    expect(long.length).toBeGreaterThan(450)
    expect(noiseReason(row(long), NOW)).toBeUndefined()
    expect(noiseReason(row(`${long}?utm_campaign=${'x'.repeat(400)}`), NOW)).toBeUndefined()
    expect(noiseReason(row(`https://docs.example.com/${'guide/'.repeat(100)}`), NOW)).toBe('a very long address')
  })
})

describe('pageScore', () => {
  it('grows with visits, counts typed visits more, and halves every 14 days', () => {
    const today = pageScore(10, 0, NOW, NOW)
    expect(pageScore(100, 0, NOW, NOW)).toBeGreaterThan(today)
    expect(pageScore(10, 5, NOW, NOW)).toBeGreaterThan(today)
    expect(pageScore(10, 0, NOW - 14 * DAY, NOW)).toBeCloseTo(today / 2)
    expect(pageScore(10, 0, NOW - 28 * DAY, NOW)).toBeCloseTo(today / 4)
    expect(pageScore(0, 0, NOW, NOW)).toBe(0)
    expect(pageScore(10, 0, NOW + DAY, NOW)).toBe(today)
  })

  it('puts a page used a little this week before one used much months ago', () => {
    expect(pageScore(4, 0, NOW - 2 * DAY, NOW)).toBeGreaterThan(pageScore(200, 0, NOW - 120 * DAY, NOW))
  })
})

describe('historyPages', () => {
  it('leaves noise out and counts addresses of one page as one, named by the last visit', () => {
    const pages = historyPages(
      [
        row('https://docs.example.com/guide#install', { title: 'Guide: install', visits: 4, visitedAt: NOW - DAY }),
        row('https://docs.example.com/guide?utm_source=mail', { title: 'Guide', visits: 6, visitedAt: NOW - 2 * DAY }),
        row('https://login.example.com/', { title: 'Sign in' }),
        row('https://tracker.example.com/t/1', { title: '  ' }),
      ],
      NOW,
    )
    expect(pages.map(({ key, name, site, visits }) => ({ key, name, site, visits }))).toEqual([
      { key: 'https://docs.example.com/guide', name: 'Guide: install', site: 'docs.example.com', visits: 10 },
      {
        key: 'https://tracker.example.com/t/1',
        name: 'tracker.example.com/t/1',
        site: 'tracker.example.com',
        visits: 5,
      },
    ])
    expect(pages[0]?.score).toBeCloseTo(pageScore(10, 0, NOW - DAY, NOW))
    expect(pages[0]).toMatchObject({ sources: ['history'], hasBlanks: false })
  })
})

describe('historyPages and the part after #', () => {
  it('keeps the pages of an app that routes by it apart, and opens each at its real address', () => {
    const pages = historyPages(
      [
        row('https://portal.example.com/?utm_source=mail#@tenant/resource/groups/shop', { title: 'Shop group' }),
        row('https://portal.example.com/#@tenant/resource/groups/docs', { title: 'Docs group' }),
        row('https://docs.example.com/guide#install', { title: 'Guide', visitedAt: NOW - DAY }),
        row('https://docs.example.com/guide#use', { title: 'Guide', visitedAt: NOW - 2 * DAY }),
      ],
      NOW,
    )
    expect(pages.map(({ key, address, visits }) => ({ key, address, visits }))).toEqual([
      {
        key: 'https://portal.example.com/#@tenant/resource/groups/shop',
        address: 'https://portal.example.com/?utm_source=mail#@tenant/resource/groups/shop',
        visits: 5,
      },
      {
        key: 'https://portal.example.com/#@tenant/resource/groups/docs',
        address: 'https://portal.example.com/#@tenant/resource/groups/docs',
        visits: 5,
      },
      { key: 'https://docs.example.com/guide', address: 'https://docs.example.com/guide#install', visits: 10 },
    ])
  })
})

describe('bookmarkPage', () => {
  it('keeps a smart address with its blanks, on the site no value can change', () => {
    expect(bookmarkPage(item('Ticket', 'https://tracker.example.com/t/{ticket}', 'own', ['ticket']))).toMatchObject({
      key: 'https://tracker.example.com/t/{ticket}',
      address: 'https://tracker.example.com/t/{ticket}',
      site: 'tracker.example.com',
      hasBlanks: true,
      sources: ['bookmark'],
      bookmark: { source: 'own', id: 'Ticket' },
    })
  })

  it('reads a favourite with its braces as they are, and leaves out what is no web address', () => {
    expect(bookmarkPage(item('Odd', 'https://docs.example.com/a{{b}}', 'favourite'))).toMatchObject({
      address: 'https://docs.example.com/a{b}',
      sources: ['favourite'],
      hasBlanks: false,
    })
    expect(bookmarkPage(item('File', 'file:///c:/x.html', 'favourite'))).toBeUndefined()
  })
})

describe('mergePages', () => {
  it('lists a page known from several places once, under the name the owner gave it, with its visits counted', () => {
    const visited = historyPages(
      [
        row('https://docs.example.com/guide', { title: 'Guide - Docs site', visits: 9 }),
        row('https://shop.example.com/orders', { title: 'Orders' }),
      ],
      NOW,
    )
    const merged = mergePages(
      [
        item('The guide', 'https://docs.example.com/guide'),
        item('Guide favourite', 'https://docs.example.com/guide#top', 'favourite'),
        item('Never visited', 'https://wiki.example.com/', 'favourite'),
      ],
      visited,
    )
    expect(merged.map(({ name, sources, visits }) => ({ name, sources, visits }))).toEqual([
      { name: 'The guide', sources: ['bookmark', 'favourite', 'history'], visits: 9 },
      { name: 'Never visited', sources: ['favourite'], visits: 0 },
      { name: 'Orders', sources: ['history'], visits: 5 },
    ])
    expect(merged[0]?.score).toBeGreaterThan(visited[0]?.score ?? 0)
    expect(merged[1]?.score).toBeGreaterThan(0)
  })
})

describe('mergePages and two bookmarks of one page', () => {
  it('lists both bookmarks that differ only in an anchor, each with its own address', () => {
    const merged = mergePages(
      [item('Install', 'https://docs.example.com/guide#install'), item('Use', 'https://docs.example.com/guide#use')],
      historyPages([row('https://docs.example.com/guide', { title: 'Guide' })], NOW),
    )
    expect(merged.map(({ name, address, sources }) => ({ name, address, sources }))).toEqual([
      { name: 'Install', address: 'https://docs.example.com/guide#install', sources: ['bookmark', 'history'] },
      { name: 'Use', address: 'https://docs.example.com/guide#use', sources: ['bookmark'] },
    ])
  })
})

describe('with a large history', () => {
  it('filters, groups and searches 15,000 rows fast enough to do it on each open and each key', () => {
    const rows = Array.from({ length: 15_000 }, (_, at) =>
      row(`https://site${at % 3000}.example.com/section/${at % 7}/page-${at}?tab=${at % 3}`, {
        title: `Page ${at} of the made-up site ${at % 3000}`,
        visits: 2 + (at % 40),
        visitedAt: NOW - (at % 30) * DAY,
      }),
    )
    const started = performance.now()
    const pages = mergePages([], historyPages(rows, NOW))
    const sites = groupBySite(pages, [{ kind: 'site', key: 'site7.example.com' }])
    const worked = performance.now() - started
    const entries = prepareSearch(pages)
    const beforeSearch = performance.now()
    for (const query of ['p', 'pa', 'pag', 'page', 'page 1', 'page 12', 'site29 made']) searchPrepared(entries, query)
    const searched = performance.now() - beforeSearch

    expect(pages).toHaveLength(15_000)
    expect(sites).toHaveLength(3000)
    expect(sites[0]?.site).toBe('site7.example.com')
    // Loose bounds, far above what a healthy run takes, that a quadratic step would still break.
    expect(worked).toBeLessThan(3000)
    expect(searched / 7).toBeLessThan(150)
  })
})

describe('groupBySite', () => {
  const pages = [
    page('Orders', 'https://shop.example.com/orders', 2),
    page('Guide', 'https://docs.example.com/guide', 5),
    page('Api', 'https://docs.example.com/api', 7),
    page('Wiki', 'https://wiki.example.com/', 1),
  ]

  it("puts the most used site first and each site's most used page first", () => {
    const sites = groupBySite(pages, [])
    expect(sites.map(({ site, score, pinned }) => ({ site, score, pinned }))).toEqual([
      { site: 'docs.example.com', score: 12, pinned: false },
      { site: 'shop.example.com', score: 2, pinned: false },
      { site: 'wiki.example.com', score: 1, pinned: false },
    ])
    expect(sites[0]?.pages.map(({ name }) => name)).toEqual(['Api', 'Guide'])
  })

  it('keeps pinned sites at the top, in the order they were pinned', () => {
    const pins = [
      { kind: 'site' as const, key: 'wiki.example.com' },
      { kind: 'page' as const, key: 'https://docs.example.com/guide' },
      { kind: 'site' as const, key: 'shop.example.com' },
    ]
    expect(groupBySite(pages, pins).map(({ site, pinned }) => [site, pinned])).toEqual([
      ['wiki.example.com', true],
      ['shop.example.com', true],
      ['docs.example.com', false],
    ])
    expect(pinnedPages(pages, pins).map(({ name }) => name)).toEqual(['Guide'])
  })

  it('does not let a site with many pages visited once come before a site with a few used much', () => {
    const many = Array.from({ length: 40 }, (_, at) => page(`Post ${at}`, `https://news.example.com/p/${at}`, 0.5))
    const sites = groupBySite([...many, page('Board', 'https://tracker.example.com/board', 6)], [])
    expect(sites.map(({ site }) => site)).toEqual(['tracker.example.com', 'news.example.com'])
  })
})

describe('withPin', () => {
  it('adds a pin once, at the end, and takes one away', () => {
    const site = { kind: 'site' as const, key: 'docs.example.com' }
    const one = { kind: 'page' as const, key: 'https://docs.example.com/guide' }
    expect(withPin([site], one, true)).toEqual([site, one])
    expect(withPin([site, one], site, true)).toEqual([one, site])
    expect(withPin([site, one], site, false)).toEqual([one])
    expect(withPin([site], { kind: 'page', key: 'docs.example.com' }, false)).toEqual([site])
  })
})

describe('searchPages', () => {
  const pages = [
    page('Release notes', 'https://docs.example.com/releases', 9),
    page('Tracker board', 'https://tracker.example.com/board', 3),
    page('How to track time', 'https://docs.example.com/time', 8),
    page('Old tracker guide', 'https://wiki.example.com/tracker', 1),
    page('Orders', 'https://shop.example.com/orders?view=backtrack', 20),
  ]

  it('finds pages by words of the name and the address, whatever the case, and needs every word', () => {
    expect(searchPages(pages, 'RELEASE').map(({ name }) => name)).toEqual(['Release notes'])
    expect(searchPages(pages, 'docs time').map(({ name }) => name)).toEqual(['How to track time'])
    expect(searchPages(pages, 'docs orders')).toEqual([])
    expect(searchPages(pages, '   ')).toEqual([])
  })

  it('puts a match at the start of the site first, then of a word of the name, then the rest, each by use', () => {
    expect(searchPages(pages, 'track').map(({ name }) => name)).toEqual([
      'Tracker board',
      'How to track time',
      'Old tracker guide',
      'Orders',
    ])
  })
})
