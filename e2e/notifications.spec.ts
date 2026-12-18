import { appendFileSync } from 'node:fs'
import path from 'node:path'
import type { ShownToast } from '../src/shared/ipc'
import { expect, folder, test, type SeshApp } from './harness'

/** The agent of a sesh ends its turn with `message`, as Claude Code's Stop hook reports it. */
function finishTurn(sesh: SeshApp, seshId: string, message: string): void {
  const eventsFile = path.join(sesh.dirs.userData, 'seshes', seshId, 'conversation-events.jsonl')
  const stop = { hook_event_name: 'Stop', last_assistant_message: message }
  appendFileSync(
    eventsFile,
    JSON.stringify({ hook_event_name: 'UserPromptSubmit' }) + '\n' + JSON.stringify(stop) + '\n',
  )
}

function toasts(sesh: SeshApp): Promise<ShownToast[]> {
  return sesh.page.evaluate(() => window.sesh.notifications.testShown())
}

function notificationsButton(sesh: SeshApp) {
  return sesh.header().getByRole('button', { name: 'Notifications', exact: true })
}

function panel(sesh: SeshApp) {
  return sesh.page.getByRole('dialog', { name: /^Notifications/ })
}

function thisSeshOnly(sesh: SeshApp) {
  return panel(sesh).getByRole('button', { name: 'This sesh only', exact: true })
}

test('a finished turn in another sesh is notified, listed and one click away', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '0')

  finishTurn(sesh, a, 'All 42 tests pass.\nShall I commit <b>now</b>? https://example.com')
  await expect
    .poll(() => toasts(sesh))
    .toEqual([
      {
        index: 0,
        seshId: a,
        title: 'alpha',
        body: `Finished its turn in ${folder(dirs, 'alpha')}\nAll 42 tests pass. Shall I commit <b>now</b>? https://example.com`,
      },
    ])
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')

  await notificationsButton(sesh).click()
  const entry = panel(sesh).getByRole('listitem')
  await expect(entry).toHaveCount(1)
  await expect(entry).toHaveAttribute('data-read', 'false')
  // Plain text: the markup shows as written, and the address is no link.
  await expect(entry).toContainText('Shall I commit <b>now</b>? https://example.com')
  await expect(entry.getByRole('link')).toHaveCount(0)
  await panel(sesh).getByRole('button', { name: 'Close', exact: true }).click()

  await sesh.page.evaluate(() => window.sesh.notifications.testClick(0))
  await expect(sesh.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '0')
})

test('Do not disturb for a sesh and for all seshes keeps the desktop quiet, and the history outlives a restart', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.doNotDisturb('sesh').button.click()
  await expect(sesh.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'true')
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await expect(sesh.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'false')

  finishTurn(sesh, a, 'Muted turn.')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')
  expect(await toasts(sesh)).toEqual([])

  await sesh.doNotDisturb('all').button.click()
  await expect(sesh.doNotDisturb('all').control).toHaveAttribute('data-on', 'true')
  await sesh.activeEntry(a).click()
  await expect(sesh.doNotDisturb('sesh').control).toHaveAttribute('data-covered', 'true')
  await sesh.doNotDisturb('sesh').button.click()
  await expect(sesh.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'false')
  await sesh.activeEntry(b).click()
  finishTurn(sesh, a, 'Quiet turn.')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')
  expect(await toasts(sesh)).toEqual([])

  await notificationsButton(sesh).click()
  const entries = panel(sesh).getByRole('listitem')
  await expect(entries).toHaveCount(2)
  await expect(entries.first()).toContainText('Quiet turn.')
  await entries.first().getByRole('button', { name: 'Done', exact: true }).click()
  await expect(entries.first()).toHaveAttribute('data-done', 'true')
  await panel(sesh).getByRole('button', { name: 'Clear done', exact: true }).click()
  await expect(entries).toHaveCount(1)
  await expect(entries.first()).toContainText('Muted turn.')
  await thisSeshOnly(sesh).click()
  await expect(thisSeshOnly(sesh)).toHaveAttribute('aria-pressed', 'true')
  await panel(sesh).getByRole('button', { name: 'Close', exact: true }).click()

  const again = await sesh.restart()
  await notificationsButton(again).click()
  await expect(thisSeshOnly(again)).toHaveAttribute('aria-pressed', 'true')
  await thisSeshOnly(again).click()
  await expect(thisSeshOnly(again)).toHaveAttribute('aria-pressed', 'false')
  await expect(panel(again).getByRole('listitem')).toHaveCount(1)
  await expect(panel(again).getByRole('listitem')).toContainText('Muted turn.')
  expect(again.record(a)).not.toHaveProperty('doNotDisturb')
  await expect(again.doNotDisturb('all').control).toHaveAttribute('data-on', 'true')
})

test('This sesh only narrows the list, its count and its actions to the shown sesh', async ({ sesh, dirs }) => {
  await notificationsButton(sesh).click()
  await expect(thisSeshOnly(sesh)).toBeDisabled()
  await expect(thisSeshOnly(sesh)).toHaveAttribute('aria-pressed', 'false')
  await expect(thisSeshOnly(sesh)).toHaveAttribute('title', /open or show a sesh/)
  await panel(sesh).getByRole('button', { name: 'Close', exact: true }).click()

  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  finishTurn(sesh, a, 'From alpha.')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')

  await notificationsButton(sesh).click()
  await thisSeshOnly(sesh).click()
  await expect(thisSeshOnly(sesh)).toHaveAttribute('aria-pressed', 'true')
  await expect(panel(sesh)).toHaveAccessibleName('Notifications for beta')
  await expect(panel(sesh).getByRole('listitem')).toHaveCount(0)
  await expect(panel(sesh)).toContainText('Nothing from this sesh yet')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '0')
  await panel(sesh).getByRole('button', { name: 'Close', exact: true }).click()

  // Looking at alpha reads its entry; beta's new one is unread but not counted, as alpha is shown.
  await sesh.activeEntry(a).click()
  finishTurn(sesh, b, 'From beta.')
  await expect.poll(async () => (await sesh.page.evaluate(() => window.sesh.notifications.list())).length).toBe(2)
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '0')

  await notificationsButton(sesh).click()
  await expect(panel(sesh)).toHaveAccessibleName('Notifications for alpha')
  const entries = panel(sesh).getByRole('listitem')
  await expect(entries).toHaveCount(1)
  await expect(entries).toContainText('From alpha.')
  await sesh.page.screenshot({ path: test.info().outputPath('this-sesh-only.png') })
  await panel(sesh).getByRole('button', { name: 'Mark all done', exact: true }).click()
  await expect(entries).toHaveAttribute('data-done', 'true')
  await panel(sesh).getByRole('button', { name: 'Clear done', exact: true }).click()
  await expect(entries).toHaveCount(0)

  await thisSeshOnly(sesh).click()
  await expect(panel(sesh)).toHaveAccessibleName('Notifications')
  await expect(entries).toHaveCount(1)
  await expect(entries).toContainText('From beta.')
  await expect(entries).toHaveAttribute('data-done', 'false')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')
})

test('a turn that finishes in another pane of the shown split is seen: no notification and no done icon', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  const c = await sesh.startSesh(folder(dirs, 'gamma'))
  await sesh.page.evaluate(([id, to]) => window.sesh.splits.join(id, to, 'after'), [b, a] as const)
  await sesh.activeEntry(a).click()
  await expect(sesh.page.locator(`section[data-pane][data-sesh-id="${b}"]`)).toBeVisible()

  // b is in view beside a; c is not.
  finishTurn(sesh, b, 'Done in the other pane.')
  finishTurn(sesh, c, 'Done out of view.')
  await expect.poll(async () => (await toasts(sesh)).map(({ seshId }) => seshId)).toEqual([c])
  await expect(sesh.activeEntry(c)).toHaveAttribute('data-activity', 'done')
  await expect(sesh.activeEntry(b)).not.toHaveAttribute('data-activity')
  await expect(notificationsButton(sesh)).toHaveAttribute('data-unread', '1')
})
