import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { agentNeverRan, folder, launchSesh, test, expect } from './harness'

test('shows how to start a sesh when none is open, with no Node access in the page', async ({ sesh }) => {
  await expect(sesh.page.getByRole('heading', { name: 'Start a sesh' })).toBeVisible()
  await expect(sesh.page.getByRole('button', { name: 'Start a sesh in a folder' })).toBeVisible()
  const globals = await sesh.page.evaluate(() => ({
    require: typeof (window as unknown as { require?: unknown }).require,
    process: typeof (window as unknown as { process?: unknown }).process,
    sesh: typeof window.sesh,
  }))
  expect(globals).toEqual({ require: 'undefined', process: 'undefined', sesh: 'object' })
})

test('cancelling the folder choice starts nothing', async ({ sesh }) => {
  await sesh.answerFolderPicker(null)
  await sesh.page.getByRole('button', { name: 'Start a sesh in a folder' }).click()
  await expect.poll(() => sesh.folderPickerAnswers()).toBe(1)
  await expect(sesh.activeEntries()).toHaveCount(0)
  expect(sesh.seshRecords()).toEqual([])
})

test('starts a sesh in a plain folder, knowing its conversation before the first message', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const seshId = await sesh.startSesh(support)

  await expect(sesh.activeEntry(seshId)).toHaveText('support')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('title', new RegExp(support.replace(/[/\\]/g, '.')))
  const record = sesh.record(seshId)
  expect(record).toMatchObject({ folder: support, open: true, pastConversationIds: [] })
  const screen = await sesh.screenText(seshId)
  expect(screen).toContain(`conversation ${record?.conversationId ?? 'missing'}`)
  expect(screen).toContain(`cwd ${support}`)

  await sesh.enter('hello there')
  await sesh.waitForScreen(seshId, 'You said: hello there')
})

test('runs in a subfolder of a repo, not the repo top', async ({ sesh, dirs }) => {
  folder(dirs, 'repo', '.git')
  const sub = folder(dirs, 'repo', 'services', 'api')
  const seshId = await sesh.startSesh(sub)
  await sesh.waitForScreen(seshId, `cwd ${sub}`)
  await expect(sesh.activeEntry(seshId)).toHaveText('api')
})

test('follows the conversation when it is cleared, keeping the old one', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'notes'))
  const first = sesh.record(seshId)?.conversationId
  await sesh.enter('/clear')
  await expect.poll(() => sesh.record(seshId)?.conversationId).not.toBe(first)
  const record = sesh.record(seshId)
  expect(record?.pastConversationIds).toEqual([first])
  await sesh.waitForScreen(seshId, `conversation ${record?.conversationId ?? 'missing'}`)
  await expect(sesh.activeEntries()).toHaveCount(1)
})

test('names the Active entry after the conversation title once there is one', async ({ dirs }) => {
  // The first conversation on this PC: sesh finds the agent's transcripts folder once the agent makes it.
  agentNeverRan(dirs)
  const sesh = await launchSesh(dirs)
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.enter('/title Ticket 4821 refund')
  await expect(sesh.activeEntry(seshId)).toContainText('Ticket 4821 refund')
  await expect(sesh.activeEntry(seshId)).toContainText('support')
  expect(sesh.record(seshId)?.title).toBe('Ticket 4821 refund')
})

test('shows that the conversation ended, keeping its last screen', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'quits'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  await expect(sesh.page.getByRole('main').getByRole('status')).toContainText('Conversation ended.')
  await sesh.waitForScreen(seshId, 'Bye')
})

test('shows when the agent stops unexpectedly', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'crashes'))
  await sesh.enter('/crash')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  await expect(sesh.page.getByRole('main').getByRole('status')).toContainText('ended unexpectedly (exit code 3)')
})

test('says when the agent is not installed, leaving no sesh behind', async ({ dirs }) => {
  const sesh = await launchSesh(dirs, path.join(dirs.work, 'no-such-claude'))
  try {
    await sesh.answerFolderPicker(folder(dirs, 'support'))
    await sesh.page.getByRole('button', { name: 'Start a sesh in a folder' }).click()
    const dialog = sesh.page.getByRole('dialog', { name: 'Claude Code was not found' })
    await expect(dialog).toContainText('Install Claude Code')
    await expect(dialog).toContainText('No sesh was started.')
    await expect(sesh.activeEntries()).toHaveCount(0)
    expect(sesh.seshRecords()).toEqual([])
    await dialog.getByRole('button', { name: 'Open settings' }).click()
    await expect(sesh.page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
  } finally {
    await sesh.kill()
  }
})

test('says when the chosen folder is gone, leaving no sesh behind', async ({ sesh, dirs }) => {
  const gone = folder(dirs, 'disconnected')
  rmSync(gone, { recursive: true })
  await sesh.answerFolderPicker(gone)
  await sesh.page.getByRole('button', { name: 'Start a sesh in a folder' }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'The folder cannot be opened' })
  await expect(dialog).toContainText(gone)
  await expect(sesh.activeEntries()).toHaveCount(0)
  expect(sesh.seshRecords()).toEqual([])
  expect(existsSync(path.join(dirs.userData, 'seshes'))).toBe(false)
})

test('says when saved seshes come from a newer sesh, and leaves them untouched', async ({ dirs }) => {
  const file = path.join(dirs.userData, 'seshes.json')
  const newer = JSON.stringify({ version: 2, seshes: [] })
  mkdirSync(dirs.userData, { recursive: true })
  writeFileSync(file, newer)
  const sesh = await launchSesh(dirs)
  try {
    const notice = sesh.page.getByRole('dialog', { name: 'sesh needs you to know' })
    await expect(notice).toContainText('newer version of sesh')
    await notice.getByRole('button', { name: 'OK' }).click()
    await sesh.startSesh(folder(dirs, 'support'))
    expect(readFileSync(file, 'utf8')).toBe(newer)
  } finally {
    await sesh.kill()
  }
})
