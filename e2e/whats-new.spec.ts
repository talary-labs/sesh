import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'
import { RELEASE_NOTES_DIR, expect, launchSesh, test, type SeshApp } from './harness'

interface IndexFile {
  releases: { version: string; features: { type: string; title: string; file: string }[] }[]
}

/** The entries the repo's release notes list, newest first, as the dialog goes through them. */
function features(): { version: string; type: string; title: string; key: string }[] {
  const index = JSON.parse(readFileSync(path.join(RELEASE_NOTES_DIR, 'index.json'), 'utf8')) as IndexFile
  return index.releases.flatMap(({ version, features: listed }) =>
    listed.map(({ type, title, file }) => ({ version, type, title, key: `${version}/${file}` })),
  )
}

function helpButton(sesh: SeshApp) {
  return sesh.header().getByRole('button', { name: 'Help', exact: true })
}

function dialog(page: Page) {
  return page.getByRole('dialog', { name: "What's new" })
}

function entry(page: Page, key: string) {
  return dialog(page).locator(`[data-note="${key}"]`)
}

/** Opens What's new from the top of the Help dialog. */
async function openWhatsNew(sesh: SeshApp): Promise<void> {
  await helpButton(sesh).click()
  await sesh.page
    .getByRole('dialog', { name: 'Help and keyboard shortcuts' })
    .getByRole('button', { name: "What's new" })
    .click()
  await expect(dialog(sesh.page)).toBeVisible()
}

/** Waits until the chosen feature's page shows, with every picture of it loaded. */
async function pageShown(page: Page, key: string): Promise<void> {
  await expect(dialog(page).locator('[data-whats-new-page]')).toHaveAttribute('data-whats-new-page', key)
  await expect
    .poll(() =>
      dialog(page)
        .locator('[data-whats-new-page] img')
        .evaluateAll((pictures) => pictures.every((picture) => (picture as HTMLImageElement).naturalWidth > 0)),
    )
    .toBe(true)
}

test('What’s new opens from Help on the newest feature, goes through the features and shows a picture large', async ({
  sesh,
}) => {
  const all = features()
  const [newest, second] = all
  if (!newest || !second) throw new Error('the repo has fewer than two release notes')
  await sesh.setWindowWidth(1400)

  // A dot on Help, and on What's new in it, until What's new was opened.
  await expect(helpButton(sesh)).toHaveAttribute('data-whats-new', 'true')
  await expect(helpButton(sesh)).toHaveAttribute('title', /sesh was updated: What's new, at the top of Help/)
  await helpButton(sesh).click()
  const help = sesh.page.getByRole('dialog', { name: 'Help and keyboard shortcuts' })
  const button = help.getByRole('button', { name: "What's new" })
  await expect(button).toHaveAttribute('data-whats-new-button', 'true')
  await expect(button).toHaveAttribute('title', /What changed in sesh, release by release, shown in pictures/)
  await sesh.page.screenshot({ path: test.info().outputPath('help-with-whats-new.png') })
  await button.click()

  // The list by release, newest first, and the newest feature's page with its pictures.
  const whatsNew = dialog(sesh.page)
  await expect(whatsNew.locator('[data-whats-new]')).toHaveAttribute('data-whats-new', 'shown')
  await expect(whatsNew.locator('[data-note]')).toHaveCount(all.length)
  expect(await whatsNew.locator('[data-note]').evaluateAll((items) => items.map((item) => item.dataset.note))).toEqual(
    all.map(({ key }) => key),
  )
  await expect(entry(sesh.page, newest.key)).toHaveAttribute('aria-current', 'true')
  await expect(entry(sesh.page, second.key)).toHaveAttribute('data-new', 'true')
  // Every entry starts with its type, in words, and its tooltip says what the type means.
  await expect(whatsNew.locator('[data-note] [data-note-type]')).toHaveText(all.map(({ type }) => type))
  for (const type of ['Feature', 'Improvement', 'Fix']) expect(all.some((one) => one.type === type)).toBe(true)
  await expect(entry(sesh.page, newest.key)).toHaveText(new RegExp(`^${newest.type}${newest.title}`))
  await expect(entry(sesh.page, newest.key)).toHaveAttribute('title', new RegExp(`^${newest.type}, `))
  await pageShown(sesh.page, newest.key)
  await expect(whatsNew.locator('[data-whats-new-page] h1')).toBeVisible()
  await expect(whatsNew.locator('[data-whats-new-page] h1 [data-note-type]')).toHaveText(newest.type)
  await expect(whatsNew.locator('[data-whats-new-position]')).toHaveText(`1 of ${all.length}`)
  await sesh.page.screenshot({ path: test.info().outputPath('whats-new.png') })

  // Next and Previous, by button and by arrow key, and a click in the list.
  const next = whatsNew.getByRole('button', { name: 'Next', exact: true })
  await expect(next).toHaveAttribute('title', 'Show the next note in the list (Right arrow)')
  await next.click()
  await expect(entry(sesh.page, second.key)).toHaveAttribute('aria-current', 'true')
  await pageShown(sesh.page, second.key)
  await sesh.page.keyboard.press('ArrowLeft')
  await expect(entry(sesh.page, newest.key)).toHaveAttribute('aria-current', 'true')
  await sesh.page.keyboard.press('ArrowLeft')
  const last = all.at(-1) ?? newest
  await expect(entry(sesh.page, last.key)).toHaveAttribute('aria-current', 'true')
  await whatsNew.getByRole('button', { name: 'Previous', exact: true }).click()
  // A fix has a short note, with its type beside the title and no picture.
  const fix = all.find(({ key }) => key.endsWith('/background-process-closes-cleanly.md'))
  if (!fix) throw new Error('the repo has no note of that fix')
  await entry(sesh.page, fix.key).click()
  await pageShown(sesh.page, fix.key)
  await expect(whatsNew.locator('[data-whats-new-page] h1 [data-note-type]')).toHaveText('Fix')
  await expect(whatsNew.locator('[data-whats-new-page] article')).toContainText('This is fixed.')
  await expect(whatsNew.locator('[data-whats-new-page] img')).toHaveCount(0)
  await sesh.page.screenshot({ path: test.info().outputPath('whats-new-a-fix.png') })
  const withPicture = all.find(({ key }) => key.endsWith('/split-view.md')) ?? second
  await entry(sesh.page, withPicture.key).click()
  await pageShown(sesh.page, withPicture.key)
  await sesh.page.screenshot({ path: test.info().outputPath('whats-new-split-view.png') })

  // A picture has its description, and a click shows it large; Esc makes it small again, then closes the dialog.
  const picture = whatsNew.locator('[data-whats-new-page] img').first()
  expect((await picture.getAttribute('alt'))?.length ?? 0).toBeGreaterThan(10)
  await picture.click()
  await expect(whatsNew.locator('[data-whats-new-large]')).toBeVisible()
  await sesh.page.screenshot({ path: test.info().outputPath('whats-new-picture-large.png') })
  await sesh.page.keyboard.press('Escape')
  await expect(whatsNew.locator('[data-whats-new-large]')).toHaveCount(0)
  await expect(whatsNew).toBeVisible()
  await sesh.page.keyboard.press('Escape')
  await expect(whatsNew).toHaveCount(0)

  // Opened once, the dot is gone, and what was looked at is no longer marked as new.
  await expect(helpButton(sesh)).toHaveAttribute('data-whats-new', 'false')
  await openWhatsNew(sesh)
  await expect(entry(sesh.page, newest.key)).toHaveAttribute('data-new', 'false')
  await expect(entry(sesh.page, withPicture.key)).toHaveAttribute('data-new', 'false')
})

test('What’s new shows only what the installed version has, marks an update, and opens from its copy with no connection', async ({
  dirs,
}) => {
  const all = features()
  const older = all.filter(({ version }) => Number(version.split('.')[2]) <= 30)
  const first = await launchSesh(dirs, undefined, { SESH_FAKE_VERSION: '1.0.30' })
  await openWhatsNew(first)
  await expect(dialog(first.page).locator('[data-note]')).toHaveCount(older.length)
  await expect(dialog(first.page).locator('[data-note^="1.0.31/"]')).toHaveCount(0)
  const shown = older.find(({ version }) => version === '1.0.30')?.key ?? ''
  await pageShown(first.page, shown)
  await first.page.keyboard.press('Escape')
  await expect(helpButton(first)).toHaveAttribute('data-whats-new', 'false')
  await first.quit()

  // After an update, with no connection: the dot is back, and the copy sesh kept opens, on the newest feature not seen.
  const nowhere = path.join(dirs.root, 'no-notes')
  mkdirSync(nowhere)
  const updated = await launchSesh(dirs, undefined, { SESH_FAKE_VERSION: '1.0.31', SESH_RELEASE_NOTES_DIR: nowhere })
  await expect(helpButton(updated)).toHaveAttribute('data-whats-new', 'true')
  await openWhatsNew(updated)
  const whatsNew = dialog(updated.page)
  await expect(whatsNew.getByRole('status')).toContainText('This is the copy sesh kept')
  const added = all.find(({ version }) => version === '1.0.31')
  await expect(entry(updated.page, added?.key ?? '')).toHaveAttribute('aria-current', 'true')
  await expect(whatsNew.locator('[data-note^="1.0.32/"]')).toHaveCount(0)
  // Its page was never loaded, so sesh says so; the page looked at before is in the copy, with its pictures.
  await expect(whatsNew.locator('[data-whats-new-page]')).toContainText('This page could not be loaded')
  await entry(updated.page, shown).click()
  await pageShown(updated.page, shown)
  await expect(whatsNew.locator('[data-whats-new-page] h1')).toBeVisible()
})

test('What’s new says so when the notes cannot be loaded and there is no copy, and gives the link', async ({
  dirs,
}) => {
  const nowhere = path.join(dirs.root, 'no-notes')
  mkdirSync(nowhere)
  const sesh = await launchSesh(dirs, undefined, { SESH_RELEASE_NOTES_DIR: nowhere })
  await openWhatsNew(sesh)
  const whatsNew = dialog(sesh.page)
  await expect(whatsNew.locator('[data-whats-new]')).toHaveAttribute('data-whats-new', 'unavailable')
  await expect(whatsNew).toContainText('The release notes could not be loaded, and sesh has no copy of them yet')
  await sesh.page.screenshot({ path: test.info().outputPath('whats-new-not-available.png') })
  await whatsNew.getByRole('button', { name: 'Open the release notes on GitHub' }).click()
  await expect
    .poll(() => sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside()))
    .toEqual(['https://github.com/talary-labs/sesh/tree/main/docs/release-notes'])
  // Nothing was shown, so the dot stays.
  await sesh.page.keyboard.press('Escape')
  await expect(helpButton(sesh)).toHaveAttribute('data-whats-new', 'true')
})
