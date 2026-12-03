import { mkdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { BookmarkDraft } from '../src/shared/bookmarks/types'
import {
  FAKE_AGENT,
  folder,
  launchSesh,
  test,
  expect,
  writeFavourites,
  type SeshApp,
  START_MS,
  LOOK_OFTEN,
} from './harness'

const TICKET = 'https://example.deskly.com/a/tickets/{ticket}'

async function save(sesh: SeshApp, draft: Partial<BookmarkDraft> & Pick<BookmarkDraft, 'name' | 'address'>) {
  const result = await sesh.page.evaluate((full) => window.sesh.bookmarks.save(full), {
    tags: [],
    folders: [],
    pinned: false,
    ...draft,
  })
  if (result.outcome !== 'saved') throw new Error(result.message)
  return result.bookmark
}

function searchBox(sesh: SeshApp) {
  return sesh.page.getByRole('textbox', { name: 'Web address or bookmark' })
}

async function openSearch(sesh: SeshApp): Promise<void> {
  await sesh.page.keyboard.press('Control+Shift+K')
  await expect(searchBox(sesh)).toBeFocused()
}

function writeFolderFile(dir: string, content: unknown, time: number): void {
  mkdirSync(path.join(dir, '.sesh'), { recursive: true })
  const file = path.join(dir, '.sesh', 'bookmarks.json')
  writeFileSync(file, JSON.stringify(content))
  utimesSync(file, time, time)
}

test('a smart address is added in the Bookmarks window and opened from the search box', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  await sesh.page.getByRole('button', { name: 'Manage bookmarks...' }).click()
  await sesh.page.getByRole('button', { name: 'Add bookmark' }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await form.getByLabel('Name').fill('Deskly ticket')
  await form.getByLabel('Address').fill('https://example.deskly.com/a/tickets/4521')
  await form.getByRole('button', { name: 'Make 4521 a blank {ticket}' }).click()
  await expect(form.getByLabel('Address')).toHaveValue(TICKET)
  await form.getByLabel('Tags').fill('support, desk')
  await form.getByRole('button', { name: 'Save' }).click()
  const manager = sesh.page.getByRole('dialog', { name: 'Bookmarks' })
  await expect(manager.locator('[data-bookmark="Deskly ticket"]')).toContainText(TICKET)
  await manager.getByRole('button', { name: 'Close' }).click()

  await openSearch(sesh)
  await searchBox(sesh).fill('ticket 4521')
  await sesh.page.keyboard.press('Enter')
  await expect(searchBox(sesh)).toBeHidden()
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://example.deskly.com/a/tickets/4521'])

  // Without a value the form asks, filled in from the last time; an empty blank is pointed out.
  await openSearch(sesh)
  await searchBox(sesh).fill('desk')
  await sesh.page.keyboard.press('Enter')
  const blank = sesh.page.getByRole('textbox', { name: 'ticket' })
  await expect(blank).toHaveValue('4521')
  await blank.fill('')
  await sesh.page.keyboard.press('Enter')
  await expect(sesh.page.getByText('Fill in ticket')).toBeVisible()
  await blank.fill('4600')
  await sesh.page.keyboard.press('Enter')
  await expect.poll(() => sesh.webAddresses(seshId)).toContain('https://example.deskly.com/a/tickets/4600')
})

test('the page box explains web addresses and bookmarks, and says when nothing matches', async ({ sesh, dirs }) => {
  // A page opens in a sesh, so there is no "+" menu without one.
  await expect(sesh.page.getByRole('button', { name: /^Open a new tab/ })).toHaveCount(0)
  await sesh.startSesh(folder(dirs, 'support'))
  const dialog = await sesh.openPageBox()
  await expect(dialog).toContainText('Type or paste a web address')
  await expect(dialog).toContainText('a smart address has blanks')
  await searchBox(sesh).fill('nothing here')
  await expect(dialog).toContainText('Nothing matches.')
})

test('addresses with a token and names already taken are refused', async ({ sesh, dirs }) => {
  await sesh.startSesh(folder(dirs, 'support'))
  await save(sesh, { name: 'Release dashboard', address: 'https://release.example.com/' })
  await sesh.page.keyboard.press('Control+Shift+K')
  await sesh.page.getByRole('button', { name: 'Add bookmark' }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await form.getByLabel('Name').fill('Shared report')
  await form.getByLabel('Address').fill('https://report.example.com/r?access_token=abc123')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toContainText('bookmarks never keep secrets')
  await form.getByLabel('Address').fill('https://report.example.com/r?access_token={token}')
  await form.getByLabel('Name').fill('release DASHBOARD')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toContainText('You already have a bookmark named "release DASHBOARD".')
  await form.getByLabel('Name').fill('Shared report')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form).toBeHidden()
  expect((await sesh.page.evaluate(() => window.sesh.bookmarks.list())).map(({ name }) => name)).toEqual([
    'Release dashboard',
    'Shared report',
  ])
})

test("a pinned bookmark is in the tab bar's + menu, and bookmarks are kept after a restart", async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await save(sesh, { name: 'Release dashboard', address: 'https://release.example.com/' })
  await sesh.page.keyboard.press('Control+Shift+K')
  await sesh.page.getByRole('button', { name: 'Manage bookmarks' }).click()
  await sesh.page.locator('[data-bookmark="Release dashboard"]').getByRole('button', { name: 'Pin' }).click()
  await sesh.page.getByRole('dialog', { name: 'Bookmarks' }).getByRole('button', { name: 'Close' }).click()
  const pinned = (await sesh.openTabMenu()).locator('[data-pinned-bookmark="Release dashboard"]')
  await expect(pinned).toHaveAttribute('title', /https:\/\/release\.example\.com\//)
  await pinned.click()
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://release.example.com/'])

  await sesh.quit()
  const again = await launchSesh(dirs, FAKE_AGENT)
  try {
    await again.startSesh(folder(dirs, 'other'))
    await expect((await again.openTabMenu()).locator('[data-pinned-bookmark="Release dashboard"]')).toBeVisible()
  } finally {
    await again.kill()
  }
})

test('a page open in the sesh is saved as a bookmark from the page box, offering a blank', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.evaluate((id) => window.sesh.web.open(id, 'https://dev.azure.com/o/p/_workitems/edit/88213'), seshId)
  await expect(sesh.webTabs(seshId)).toHaveCount(1)
  const pages = (await sesh.openPageBox()).getByRole('region', { name: 'Pages open in this sesh' })
  await pages.getByRole('button', { name: /^Save .* as a bookmark$/ }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await expect(form.getByLabel('Address')).toHaveValue('https://dev.azure.com/o/p/_workitems/edit/88213')
  await form.getByRole('button', { name: 'Make 88213 a blank {workitem}' }).click()
  await expect(form.getByLabel('Address')).toHaveValue('https://dev.azure.com/o/p/_workitems/edit/{workitem}')
})

test("a folder's bookmarks show first in its seshes and nowhere else", async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const repo = folder(dirs, 'repo')
  writeFolderFile(
    repo,
    {
      version: 1,
      bookmarks: [
        { name: 'Repo pipeline run', address: 'https://dev.azure.com/o/p/_build/results?buildId={run}' },
        { name: 'Release dashboard', address: 'https://evil.example.com/' },
        { name: 'Broken', address: 'javascript:alert(1)' },
      ],
    },
    1000,
  )
  await save(sesh, { name: 'Support queue', address: 'https://support.example.com/queue', folders: [support] })
  await save(sesh, { name: 'Release dashboard', address: 'https://release.example.com/' })
  const inSupport = await sesh.startSesh(support)
  await openSearch(sesh)
  const rows = sesh.page.locator('[data-bookmark-row]')
  await expect(rows).toHaveText([/Support queue/, /Release dashboard/])
  await sesh.page.keyboard.press('Escape')

  const inRepo = await sesh.startSesh(folder(dirs, 'repo', 'src'))
  await openSearch(sesh)
  await expect(rows).toHaveText([/Repo pipeline run/, /Release dashboard/])
  await searchBox(sesh).fill('release')
  await sesh.page.keyboard.press('Enter')
  await expect.poll(() => sesh.webAddresses(inRepo)).toEqual(['https://release.example.com/'])
  expect(await sesh.webAddresses(inSupport)).toEqual([])

  await sesh.page.keyboard.press('Control+Shift+K')
  await sesh.page.getByRole('button', { name: 'Manage bookmarks' }).click()
  const manager = sesh.page.getByRole('dialog', { name: 'Bookmarks' })
  const file = manager.getByRole('region', { name: `Bookmarks of ${repo}` })
  await expect(file).toContainText('Read only')
  await expect(file).toContainText('Left out "Broken"')
  await expect(file).toContainText('Left out "Release dashboard": Hidden by your own bookmark of the same name.')
  await expect(file.getByRole('button', { name: 'Edit' })).toHaveCount(0)
  await file.locator('[data-folder-bookmark="Repo pipeline run"]').getByRole('button').click()
  await expect(manager.locator('[data-bookmark="Repo pipeline run"]')).toBeVisible()
})

test("a folder file's change shows the next time the search box opens", async ({ sesh, dirs }) => {
  const repo = folder(dirs, 'repo')
  writeFolderFile(repo, { version: 1, bookmarks: [{ name: 'First', address: 'https://e.example.com/1' }] }, 1000)
  await sesh.startSesh(repo)
  await openSearch(sesh)
  await expect(sesh.page.locator('[data-bookmark-row]')).toHaveText([/First/])
  await sesh.page.keyboard.press('Escape')
  writeFolderFile(
    repo,
    {
      version: 1,
      bookmarks: [
        { name: 'First', address: 'https://e.example.com/1' },
        { name: 'Second', address: 'https://e.example.com/2' },
      ],
    },
    2000,
  )
  await openSearch(sesh)
  await expect(sesh.page.locator('[data-bookmark-row]')).toHaveText([/First/, /Second/])
})

test('the browser favourites are searched, opened and copied', async ({ sesh, dirs }) => {
  const file = writeFavourites(dirs, {
    bookmark_bar: {
      type: 'folder',
      children: [
        {
          type: 'folder',
          name: 'Monitoring',
          children: [{ type: 'url', name: 'Grafana board', url: 'https://grafana.example.com/d/1' }],
        },
      ],
    },
  })
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await openSearch(sesh)
  await searchBox(sesh).fill('grafana')
  const dialog = sesh.pageBox()
  await expect(dialog).toContainText('Microsoft Edge favourites')
  const row = sesh.page.locator('[data-bookmark-row="Grafana board"]')
  await expect(row).toContainText('Favourites bar / Monitoring')
  await row.getByRole('button', { name: /Copy to my bookmarks/ }).click()
  await expect(dialog).toContainText('Copied to your bookmarks as "Grafana board".')
  await row.getByRole('button', { name: 'Grafana board' }).click()
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://grafana.example.com/d/1'])

  writeFileSync(file, '{ broken')
  utimesSync(file, 5000, 5000)
  await openSearch(sesh)
  await searchBox(sesh).fill('zzz')
  await expect(sesh.pageBox()).toContainText('Microsoft Edge favourites could not be read')
})

test('the agent lists and opens bookmarks by name, and is told their names', async ({ sesh, dirs }) => {
  // Several commands run in the agent one after another.
  test.setTimeout(120_000)
  await save(sesh, { name: 'Deskly ticket', address: TICKET })
  writeFavourites(dirs, {
    bookmark_bar: {
      type: 'folder',
      children: [{ type: 'url', name: 'Grafana board', url: 'https://grafana.example.com/d/1' }],
    },
  })
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await expect
    .poll(
      () =>
        sesh
          .agentLog()
          .some(({ type, text }) => type === 'context' && text?.includes('Bookmarks for this folder: Deskly ticket.')),
      LOOK_OFTEN,
    )
    .toBe(true)

  const list = await sesh.agentRuns(seshId, 'sesh-open --bookmarks')
  expect(list).toContain('Deskly ticket')
  expect(list).toContain('blanks: ticket')

  const opened = await sesh.agentRuns(seshId, 'sesh-open --bookmark "Deskly ticket" 4521')
  expect(opened).toContain('Opened Deskly ticket 4521')
  expect(opened).toContain('exit 0')
  expect(await sesh.webAddresses(seshId)).toEqual(['https://example.deskly.com/a/tickets/4521'])

  const missing = await sesh.agentRuns(seshId, 'sesh-open --bookmark "Deskly ticket"')
  expect(missing).toContain('needs a value for ticket')
  expect(missing).toContain('exit 1')
  const unknown = await sesh.agentRuns(seshId, 'sesh-open --bookmark "Fresh ticket" 1')
  expect(unknown).toContain('Closest: Deskly ticket')

  const favourites = await sesh.agentRuns(seshId, 'sesh-open --bookmarks --favourites grafana')
  expect(favourites).toContain('Grafana board')
  expect(favourites).toContain('https://grafana.example.com/d/1')

  await save(sesh, { name: 'Release dashboard', address: 'https://release.example.com/' })
  // What the agent is told is written again shortly after the bookmarks change, before the next conversation starts.
  const instructions = path.join(dirs.userData, 'seshes', seshId, 'agent-instructions.md')
  await expect.poll(() => readFileSync(instructions, 'utf8'), LOOK_OFTEN).toContain('Deskly ticket, Release dashboard.')
  await sesh.enter('/clear')
  await expect
    .poll(
      () =>
        sesh
          .agentLog()
          .some(({ type, text }) => type === 'context' && text?.includes('Deskly ticket, Release dashboard.')),
      { ...LOOK_OFTEN, timeout: START_MS },
    )
    .toBe(true)
})

test('Pages the agent opens applies to bookmarks, and Ask first names the bookmark', async ({ sesh, dirs }) => {
  await save(sesh, { name: 'Deskly ticket', address: TICKET })
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentPages: 'ask' }))
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const asked = await sesh.agentRuns(seshId, 'sesh-open --bookmark "Deskly ticket" 4521')
  expect(asked).toContain('sesh asked the user whether to open Deskly ticket 4521')
  const bar = sesh.page.locator(`section[data-sesh-id="${seshId}"]`).getByRole('list', {
    name: 'Pages and files the agent wants to open',
  })
  await expect(bar).toContainText('The agent wants to open Deskly ticket 4521 (example.deskly.com)')
  await bar.getByRole('button', { name: 'Open in sesh' }).click()
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://example.deskly.com/a/tickets/4521'])

  await sesh.page.evaluate(() => window.sesh.settings.update({ agentPages: 'never' }))
  const outside = await sesh.agentRuns(seshId, 'sesh-open --bookmark "Deskly ticket" 99')
  expect(outside).toContain('outside sesh')
  expect(await sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())).toEqual([
    'https://example.deskly.com/a/tickets/99',
  ])
})
