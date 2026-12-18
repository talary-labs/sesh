import { appendFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { ShownToast } from '../src/shared/ipc'
import {
  FakeExtension,
  expect,
  fakeBrowserFile,
  fakeTray,
  folder,
  hostToasts,
  launchSesh,
  test,
  type SeshApp,
} from './harness'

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

/** What the notification history holds, newest first, as kind and preview. */
async function history(sesh: SeshApp): Promise<[string, string][]> {
  const notifications = await sesh.page.evaluate(() => window.sesh.notifications.list())
  return notifications.map(({ kind, preview }) => [kind, preview])
}

function arrivedList(sesh: SeshApp) {
  return sesh.page.getByRole('dialog', { name: 'While Do not disturb was on' })
}

test("Do not disturb holds notifications back and opens the agent's pages and files in the background, then lists them", async ({
  sesh,
  dirs,
}) => {
  const work = folder(dirs, 'alpha')
  writeFileSync(path.join(work, 'plan.md'), '# Plan\n')
  const a = await sesh.startSesh(work)
  const all = sesh.doNotDisturb('all')
  await expect(all.button).toHaveText('')
  await expect(all.button).toHaveAttribute('title', /^Do not disturb for all seshes, until I turn it off: no desktop/)
  await sesh.header().screenshot({ path: test.info().outputPath('button-off.png') })
  await all.button.click()
  await expect(all.control).toHaveAttribute('data-on', 'true')
  await expect(all.button).toHaveText('Do not disturbOn')
  await sesh.header().screenshot({ path: test.info().outputPath('button-on.png') })

  const page = await sesh.agentRuns(a, 'sesh-open https://release.example.com/watch')
  expect(page).toContain('in the background')
  expect(await sesh.webAddresses(a)).toEqual(['https://release.example.com/watch'])
  // The new browser window is minimised, and the same page asked for again does not bring it back.
  await sesh.agentRuns(a, 'sesh-open https://release.example.com/watch')
  expect(fakeBrowserFile(dirs).windows.map(({ minimised }) => minimised)).toEqual([true])
  const file = await sesh.agentRuns(a, 'sesh-open plan.md')
  expect(file).toContain('in the background')
  await expect(sesh.tabRow().getByRole('tab', { name: 'plan.md' })).toHaveAttribute('aria-selected', 'false')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')

  const b = await sesh.startSesh(folder(dirs, 'beta'))
  finishTurn(sesh, a, 'Finished quietly.')
  await expect.poll(() => history(sesh)).toHaveLength(3)
  expect(await toasts(sesh)).toEqual([])

  await all.choose('30 minutes')
  await expect(all.button).toHaveText('Do not disturb30 min')
  await expect(all.button).toHaveAttribute('title', /^Do not disturb is on for all seshes, 30 min left/)
  await all.choose('Turn off')
  await expect(all.control).toHaveAttribute('data-on', 'false')
  const entries = arrivedList(sesh).getByRole('listitem')
  await expect(entries).toHaveCount(3)
  await expect(entries.nth(0)).toContainText('Finished quietly.')
  await expect(entries.nth(1)).toContainText('plan.md')
  await expect(entries.nth(2)).toContainText('Opened in the background')
  await expect(entries.nth(2)).toContainText('https://release.example.com/watch')
  await sesh.page.screenshot({ path: test.info().outputPath('while-do-not-disturb-was-on.png') })
  await entries.nth(0).locator('button').first().click()
  await expect(arrivedList(sesh)).toBeHidden()
  await expect(sesh.activeEntry(a)).toHaveAttribute('aria-selected', 'true')

  // Off again: the next turn is notified, and one click uses the 30 minutes chosen last.
  finishTurn(sesh, b, 'Loud again.')
  await expect.poll(async () => (await toasts(sesh)).map(({ seshId }) => seshId)).toContain(b)
  await all.button.click()
  await expect(all.button).toHaveText('Do not disturb30 min')
})

test('a timed Do not disturb ends by itself and lists what arrived', async ({ dirs }) => {
  const sesh = await launchSesh(dirs, undefined, { SESH_DND_SHORT_MS: '3000' })
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  const all = sesh.doNotDisturb('all')
  await all.choose('15 minutes')
  await expect(all.control).toHaveAttribute('data-on', 'true')
  // Another program's window is in front when the time runs out.
  await sesh.app.evaluate(({ BrowserWindow }) => {
    for (const window of BrowserWindow.getAllWindows()) window.blur()
  })
  finishTurn(sesh, a, 'Done meanwhile.')

  const entries = arrivedList(sesh).getByRole('listitem')
  await expect(entries).toHaveCount(1)
  await expect(entries).toContainText('Done meanwhile.')
  await expect(all.control).toHaveAttribute('data-on', 'false')
  await expect(all.button).toHaveText('')
  expect(await toasts(sesh)).toEqual([
    {
      index: 0,
      seshId: '',
      title: 'Do not disturb ended',
      body: '1 thing arrived while Do not disturb was on.',
    },
  ])
  await arrivedList(sesh).getByRole('button', { name: 'Close', exact: true }).click()
  await expect(arrivedList(sesh)).toBeHidden()
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
})

test('Do not disturb for one sesh covers only that sesh, remembers its own time and is kept across a restart', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.doNotDisturb('sesh').choose('1 hour')
  await expect(sesh.doNotDisturb('sesh').button).toHaveText('1 h')
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await expect(sesh.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'false')
  await expect(sesh.doNotDisturb('all').control).toHaveAttribute('data-on', 'false')

  finishTurn(sesh, a, 'Alpha is quiet.')
  await expect.poll(() => history(sesh)).toEqual([['done', 'Alpha is quiet.']])
  await sesh.activeEntry(a).click()
  finishTurn(sesh, b, 'Beta is told.')
  await expect.poll(async () => (await toasts(sesh)).map(({ seshId }) => seshId)).toEqual([b])

  const again = await sesh.restart()
  await again.activeEntry(a).click()
  await expect(again.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'true')
  expect(again.record(a)?.doNotDisturb?.until).toBeGreaterThan(Date.now())
  await again.doNotDisturb('sesh').choose('Turn off')
  await expect(again.doNotDisturb('sesh').control).toHaveAttribute('data-on', 'false')
  // Alpha's turn was seen when the user went to it, so there is nothing to list.
  await expect(arrivedList(again)).toHaveCount(0)
  await again.activeEntry(b).click()
  await again.doNotDisturb('sesh').button.click()
  await expect(again.doNotDisturb('sesh').button).toHaveText('1 h')
})

test('with the extension, a page opens as a tab that is not selected, and one that cannot open in the background waits', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(seshId, 'miro.com')
  await sesh.doNotDisturb('sesh').button.click()
  const output = await sesh.agentRuns(seshId, 'sesh-open https://notion.so/plan')
  expect(output).toContain('in the background')
  expect(extension.requests('open').map(({ url, background }) => [url, background])).toEqual([
    ['https://miro.com/', undefined],
    ['https://notion.so/plan', true],
  ])
  const tabs = extension.windows.flatMap(({ tabs: found }) => found).map(({ url, active }) => [url, active])
  expect(tabs).toEqual([
    ['https://miro.com/', true],
    ['https://notion.so/plan', false],
  ])

  // Pages that open outside sesh cannot be kept back, so the page waits for the user's yes.
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentPages: 'never' }))
  const held = await sesh.agentRuns(seshId, 'sesh-open https://outside.example.com/')
  expect(held).toContain('Do not disturb')
  expect(await sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())).toEqual([])
  const bar = sesh.agentRequestBar(seshId)
  await expect(bar).toContainText('https://outside.example.com/')
  await bar.getByRole('button', { name: 'Open', exact: true }).click()
  await expect
    .poll(() => sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside()))
    .toEqual(['https://outside.example.com/'])
  expect((await history(sesh)).map(([kind]) => kind)).toEqual(['held', 'opened'])
})

test('an extension from before background opens holds the page until the user says yes', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'older'))
  const extension = await FakeExtension.connect(dirs, sesh, 'e2eedge01', 1)
  await sesh.doNotDisturb('sesh').button.click()
  const held = await sesh.agentRuns(seshId, 'sesh-open https://notion.so/plan')
  expect(held).toContain('Do not disturb')
  expect(extension.requests('open')).toEqual([])
  await expect(sesh.agentRequestBar(seshId)).toContainText('https://notion.so/plan')
  expect((await history(sesh)).map(([kind]) => kind)).toEqual(['held'])
})

test('while sesh is closed, Do not disturb keeps the host from notifying', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'away'))
  await sesh.doNotDisturb('all').button.click()
  await expect(sesh.doNotDisturb('all').control).toHaveAttribute('data-on', 'true')
  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).click()
  await sesh.enter('/hook UserPromptSubmit')
  await sesh.enter('/later 3000 /hook Stop {"last_assistant_message":"Finished while you were away"}')
  await sesh.waitForScreen(seshId, 'later /hook Stop')
  await sesh.quit()

  await expect.poll(() => fakeTray(dirs)?.dot).toBe(true)
  const next = await launchSesh(dirs)
  await expect
    .poll(() => next.page.evaluate(() => window.sesh.notifications.list()))
    .toEqual([expect.objectContaining({ seshId, preview: 'Finished while you were away' })])
  // The host kept the turn for the history and told no one.
  expect(hostToasts(dirs)).toEqual([])
  expect(await next.page.evaluate(() => window.sesh.notifications.testShown())).toEqual([])
})
