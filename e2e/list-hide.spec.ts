import type { Locator } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { cssString, expect, folder, launchSesh, test, writeConversation, type SeshApp, type TestDirs } from './harness'

const HOUR = 60 * 60_000

function foldersSection(sesh: SeshApp) {
  return sesh.list().locator('section[aria-labelledby="folders-heading"]')
}

function hiddenSection(sesh: SeshApp) {
  return sesh.list().locator('section[aria-labelledby="hidden-heading"]')
}

/** The Hidden title at the bottom of Conversations, which expands and collapses the Hidden section. */
function hiddenToggle(sesh: SeshApp) {
  return hiddenSection(sesh).locator('h2 button')
}

/** The number beside the Hidden title. */
function hiddenCount(sesh: SeshApp) {
  return hiddenToggle(sesh).locator('span')
}

/** The folder groups inside the Hidden section. */
function hiddenGroups(sesh: SeshApp) {
  return hiddenSection(sesh).locator('section[data-folder]')
}

async function expandHidden(sesh: SeshApp): Promise<void> {
  if ((await hiddenToggle(sesh).getAttribute('aria-expanded')) !== 'true') await hiddenToggle(sesh).click()
  await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'true')
}

/** A folder's group inside one section of the list. */
function groupIn(section: Locator, dir: string) {
  return section.locator(`section[data-folder=${cssString(dir)}]`)
}

/** Writes two conversations in "support" and three in "archive-repo". */
function writeFixtures(dirs: TestDirs): { support: string; archive: string } {
  const support = folder(dirs, 'support')
  const archive = folder(dirs, 'archive-repo')
  writeConversation(dirs, {
    id: 'refund',
    cwd: support,
    title: 'Ticket 4821 refund',
    messages: [{ text: 'refund for 4821', agoMs: HOUR }],
  })
  writeConversation(dirs, { id: 'export', cwd: support, messages: [{ text: 'nightly export', agoMs: 2 * HOUR }] })
  for (const id of ['one', 'two', 'three']) {
    writeConversation(dirs, { id, cwd: archive, title: `Archive ${id}`, messages: [{ text: id, agoMs: 3 * HOUR }] })
  }
  return { support, archive }
}

test('folder groups show a folder icon, and a worktree icon with hover text for a git worktree', async ({ dirs }) => {
  const repo = folder(dirs, 'repo')
  mkdirSync(path.join(repo, '.git', 'worktrees', 'repo-feature'), { recursive: true })
  const worktree = folder(dirs, 'repo-feature')
  writeFileSync(path.join(worktree, '.git'), `gitdir: ${path.join(repo, '.git', 'worktrees', 'repo-feature')}\n`)
  writeConversation(dirs, { id: 'main', cwd: repo, messages: [{ text: 'on main', agoMs: HOUR }] })
  writeConversation(dirs, { id: 'feature', cwd: worktree, messages: [{ text: 'on a branch', agoMs: HOUR }] })
  const sesh = await launchSesh(dirs)
  try {
    const repoToggle = sesh.group(repo).locator('button[aria-expanded]')
    const treeToggle = sesh.group(worktree).locator('button[aria-expanded]')
    await expect(repoToggle.getByLabel('Folder', { exact: true })).toBeVisible()
    await expect(repoToggle.getByLabel('Git worktree', { exact: true })).toHaveCount(0)
    await expect(treeToggle.getByLabel('Git worktree', { exact: true })).toBeVisible()
    await expect(treeToggle).toHaveAttribute('title', /A git worktree/)
    await expect(repoToggle).not.toHaveAttribute('title', /A git worktree/)
  } finally {
    await sesh.kill()
  }
})

test('the list has Active and Conversations titles, and Hidden below the folders even before anything is hidden', async ({
  dirs,
}) => {
  const { support } = writeFixtures(dirs)
  const sesh = await launchSesh(dirs)
  try {
    await expect(sesh.list().getByRole('heading', { name: /^Active/ })).toBeVisible()
    await expect(sesh.list().getByRole('heading', { name: 'Conversations', exact: true })).toBeVisible()
    await expect(sesh.list().getByRole('heading', { name: /^Hidden/ })).toBeVisible()
    await expect(hiddenCount(sesh)).toHaveText('0')
    await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'false')
    await expect(hiddenToggle(sesh)).toHaveAttribute('title', /Click to expand it. Right-click an entry or folder/)

    await sesh.pickFromMenu(sesh.conversationEntry('export'), 'Hide')
    await expect(hiddenCount(sesh)).toHaveText('1')
    const sectionsInOrder = await sesh
      .list()
      .locator('section[aria-labelledby]')
      .evaluateAll((sections) => sections.map((s) => s.getAttribute('aria-labelledby')))
    expect(sectionsInOrder).toEqual(['active-seshes-heading', 'folders-heading', 'hidden-heading'])
    await expect(groupIn(foldersSection(sesh), support)).toBeVisible()
  } finally {
    await sesh.kill()
  }
})

test('hides one entry and unhides it with a right-click', async ({ dirs }) => {
  const { support } = writeFixtures(dirs)
  const sesh = await launchSesh(dirs)
  try {
    await expect(sesh.conversationEntry('refund')).toHaveAttribute('title', /Right-click for more/)
    await sesh.pickFromMenu(sesh.conversationEntry('export'), 'Hide')
    await expect(groupIn(foldersSection(sesh), support).locator('li')).toHaveText([/Ticket 4821 refund/])
    // Collapsed out of the box: only the count says something was hidden.
    await expect(hiddenCount(sesh)).toHaveText('1')
    await expect(hiddenGroups(sesh)).toHaveCount(0)
    await expandHidden(sesh)
    await expect(groupIn(hiddenSection(sesh), support).locator('li')).toHaveText([/nightly export/])

    await sesh.pickFromMenu(sesh.conversationEntry('export'), 'Unhide')
    await expect(groupIn(foldersSection(sesh), support).locator('li')).toHaveCount(2)
    await expect(hiddenGroups(sesh)).toHaveCount(0)
    await expect(hiddenCount(sesh)).toHaveText('0')
    await expect(hiddenSection(sesh).getByRole('status')).toContainText(
      'Right-click an entry or a folder and pick Hide',
    )
  } finally {
    await sesh.kill()
  }
})

test('hides a folder group with all its entries, keeps it hidden after a restart, and unhides it', async ({ dirs }) => {
  const { support, archive } = writeFixtures(dirs)
  let sesh = await launchSesh(dirs)
  try {
    const header = (section: Locator) => groupIn(section, archive).locator('button[aria-expanded]')
    await expect(header(foldersSection(sesh))).toHaveAttribute('title', /Right-click for more/)
    await sesh.pickFromMenu(header(foldersSection(sesh)), 'Hide')
    await expect(groupIn(foldersSection(sesh), archive)).toHaveCount(0)
    await expandHidden(sesh)
    await expect(groupIn(hiddenSection(sesh), archive).locator('li')).toHaveCount(3)
    await expect(groupIn(foldersSection(sesh), support)).toBeVisible()

    // A new conversation in a hidden folder stays hidden.
    writeConversation(dirs, { id: 'four', cwd: archive, title: 'Archive four', messages: [{ text: 'x', agoMs: 0 }] })
    await expect(groupIn(hiddenSection(sesh), archive).locator('li')).toHaveCount(4)
    await expect(groupIn(foldersSection(sesh), archive)).toHaveCount(0)

    await sesh.quit()
    sesh = await launchSesh(dirs)
    await expect(groupIn(hiddenSection(sesh), archive).locator('li')).toHaveCount(4)
    await expect(groupIn(foldersSection(sesh), archive)).toHaveCount(0)

    await sesh.pickFromMenu(header(hiddenSection(sesh)), 'Unhide')
    await expect(groupIn(foldersSection(sesh), archive).locator('li')).toHaveCount(4)
    await expect(hiddenGroups(sesh)).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('the menu opens from the keyboard, with the menu key or Shift+F10, and is used with arrows and Enter', async ({
  dirs,
}) => {
  const { support, archive } = writeFixtures(dirs)
  const sesh = await launchSesh(dirs)
  try {
    await expandHidden(sesh)
    const menu = sesh.page.getByRole('menu')
    const entry = sesh.conversationEntry('export')
    await entry.focus()
    await sesh.page.keyboard.press('ContextMenu')
    await expect(menu.getByRole('menuitem', { name: 'Hide', exact: true })).toBeFocused()
    await sesh.page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
    await expect(entry).toBeFocused()

    await sesh.page.keyboard.press('Shift+F10')
    await expect(menu.getByRole('menuitem', { name: 'Hide', exact: true })).toBeFocused()
    await sesh.page.keyboard.press('Enter')
    await expect(groupIn(hiddenSection(sesh), support).locator('li')).toHaveText([/nightly export/])
    // The keyboard stays in the list, on the next row or folder, so the user can carry on.
    const header = groupIn(foldersSection(sesh), archive).locator('button[aria-expanded]')
    await expect(header).toBeFocused()

    await header.focus()
    await sesh.page.keyboard.press('Shift+F10')
    // A folder's menu starts with Pin folder, then Hide.
    await expect(menu.getByRole('menuitem', { name: 'Pin folder' })).toBeFocused()
    await sesh.page.keyboard.press('ArrowDown')
    await sesh.page.keyboard.press('ArrowDown')
    await expect(menu.getByRole('menuitem', { name: 'Start a sesh here' })).toBeFocused()
    await sesh.page.keyboard.press('ArrowUp')
    await expect(menu.getByRole('menuitem', { name: 'Hide', exact: true })).toBeFocused()
    await sesh.page.keyboard.press('Enter')
    await expect(groupIn(hiddenSection(sesh), archive).locator('li')).toHaveCount(3)
    // The last folder went, so the keyboard goes back up to the row before it.
    await expect(sesh.conversationEntry('refund')).toBeFocused()
  } finally {
    await sesh.kill()
  }
})

test('"Start a sesh here" on a folder group starts a sesh in that folder', async ({ dirs }) => {
  const { support } = writeFixtures(dirs)
  const sesh = await launchSesh(dirs)
  try {
    await sesh.pickFromMenu(
      groupIn(foldersSection(sesh), support).locator('button[aria-expanded]'),
      'Start a sesh here',
    )
    await expect(sesh.activeEntries()).toHaveCount(1)
    const seshId = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
    await sesh.waitForScreen(seshId, `cwd ${support}`)
  } finally {
    await sesh.kill()
  }
})

test('a hidden sesh shows in Active while open, staying in Hidden marked as open', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const seshId = await sesh.startSesh(support)
  await sesh.enter('hello')
  await sesh.waitForScreen(seshId, 'You said: hello')
  await sesh.closeButton(seshId).click()
  const confirm = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  if (await confirm.isVisible()) await confirm.getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntry(seshId)).toHaveCount(0)

  await sesh.pickFromMenu(sesh.seshEntry(seshId), 'Hide')
  await expandHidden(sesh)
  const hiddenEntry = hiddenSection(sesh).locator(`button[data-sesh-id="${seshId}"]`)
  await hiddenEntry.click()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
  await expect(hiddenEntry).toHaveAttribute('data-open', 'true')
  await expect(foldersSection(sesh).locator(`button[data-sesh-id="${seshId}"]`)).toHaveCount(0)

  await sesh.closeButton(seshId).click()
  if (await confirm.isVisible()) await confirm.getByRole('button', { name: 'Close sesh' }).click()
  await expect(hiddenEntry).toHaveAttribute('data-open', 'false')
  await expect(foldersSection(sesh).locator(`button[data-sesh-id="${seshId}"]`)).toHaveCount(0)
})

test('search narrows the Hidden section too, counts its matches and points at it when only hidden entries match', async ({
  dirs,
}) => {
  const { support, archive } = writeFixtures(dirs)
  const sesh = await launchSesh(dirs)
  try {
    await sesh.pickFromMenu(sesh.conversationEntry('refund'), 'Hide')
    await sesh.pickFromMenu(groupIn(foldersSection(sesh), archive).locator('button[aria-expanded]'), 'Hide')
    await expect(hiddenCount(sesh)).toHaveText('4')
    await sesh.search().fill('refund')
    await expect(hiddenCount(sesh)).toHaveText('1')
    const status = foldersSection(sesh).getByRole('status')
    await expect(status).toContainText('Only hidden entries match')
    await expect(status).toContainText('under the Hidden title below')
    await status.getByRole('button', { name: 'Show hidden matches' }).click()
    await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'true')
    await expect(groupIn(hiddenSection(sesh), support).locator('li')).toHaveText([/Ticket 4821 refund/])
    await expect(status.getByRole('button', { name: 'Show hidden matches' })).toHaveCount(0)

    await sesh.search().fill('nightly')
    await expect(hiddenCount(sesh)).toHaveText('0')
    await expect(hiddenGroups(sesh)).toHaveCount(0)
    await expect(hiddenSection(sesh).getByRole('status')).toHaveText('No hidden entries match “nightly”.')
    await expect(groupIn(foldersSection(sesh), support).locator('li')).toHaveText([/nightly export/])
    await sesh.search().fill('')
    await expect(hiddenCount(sesh)).toHaveText('4')
  } finally {
    await sesh.kill()
  }
})

/** The height of the Hidden section, its title and its groups. */
async function hiddenHeight(sesh: SeshApp): Promise<number> {
  return (await hiddenSection(sesh).boundingBox())?.height ?? 0
}

/** How far the Hidden section's height is from `expected`; the two parts' shares round to whole pixels. */
async function hiddenHeightOff(sesh: SeshApp, expected: number): Promise<number> {
  return Math.abs((await hiddenHeight(sesh)) - expected)
}

test('the Hidden title stays in view below many folders, expands, shares the height by its bar and keeps it after a restart', async ({
  dirs,
}) => {
  for (let index = 0; index < 30; index++) {
    const cwd = folder(dirs, `project-${String(index).padStart(2, '0')}`)
    writeConversation(dirs, { id: `c${index}`, cwd, messages: [{ text: `work ${index}`, agoMs: HOUR + index }] })
  }
  let sesh = await launchSesh(dirs)
  try {
    await expect(sesh.conversationEntry('c0')).toBeVisible()
    const foldersPart = sesh.list().locator('[data-part="folders"]')
    // More folders than fit, yet the Hidden title is in view without scrolling, and stays put while the folders scroll.
    expect(await foldersPart.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
    await expect(hiddenToggle(sesh)).toBeInViewport()
    const before = await hiddenToggle(sesh).boundingBox()
    await foldersPart.evaluate((element) => (element.scrollTop = element.scrollHeight))
    expect(await hiddenToggle(sesh).boundingBox()).toEqual(before)

    // Enter on the title expands it; with nothing hidden it says how to hide.
    await hiddenToggle(sesh).focus()
    await sesh.page.keyboard.press('Enter')
    await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'true')
    await expect(hiddenSection(sesh).getByRole('status')).toContainText('pick Hide to move it here')
    await sesh.pickFromMenu(sesh.conversationEntry('c0'), 'Hide')
    await expect(hiddenSection(sesh).locator('button[data-conversation-id="c0"]')).toBeVisible()

    // The bar: the up arrow gives Hidden more height, dragging it down gives Hidden less.
    const bar = sesh.list().getByRole('separator', { name: 'Resize Conversations and Hidden' })
    await expect(bar).toHaveAttribute('title', /Drag to share the height between the folder groups and Hidden/)
    const start = await hiddenHeight(sesh)
    await bar.focus()
    await sesh.page.keyboard.press('ArrowUp')
    await sesh.page.keyboard.press('ArrowUp')
    await expect.poll(() => hiddenHeightOff(sesh, start + 32)).toBeLessThan(2)
    const box = await bar.boundingBox()
    if (!box) throw new Error('no bar between Conversations and Hidden')
    await sesh.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await sesh.page.mouse.down()
    await sesh.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 20, { steps: 3 })
    await sesh.page.mouse.up()
    await expect.poll(() => hiddenHeightOff(sesh, start + 12)).toBeLessThan(2)
    const settled = await hiddenHeight(sesh)

    sesh = await sesh.restart()
    await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'true')
    await expect(hiddenSection(sesh).locator('button[data-conversation-id="c0"]')).toBeVisible()
    await expect.poll(() => hiddenHeightOff(sesh, settled)).toBeLessThan(2)

    // A click collapses it to its title, still at the bottom of Conversations.
    await hiddenToggle(sesh).click()
    await expect(hiddenToggle(sesh)).toHaveAttribute('aria-expanded', 'false')
    await expect(hiddenGroups(sesh)).toHaveCount(0)
    await expect(sesh.list().getByRole('separator', { name: 'Resize Conversations and Hidden' })).toHaveCount(0)
    await expect(hiddenToggle(sesh)).toBeInViewport()
  } finally {
    await sesh.kill()
  }
})

test('the Hidden title is at the bottom of Conversations when Conversations is a tab, and goes with the list', async ({
  sesh,
}) => {
  await sesh.list().locator('h2[data-panel-title="folders"]').click({ button: 'right' })
  await sesh.page.getByRole('menu').getByRole('menuitem', { name: 'Make a tab with the panel above' }).click()
  await sesh.list().getByRole('tab', { name: 'Pinned' }).click()
  await expect(hiddenSection(sesh)).toHaveCount(0)
  await sesh.list().getByRole('tab', { name: 'Conversations' }).click()
  await expect(hiddenToggle(sesh)).toBeInViewport()
  const folders = await sesh.list().locator('[data-panel="folders"]').boundingBox()
  const title = await hiddenToggle(sesh).boundingBox()
  if (!folders || !title) throw new Error('no Conversations panel or Hidden title')
  expect(title.y + title.height).toBeCloseTo(folders.y + folders.height, 0)

  await sesh.page.keyboard.press('Control+Shift+B')
  await expect(hiddenSection(sesh)).toHaveCount(0)
})
