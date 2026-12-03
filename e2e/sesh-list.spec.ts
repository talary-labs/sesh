import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import {
  appendMessage,
  folder,
  launchSesh,
  literal,
  test,
  expect,
  transcriptFile,
  writeConversation,
  type SeshApp,
} from './harness'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Closes a sesh from its Active entry, confirming when its conversation still runs. */
async function closeSesh(sesh: SeshApp, seshId: string): Promise<void> {
  await sesh.closeButton(seshId).click()
  const confirm = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  if (await confirm.isVisible()) await confirm.getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntry(seshId)).toHaveCount(0)
}

test('shows how to start when there is nothing on the machine yet', async ({ sesh }) => {
  const empty = sesh.list().getByRole('status')
  await expect(empty).toContainText('No seshes yet')
  await sesh.answerFolderPicker(folder(sesh.dirs, 'support'))
  await empty.getByRole('button', { name: 'Start a sesh' }).click()
  await expect(sesh.activeEntries()).toHaveCount(1)
})

test('lists conversations started outside sesh by folder, newest first, leaving out empty ones', async ({ dirs }) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  const firstApi = folder(dirs, 'one', 'api')
  const secondApi = folder(dirs, 'two', 'api')
  const services = folder(dirs, 'two', 'api', 'services')
  writeConversation(dirs, {
    id: 'refund',
    cwd: support,
    title: 'Ticket 4821 refund',
    messages: [{ text: 'refund for 4821', agoMs: 5 * MINUTE }],
  })
  writeConversation(dirs, {
    id: 'export',
    cwd: support,
    messages: [{ text: 'why does the nightly export fail', agoMs: HOUR }],
  })
  writeConversation(dirs, { id: 'notes', cwd: vault, messages: [{ text: 'add notes', agoMs: 2 * MINUTE }] })
  writeConversation(dirs, { id: 'api-1', cwd: firstApi, messages: [{ text: 'api one', agoMs: 2 * DAY }] })
  writeConversation(dirs, { id: 'api-2', cwd: secondApi, messages: [{ text: 'api two', agoMs: 3 * DAY }] })
  writeConversation(dirs, { id: 'sub', cwd: services, messages: [{ text: 'services', agoMs: 4 * DAY }] })
  writeConversation(dirs, { id: 'abandoned', cwd: support })
  writeConversation(dirs, {
    id: 'commands-only',
    cwd: support,
    extraRecords: [
      {
        type: 'user',
        cwd: support,
        timestamp: new Date().toISOString(),
        message: { role: 'user', content: '<command-name>/model</command-name>' },
      },
    ],
  })

  const sesh = await launchSesh(dirs)
  try {
    await expect.poll(() => sesh.groupNames()).toEqual([vault, support, firstApi, secondApi, services])
    const supportGroup = sesh.group(support)
    await expect(supportGroup.locator('button[aria-expanded]')).toHaveAttribute(
      'title',
      new RegExp(`^${literal(support)}`),
    )
    await expect(supportGroup.locator('button[aria-expanded]')).toContainText('support2')
    await expect(supportGroup.locator('li')).toHaveText([/Ticket 4821 refund\s*5 min ago/, /why does the nightly/])
    await expect(sesh.conversationEntry('abandoned')).toHaveCount(0)
    await expect(sesh.conversationEntry('commands-only')).toHaveCount(0)
    await expect(sesh.conversationEntry('refund')).toHaveAttribute('data-state', 'outside')

    // The same folder name in two places: each group says its own full path on hover.
    await expect(sesh.group(firstApi).locator('button[aria-expanded]')).toHaveAttribute(
      'title',
      new RegExp(literal(firstApi)),
    )
    await expect(sesh.group(secondApi).locator('button[aria-expanded]')).toHaveAttribute(
      'title',
      new RegExp(literal(secondApi)),
    )
  } finally {
    await sesh.kill()
  }
})

test('shows a new sesh at once in the Active section, marks the shown one, and keeps closed seshes closed after a restart', async ({
  sesh: first,
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const a = await first.startSesh(support)
  await expect(first.activeEntry(a)).toHaveAttribute('data-state', 'running')
  await expect(first.activeEntry(a)).toContainText('support')
  await expect(first.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  await expect(first.seshEntry(a)).toHaveAttribute('data-open', 'true')

  const b = await first.startSesh(folder(dirs, 'vault'))
  await expect(first.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await expect(first.activeEntry(a)).toHaveAttribute('aria-selected', 'false')

  await first.enter('/title Vault notes')
  await expect(first.activeEntry(b)).toContainText('Vault notes')
  await first.enter('/exit')
  await expect(first.activeEntry(b)).toHaveAttribute('data-state', 'ended')
  await closeSesh(first, a)
  await expect(first.seshEntry(a)).toHaveAttribute('data-state', 'closed')

  const sesh = await first.restart()
  try {
    await expect(sesh.seshEntry(a)).toHaveAttribute('data-state', 'closed')
    // Still open when sesh closed, so it comes back, its conversation still ended.
    await expect(sesh.activeEntry(b)).toHaveAttribute('data-state', 'ended')
    await expect(sesh.activeEntry(b)).toContainText('Vault notes')
  } finally {
    await sesh.kill()
  }
})

test('clicking an open sesh in the Active section switches to it', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'support'))
  const b = await sesh.startSesh(folder(dirs, 'vault'))
  await sesh.activeEntry(a).click()
  await expect(sesh.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  await sesh.enter('to a')
  await sesh.waitForScreen(a, 'You said: to a')
  expect(await sesh.screenText(b)).not.toContain('to a')
  await expect(sesh.activeEntries()).toHaveCount(2)
})

test('reopens a closed sesh with its latest conversation, as the same entry', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const seshId = await sesh.startSesh(support)
  await sesh.enter('/title Ticket 4821 refund')
  await sesh.enter('/clear')
  await expect.poll(() => sesh.record(seshId)?.pastConversationIds.length).toBe(1)
  await sesh.enter('second conversation')
  await sesh.waitForScreen(seshId, 'You said: second conversation')
  const latest = sesh.record(seshId)?.conversationId ?? 'missing'
  await closeSesh(sesh, seshId)

  await sesh.seshEntry(seshId).click()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntry(seshId)).toContainText('support')
  await sesh.waitForScreen(seshId, `resumed ${latest}`)
  await sesh.waitForScreen(seshId, 'earlier: second conversation')
  await sesh.enter('carrying on')
  await sesh.waitForScreen(seshId, 'You said: carrying on')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await expect(sesh.activeEntries()).toHaveCount(1)
  await expect(sesh.seshEntry(seshId)).toHaveAttribute('data-open', 'true')
  await expect(sesh.group(support).locator('li')).toHaveCount(1)
})

test('adopts a conversation started outside sesh into a sesh that is kept', async ({ dirs }) => {
  const vault = folder(dirs, 'vault')
  const file = writeConversation(dirs, {
    id: 'outside',
    cwd: vault,
    messages: [{ text: 'what is in my vault', agoMs: HOUR }],
  })
  const sesh = await launchSesh(dirs)
  try {
    await sesh.conversationEntry('outside').click()
    await expect(sesh.activeEntries()).toHaveCount(1)
    const seshId = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
    await sesh.waitForScreen(seshId, 'resumed outside')
    await sesh.waitForScreen(seshId, 'earlier: what is in my vault')
    await sesh.waitForScreen(seshId, `cwd ${vault}`)
    expect(sesh.record(seshId)).toMatchObject({ folder: vault, conversationId: 'outside', open: true })
    await expect(sesh.conversationEntry('outside')).toHaveCount(0)
    await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
    await expect(sesh.activeEntries()).toHaveCount(1)
    await expect(sesh.seshEntry(seshId)).toHaveAttribute('data-open', 'true')
    await expect(sesh.group(vault).locator('li')).toHaveCount(1)

    await sesh.enter('sent in sesh')
    await sesh.waitForScreen(seshId, 'You said: sent in sesh')
    await closeSesh(sesh, seshId)
    await expect(sesh.seshEntry(seshId)).toHaveAttribute('data-state', 'closed')
    // The conversation stays where the agent keeps it, with its whole history, ready to resume outside sesh.
    const transcript = readFileSync(file, 'utf8')
    expect(transcript).toContain('what is in my vault')
    expect(transcript).toContain('sent in sesh')
  } finally {
    await sesh.kill()
  }
})

test('asks before opening a conversation that runs outside sesh', async ({ dirs }) => {
  const vault = folder(dirs, 'vault')
  writeConversation(dirs, { id: 'busy', cwd: vault, messages: [{ text: 'still running', agoMs: MINUTE }] })
  // A live process (this test runner) holds the conversation, as a Claude Code in a plain terminal would.
  mkdirSync(path.join(dirs.claudeHome, 'sessions'), { recursive: true })
  writeFileSync(
    path.join(dirs.claudeHome, 'sessions', `${process.pid}.json`),
    JSON.stringify({ pid: process.pid, sessionId: 'busy', cwd: vault }),
  )
  const sesh = await launchSesh(dirs)
  try {
    const entry = sesh.conversationEntry('busy')
    await entry.click()
    const dialog = sesh.page.getByRole('dialog', { name: 'This conversation is in use elsewhere' })
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(sesh.activeEntries()).toHaveCount(0)
    await expect(entry).toBeVisible()
    expect(sesh.seshRecords()).toEqual([])

    await entry.click()
    await dialog.getByRole('button', { name: 'Open anyway' }).click()
    await expect(sesh.activeEntries()).toHaveCount(1)
  } finally {
    await sesh.kill()
  }
})

test('says when the folder is gone, opening nothing and keeping the entry', async ({ dirs }) => {
  const gone = path.join(dirs.work, 'disconnected')
  writeConversation(dirs, { id: 'orphan', cwd: gone, messages: [{ text: 'on a drive', agoMs: HOUR }] })
  const sesh = await launchSesh(dirs)
  try {
    await sesh.conversationEntry('orphan').click()
    const dialog = sesh.page.getByRole('dialog', { name: 'The folder cannot be opened' })
    await expect(dialog).toContainText(gone)
    await expect(dialog).toContainText('Nothing was opened.')
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(sesh.conversationEntry('orphan')).toBeVisible()
    await expect(sesh.activeEntries()).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('a sesh with nothing to resume reopens with its conversation started afresh', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const quiet = await sesh.startSesh(support)
  await closeSesh(sesh, quiet)
  await sesh.seshEntry(quiet).click()
  const quietId = sesh.record(quiet)?.conversationId ?? 'missing'
  await sesh.waitForScreen(quiet, `conversation ${quietId}`)
  expect(await sesh.screenText(quiet)).not.toContain('resumed')
  await expect(sesh.activeEntries()).toHaveCount(1)
  await expect(sesh.seshEntry(quiet)).toHaveAttribute('data-open', 'true')

  await sesh.enter('hello')
  await sesh.waitForScreen(quiet, 'You said: hello')
  await closeSesh(sesh, quiet)
  rmSync(transcriptFile(dirs, support, quietId))
  await sesh.seshEntry(quiet).click()
  await expect(sesh.activeEntry(quiet)).toHaveAttribute('aria-selected', 'true')
  await sesh.waitForScreen(quiet, '> ')
  await sesh.enter('starting over')
  await sesh.waitForScreen(quiet, 'You said: starting over')
  expect(await sesh.screenText(quiet)).not.toContain('resumed')
})

test('search narrows the folder groups, keeping them grouped, and leaves the Active section alone', async ({
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const billing = folder(dirs, 'billing-service')
  const api = folder(dirs, 'api')
  for (const id of ['invoices', 'refunds', 'tax']) {
    writeConversation(dirs, { id, cwd: billing, title: `Billing ${id}`, messages: [{ text: id, agoMs: DAY }] })
  }
  writeConversation(dirs, {
    id: 'old-refund',
    cwd: support,
    title: 'Old refund',
    messages: [{ text: 'x', agoMs: HOUR }],
  })
  const sesh = await launchSesh(dirs)
  try {
    await sesh.startSesh(support)
    await sesh.enter('/title Ticket 4821 refund')
    const ended = await sesh.startSesh(api)
    await sesh.enter('/exit')
    await expect(sesh.activeEntry(ended)).toHaveAttribute('data-state', 'ended')
    await expect(sesh.list().getByRole('button', { name: 'Running', exact: true })).toHaveCount(0)

    const search = sesh.search()
    await search.fill('refund')
    // The open sesh is searched like any other entry.
    await expect(sesh.group(support).locator('li')).toHaveText([/Ticket 4821 refund/, /Old refund/])
    await expect(sesh.group(billing).locator('li')).toHaveText([/Billing refunds/])
    await expect.poll(() => sesh.groupNames()).toEqual([support, billing])
    // The Active section is narrowed too, and each panel counts its matches.
    await expect(sesh.activeEntries()).toHaveCount(1)
    await expect(sesh.list().getByLabel('1 entry matches the search')).toBeVisible()
    await expect(sesh.list().getByLabel('3 entries match the search')).toBeVisible()

    await search.fill('BILLING')
    await expect.poll(() => sesh.groupNames()).toEqual([billing])
    await expect(sesh.group(billing).locator('li')).toHaveCount(3)

    await search.fill('zebra')
    await expect(sesh.list().getByRole('status').filter({ hasText: 'Nothing matches “zebra”' })).toBeVisible()
    await expect(sesh.activeSection().getByRole('status')).toContainText('No open sesh matches “zebra”')
    await expect(sesh.activeEntries()).toHaveCount(0)
    await search.press('Escape')
    await expect(sesh.activeEntries()).toHaveCount(2)
    await expect(search).toHaveValue('')
    // The api folder holds only an open sesh, which keeps its group.
    await expect.poll(async () => (await sesh.groupNames()).sort()).toEqual([api, billing, support].sort())

    await sesh.page.keyboard.press('Control+Shift+F')
    await expect(search).toBeFocused()
  } finally {
    await sesh.kill()
  }
})

test('collapsed groups show their counts, find search matches and stay collapsed after a restart', async ({ dirs }) => {
  const archive = folder(dirs, 'archive-repo')
  for (const id of ['one', 'two', 'three']) {
    writeConversation(dirs, { id, cwd: archive, title: `Archive ${id}`, messages: [{ text: id, agoMs: DAY }] })
  }
  const toggle = (sesh: SeshApp, dir: string) => sesh.group(dir).locator('button[aria-expanded]')
  let sesh = await launchSesh(dirs)
  try {
    await toggle(sesh, archive).click()
    await expect(toggle(sesh, archive)).toHaveAttribute('aria-expanded', 'false')
    await expect(sesh.group(archive).locator('li')).toHaveCount(0)
    await expect(toggle(sesh, archive)).toContainText('3')

    await sesh.search().fill('two')
    await expect(sesh.conversationEntry('two')).toBeVisible()
    await sesh.search().fill('')
    await expect(sesh.group(archive).locator('li')).toHaveCount(0)

    sesh = await sesh.restart()
    await expect(toggle(sesh, archive)).toHaveAttribute('aria-expanded', 'false')
    await expect(sesh.group(archive).locator('li')).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('starts a new sesh from a folder group', async ({ dirs }) => {
  const support = folder(dirs, 'support')
  const gone = path.join(dirs.work, 'deleted')
  writeConversation(dirs, { id: 'old', cwd: support, messages: [{ text: 'old work', agoMs: DAY }] })
  writeConversation(dirs, { id: 'lost', cwd: gone, messages: [{ text: 'lost work', agoMs: DAY }] })
  const sesh = await launchSesh(dirs)
  try {
    await sesh
      .group(support)
      .getByRole('button', { name: /New sesh in this folder/ })
      .click()
    await expect(sesh.activeEntries()).toHaveCount(1)
    const seshId = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
    await sesh.waitForScreen(seshId, `cwd ${support}`)
    await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
    await expect(sesh.seshEntry(seshId)).toHaveAttribute('data-open', 'true')
    await expect(sesh.conversationEntry('old')).toBeVisible()

    await sesh
      .group(gone)
      .getByRole('button', { name: /New sesh in this folder/ })
      .click()
    await expect(sesh.page.getByRole('dialog', { name: 'The folder cannot be opened' })).toContainText(gone)
    await expect(sesh.activeEntries()).toHaveCount(1)
  } finally {
    await sesh.kill()
  }
})

test('keeps itself up to date with conversations outside sesh, keeping the search', async ({ dirs }) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  const vaultFile = writeConversation(dirs, { id: 'vault', cwd: vault, messages: [{ text: 'notes', agoMs: DAY }] })
  writeConversation(dirs, { id: 'support', cwd: support, messages: [{ text: 'case', agoMs: HOUR }] })
  const sesh = await launchSesh(dirs)
  try {
    await expect.poll(() => sesh.groupNames()).toEqual([support, vault])

    appendMessage(vaultFile, vault, 'one more thing')
    await expect.poll(() => sesh.groupNames()).toEqual([vault, support])

    const search = sesh.list().getByRole('searchbox', { name: 'Search the list' })
    await search.fill('nightly')
    const research = folder(dirs, 'research')
    const file = writeConversation(dirs, {
      id: 'plain-terminal',
      cwd: research,
      messages: [{ text: 'nightly export', agoMs: 0 }],
    })
    await expect(sesh.conversationEntry('plain-terminal')).toBeVisible()
    await expect(search).toHaveValue('nightly')
    await expect.poll(() => sesh.groupNames()).toEqual([research])

    appendFileSync(file, JSON.stringify({ type: 'ai-title', aiTitle: 'Nightly export failure' }) + '\n')
    await expect(sesh.conversationEntry('plain-terminal')).toContainText('Nightly export failure')
  } finally {
    await sesh.kill()
  }
})

/** The button on the collapsed list's strip that expands it. */
function expandButton(sesh: SeshApp) {
  return sesh.list().getByRole('button', { name: /^Session list \(\d+ open\)$/ })
}

test('the list can be hidden and collapsed, both are kept after a restart, and expanding keeps it hidden', async ({
  sesh: first,
}) => {
  await first.page.keyboard.press('Control+Shift+B')
  await expect(first.search()).toHaveCount(0)
  await expect(first.activeSection()).toBeVisible()
  await first.page.keyboard.press('Control+Shift+L')
  await expect(first.activeSection()).toHaveCount(0)
  const sesh = await first.restart()
  try {
    await expect(expandButton(sesh)).toBeVisible()
    await expect(sesh.activeSection()).toHaveCount(0)
    // Expanding brings back the list as it was: hidden down to Active.
    await sesh.page.keyboard.press('Control+Shift+L')
    await expect(sesh.search()).toHaveCount(0)
    await expect(sesh.activeSection()).toBeVisible()
    await sesh.list().getByRole('button', { name: 'Show list', exact: true }).click()
    await expect(sesh.search()).toBeVisible()
    await sesh
      .list()
      .getByRole('button', { name: /^Hide the pinned folders, the search and the folder groups/ })
      .click()
    await expect(sesh.search()).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('the whole list collapses to a strip and expands again, and seshes switch and search expands it meanwhile', async ({
  sesh,
  dirs,
}) => {
  const first = await sesh.startSesh(folder(dirs, 'one'))
  const second = await sesh.startSesh(folder(dirs, 'two'))
  const wide = (await sesh.list().boundingBox())?.width ?? 0

  const collapse = sesh.list().getByRole('button', { name: /^Collapse list/ })
  await expect(collapse).toHaveAttribute('title', /\(Ctrl\+Shift\+L\)$/)
  await collapse.click()
  await expect(sesh.activeSection()).toHaveCount(0)
  await expect(expandButton(sesh)).toHaveText('Session list (2 open)')
  await expect(expandButton(sesh)).toHaveAttribute('title', 'Expand the session list (Ctrl+Shift+L)')
  // The keyboard goes to the button that undoes it, and the sesh takes the room.
  await expect(expandButton(sesh)).toBeFocused()
  expect((await sesh.list().boundingBox())?.width ?? wide).toBeLessThan(wide / 3)

  // Seshes switch with the keyboard while the list stays collapsed.
  await expect(sesh.terminal(second)).toBeVisible()
  await sesh.page.keyboard.press('Control+Tab')
  await expect(sesh.terminal(first)).toBeVisible()
  await expect(expandButton(sesh)).toBeVisible()

  await expandButton(sesh).click()
  await expect(sesh.activeEntries()).toHaveCount(2)
  await expect(collapse).toBeFocused()
  expect((await sesh.list().boundingBox())?.width).toBeCloseTo(wide, 0)

  // The search shortcut expands a collapsed list and puts the keyboard in the search box.
  await sesh.page.keyboard.press('Control+Shift+L')
  await expect(expandButton(sesh)).toHaveAttribute('aria-expanded', 'false')
  await sesh.page.keyboard.press('Control+Shift+F')
  await expect(sesh.search()).toBeFocused()
  // The shortcut from inside the list hands the keyboard to the button that undoes it, as the buttons do.
  await sesh.page.keyboard.press('Control+Shift+L')
  await expect(expandButton(sesh)).toBeFocused()
  await sesh.page.keyboard.press('Control+Shift+L')
  await expect(collapse).toBeFocused()
  await expect(collapse).toHaveAttribute('aria-expanded', 'true')
})
