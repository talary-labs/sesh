import { expect, folder, test, writeFavourites, writeHistory, type MadeUpVisit, type SeshApp } from './harness'

const VISITS: MadeUpVisit[] = [
  { address: 'https://docs.example.com/guide/install', title: 'Install guide', visits: 40, daysAgo: 0 },
  { address: 'https://docs.example.com/api/orders', title: 'Orders API', visits: 22, daysAgo: 1 },
  { address: 'https://docs.example.com/api/orders?utm_source=mail', title: 'Orders API', visits: 3, daysAgo: 4 },
  { address: 'https://docs.example.com/guide/release', title: 'How to release', visits: 12, daysAgo: 2 },
  { address: 'https://docs.example.com/guide/style', title: 'Style guide', visits: 6, daysAgo: 3 },
  { address: 'https://docs.example.com/guide/testing', title: 'Testing guide', visits: 5, daysAgo: 6 },
  { address: 'https://docs.example.com/changelog', title: 'Changelog', visits: 2, daysAgo: 9 },
  { address: 'https://tracker.example.com/boards/shop-api', title: 'shop-api board', visits: 30, daysAgo: 0 },
  { address: 'https://tracker.example.com/boards/mobile-app', title: 'mobile-app board', visits: 9, daysAgo: 2 },
  {
    address: 'https://tracker.example.com/tickets/4521',
    title: 'Ticket 4521: checkout is slow',
    visits: 4,
    daysAgo: 1,
  },
  { address: 'https://builds.example.com/pipelines/shop-api', title: 'shop-api pipeline', visits: 14, daysAgo: 1 },
  { address: 'https://builds.example.com/pipelines/docs-site', title: 'docs-site pipeline', visits: 5, daysAgo: 5 },
  { address: 'https://wiki.example.com/teams/shop', title: 'Shop team', visits: 3, daysAgo: 20 },
  // Noise the panel leaves out.
  { address: 'https://login.example.com/', title: 'Sign in', visits: 90, daysAgo: 0 },
  {
    address: 'https://tracker.example.com/oauth2/authorize?client_id=abc',
    title: 'Signing in',
    visits: 60,
    daysAgo: 0,
  },
  {
    address: 'https://tracker.example.com/search?q=checkout+slow',
    title: 'Search: checkout slow',
    visits: 8,
    daysAgo: 0,
  },
  { address: 'https://files.example.com/report?access_token=abcdef', title: 'Shared report', visits: 7, daysAgo: 0 },
  { address: 'https://news.example.com/2026/a-long-read', title: 'A long read', visits: 1, daysAgo: 60 },
  { address: 'https://docs.example.com/redirect-step', title: 'Redirecting', visits: 25, daysAgo: 0, hidden: true },
  { address: 'edge://settings/profiles', title: 'Settings', visits: 30, daysAgo: 0 },
  {
    address: 'https://files.example.com/d/0123456789abcdef0123456789abcdef',
    title: 'Shared drawing',
    visits: 9,
    daysAgo: 0,
  },
  {
    address: 'https://tracker.example.com/account/reset-password',
    title: 'Reset your password',
    visits: 6,
    daysAgo: 0,
  },
  { address: 'https://tracker.example.com/done?code=4411', title: 'Signed in', visits: 6, daysAgo: 0 },
]

const NOISE = [
  'Sign in',
  'Signing in',
  'Search: checkout slow',
  'Shared report',
  'A long read',
  'Redirecting',
  'Settings',
  'Shared drawing',
  'Reset your password',
  'Signed in',
]

async function seed(sesh: SeshApp): Promise<void> {
  await writeHistory(sesh, VISITS)
  writeFavourites(sesh.dirs, {
    bookmark_bar: {
      type: 'folder',
      children: [
        { type: 'url', name: 'Shop team wiki', url: 'https://wiki.example.com/teams/shop' },
        { type: 'url', name: 'Design system', url: 'https://design.example.com/' },
      ],
    },
  })
  for (const [name, address] of [
    ['Open a ticket', 'https://tracker.example.com/tickets/{ticket}'],
    ['Release guide', 'https://docs.example.com/guide/release'],
  ] as const) {
    await sesh.page.evaluate((draft) => window.sesh.bookmarks.save(draft), {
      name,
      address,
      tags: [],
      folders: [],
      pinned: false,
    })
  }
}

const panel = (sesh: SeshApp) => sesh.page.getByRole('dialog', { name: 'Bookmarks and pages' })
const searchBox = (sesh: SeshApp) => sesh.page.getByRole('textbox', { name: 'Search bookmarks and pages' })
const siteNames = (sesh: SeshApp) =>
  panel(sesh)
    .locator('[data-site-row]')
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-site-row')))
const pageNames = (sesh: SeshApp, under: string) =>
  panel(sesh)
    .locator(`[data-page-row][data-under="${under}"]`)
    .evaluateAll((rows) => rows.map((row) => row.getAttribute('data-page-row')))
const pageRow = (sesh: SeshApp, name: string, under = 'site') =>
  panel(sesh).locator(`[data-page-row="${name}"][data-under="${under}"]`)
const outside = (sesh: SeshApp) => sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())

/** Waits until the panel has its pages, with the cursor in its search box. */
async function listed(sesh: SeshApp): Promise<void> {
  await expect(searchBox(sesh)).toBeFocused()
  await expect(panel(sesh)).toHaveAttribute('data-pages-loaded', 'true')
}

async function openPanel(sesh: SeshApp): Promise<void> {
  await sesh.page.keyboard.press('Control+Shift+P')
  await listed(sesh)
}

test('the Bookmarks panel lists the pages used most by site, searches them all, and opens one outside sesh', async ({
  sesh,
}) => {
  await sesh.setWindowWidth(1400)
  await seed(sesh)

  // The button sits beside New sesh, with its shortcut in its tooltip.
  const button = sesh.page.locator('[data-pages-button]')
  await expect(button).toHaveText('Bookmarks')
  await expect(button).toHaveAttribute('title', /favourites and the pages you visit often, by site.*Ctrl\+Shift\+P/)
  await button.click()
  await listed(sesh)

  // Sites, most used first, each with its most used pages; a page known twice is listed once under the owner's name.
  expect(await siteNames(sesh)).toEqual([
    'docs.example.com',
    'tracker.example.com',
    'builds.example.com',
    'wiki.example.com',
    'design.example.com',
  ])
  expect(await pageNames(sesh, 'site')).toEqual([
    'Install guide',
    'Release guide',
    'Orders API',
    'Style guide',
    'shop-api board',
    'mobile-app board',
    'Ticket 4521: checkout is slow',
    'Open a ticket',
    'shop-api pipeline',
    'docs-site pipeline',
    'Shop team wiki',
    'Design system',
  ])
  await expect(pageRow(sesh, 'Release guide')).toHaveAttribute('data-source', 'bookmark history')
  await expect(pageRow(sesh, 'Shop team wiki')).toHaveAttribute('data-source', 'favourite history')
  for (const name of NOISE) await expect(panel(sesh).locator(`[data-page-row="${name}"]`)).toHaveCount(0)
  await expect(panel(sesh)).toContainText("Pages you visited come from Microsoft Edge's history")
  await expect(panel(sesh)).toContainText('A page opens in your browser, outside sesh, as no sesh is shown.')

  // The rest of a site's pages show when asked.
  const docs = panel(sesh).locator('[data-site-row="docs.example.com"]')
  await docs.getByRole('button', { name: '2 more' }).click()
  await expect(pageRow(sesh, 'Changelog')).toBeVisible()
  await docs.getByRole('button', { name: 'Fewer' }).click()
  await expect(pageRow(sesh, 'Changelog')).toHaveCount(0)

  // One search over names and addresses, best match first; noise and secrets are never found.
  await searchBox(sesh).fill('shop')
  expect(await pageNames(sesh, 'search')).toEqual(['shop-api board', 'shop-api pipeline', 'Shop team wiki'])
  await searchBox(sesh).fill('report')
  await expect(panel(sesh)).toContainText('No bookmark, favourite or visited page matches these words.')
  await searchBox(sesh).fill('signing')
  await expect(panel(sesh).locator('[data-page-row]')).toHaveCount(0)
  await searchBox(sesh).fill('guide')
  await expect(pageRow(sesh, 'Install guide', 'search')).toHaveAttribute('data-selected', 'true')
  await sesh.page.screenshot({ path: test.info().outputPath('pages-panel-search.png') })

  // A smart address needs a sesh for its blanks.
  await searchBox(sesh).fill('open a ticket')
  await sesh.page.keyboard.press('Enter')
  await expect(panel(sesh)).toContainText('Show a sesh first')

  // Arrow keys choose, Enter opens: with no sesh shown, in the browser outside sesh.
  await searchBox(sesh).fill('guide')
  await sesh.page.keyboard.press('ArrowDown')
  await expect(pageRow(sesh, 'Release guide', 'search')).toHaveAttribute('data-selected', 'true')
  await sesh.page.keyboard.press('Enter')
  await expect(panel(sesh)).toHaveCount(0)
  expect(await outside(sesh)).toEqual(['https://docs.example.com/guide/release'])

  // Escape and a click outside close it, and open nothing.
  await openPanel(sesh)
  await sesh.page.keyboard.press('Escape')
  await expect(panel(sesh)).toHaveCount(0)
  await openPanel(sesh)
  await sesh.page.mouse.click(200, 400)
  await expect(panel(sesh)).toHaveCount(0)
  expect(await outside(sesh)).toHaveLength(1)
})

test('a page opens in the shown sesh, a pin keeps a site or a page at the top, and a visited page is saved as a bookmark', async ({
  sesh,
  dirs,
}) => {
  await sesh.setWindowWidth(1400)
  await seed(sesh)
  const seshId = await sesh.startSesh(folder(dirs, 'shop-api'))
  await openPanel(sesh)
  await expect(panel(sesh)).toContainText('A page opens in the shown sesh.')
  await sesh.page.screenshot({ path: test.info().outputPath('pages-panel.png') })

  // Pin the site listed last and a page: both go to the top, and stay there when the panel opens again.
  const design = panel(sesh).locator('[data-site-row="design.example.com"]')
  await design.locator('[data-pin-site]').click()
  await expect(design).toHaveAttribute('data-pinned', 'true')
  await pageRow(sesh, 'docs-site pipeline').locator('[data-pin-page]').click()
  await expect.poll(() => pageNames(sesh, 'pinned')).toEqual(['docs-site pipeline'])
  await sesh.page.keyboard.press('Escape')
  await openPanel(sesh)
  expect((await siteNames(sesh))[0]).toBe('design.example.com')
  expect(await pageNames(sesh, 'pinned')).toEqual(['docs-site pipeline'])
  await sesh.page.screenshot({ path: test.info().outputPath('pages-panel-pinned.png') })

  // Unpin: the site goes back to its place by use.
  await design.locator('[data-pin-site]').click()
  await expect.poll(async () => (await siteNames(sesh))[0]).toBe('docs.example.com')

  // A click opens the page in the shown sesh.
  await pageRow(sesh, 'shop-api board').getByRole('button', { name: 'shop-api board' }).click()
  await expect(panel(sesh)).toHaveCount(0)
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://tracker.example.com/boards/shop-api'])
  expect(await outside(sesh)).toEqual([])

  // A smart address asks for its blanks in the box that opens pages.
  await openPanel(sesh)
  await searchBox(sesh).fill('open a ticket')
  await sesh.page.keyboard.press('Enter')
  await expect(sesh.pageBox()).toContainText('ticket')
  await sesh.page.keyboard.press('Escape')

  // A visited page that is no bookmark is saved as one from its row; a bookmark has no such button.
  await openPanel(sesh)
  await expect(pageRow(sesh, 'Release guide').locator('[data-save-page]')).toHaveCount(0)
  await pageRow(sesh, 'Install guide').hover()
  await pageRow(sesh, 'Install guide').locator('[data-save-page]').click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await expect(form.getByLabel('Name')).toHaveValue('Install guide')
  await expect(form.getByLabel('Address')).toHaveValue('https://docs.example.com/guide/install')
})

test('with the history turned off in Settings the panel lists bookmarks and favourites only', async ({ sesh }) => {
  await seed(sesh)
  await sesh.page.evaluate(() => window.sesh.settings.update({ pagesFromHistory: false }))
  await openPanel(sesh)
  expect(await siteNames(sesh)).toEqual([
    'docs.example.com',
    'tracker.example.com',
    'design.example.com',
    'wiki.example.com',
  ])
  expect(await pageNames(sesh, 'site')).toEqual(['Release guide', 'Open a ticket', 'Design system', 'Shop team wiki'])
  await expect(panel(sesh)).toContainText("Pages from Microsoft Edge's history are turned off in Settings.")
  await sesh.page.keyboard.press('Escape')

  // Settings says what each option does; the agent's option is off at first.
  await sesh.page.keyboard.press('Control+,')
  const settings = sesh.page.getByRole('dialog', { name: 'Settings' })
  await expect(settings.getByLabel("Show pages from the browser's history")).not.toBeChecked()
  await expect(settings.getByLabel("Let the agent see the browser's history")).toBeDisabled()
  await expect(settings).toContainText('never changes it and never sends it anywhere')
  await settings.getByLabel("Show pages from the browser's history").check()
  await expect(settings.getByLabel("Let the agent see the browser's history")).not.toBeChecked()
  await settings.getByLabel("Show pages from the browser's history").scrollIntoViewIfNeeded()
  await sesh.page.screenshot({ path: test.info().outputPath('pages-settings.png') })
})
