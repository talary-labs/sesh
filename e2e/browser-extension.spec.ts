import { readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import {
  FakeExtension,
  expect,
  fakeBrowserFile,
  folder,
  launchSesh,
  saved,
  test,
  type SeshApp,
  browserStacking,
} from './harness'

function labels(sesh: SeshApp, seshId: string) {
  return sesh.webTitles(seshId)
}

test("with sesh's extension, a sesh's pages open in its tab group, and its tab bar lists exactly that group's tabs", async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(seshId, 'miro.com')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com'])
  // A new window, its group named and coloured after the sesh; sesh owns the window as before.
  expect(extension.requests('open')).toEqual([
    {
      type: 'open',
      requestId: expect.any(Number),
      url: 'https://miro.com/',
      group: { title: 'support', color: 'blue' },
    },
  ])
  expect(browserStacking(dirs)).toEqual(['miro.com'])
  const [window] = extension.windows
  const groupId = window?.groups[0]?.id ?? -1

  await sesh.openPage(seshId, 'notion.so')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com', 'notion.so'])
  expect(extension.requests('open').at(-1)).toMatchObject({ url: 'https://notion.so/', groupId })
  expect(browserStacking(dirs)).toEqual(['miro.com'])

  // The user's own tab in that window is not the sesh's until they drag it into the group, and leaves when dragged out.
  const inbox = extension.addTab(window?.id ?? -1, 'inbox.com')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com', 'notion.so'])
  extension.moveTab(inbox, groupId)
  // Three pages of the one browser window fold into a "Web" chip, listing them in its menu.
  const chip = sesh.tabRow().locator('[data-tab-chip^="window:"]')
  await expect(chip).toHaveText('Web (3)')
  await expect(chip).toHaveAttribute('title', /in one Microsoft Edge window, in its tab group "support"/)
  await chip.click()
  await expect(labels(sesh, seshId)).toHaveText(['miro.com', 'notion.so', 'inbox.com'])
  await sesh.page.keyboard.press('Escape')
  const notion = window?.tabs.find(({ title }) => title === 'notion.so')?.id ?? -1
  extension.moveTab(notion, -1)
  await expect(labels(sesh, seshId)).toHaveText(['miro.com', 'inbox.com'])

  const inboxTab = sesh.webTabs(seshId).filter({ hasText: 'inbox.com' })
  await expect(inboxTab.getByRole('tab')).toHaveAttribute('title', /A tab of a Microsoft Edge window of this sesh/)
  await inboxTab.getByRole('tab').click()
  await expect.poll(() => extension.requests('show-tab')).toEqual([{ type: 'show-tab', tabId: inbox }])
  await expect(inboxTab).toHaveAttribute('data-browser-tab-selected', 'true')
  await inboxTab.getByRole('button', { name: /^Close this Microsoft Edge tab: inbox\.com/ }).click()
  await expect(labels(sesh, seshId)).toHaveText(['miro.com'])
  expect(extension.requests('close-tab')).toEqual([{ type: 'close-tab', tabId: inbox }])

  // Without the extension, the window sesh opened is one tab again, as before.
  extension.close()
  await expect(sesh.webTabs(seshId).first()).not.toHaveAttribute('data-browser-tab-id')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com'])
})

test("a sesh's later pages from sesh-open, one after another, open as tabs of its group", async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const extension = await FakeExtension.connect(dirs, sesh)
  // A window of the user's holding a tab sesh cannot read, which only that tab's leaving out keeps from hiding the group.
  const inbox = extension.addWindow('inbox.com')
  extension.windows
    .find(({ id }) => id === inbox)
    ?.tabs.push({ id: -1, title: '', url: '', active: false, groupId: -1 })
  await sesh.agentRuns(seshId, 'sesh-open https://notion.so/first')
  await expect(labels(sesh, seshId)).toHaveText(['notion.so'])
  const groupId = extension.group('support')?.id

  const output = await sesh.agentRuns(seshId, 'for page in a b c d; do sesh-open "https://notion.so/$page"; done')
  expect(output.match(/in a web window of this sesh/g)).toHaveLength(4)
  // The five pages of the one browser window fold into its "Web" chip.
  const chip = sesh.tabRow().locator('[data-tab-chip^="window:"]')
  await expect(chip).toHaveText('Web (5)')
  await chip.click()
  await expect(labels(sesh, seshId)).toHaveText(Array<string>(5).fill('notion.so'))
  await sesh.page.keyboard.press('Escape')
  expect(extension.requests('open').map(({ groupId: id }) => id)).toEqual([
    undefined,
    groupId,
    groupId,
    groupId,
    groupId,
  ])
  expect(browserStacking(dirs)).toEqual(['notion.so'])
  expect(readFileSync(path.join(dirs.userData, 'warnings.log'), 'utf8')).toMatch(
    /Left out 1 windows, tabs or groups the extension in Microsoft Edge reported/,
  )
})

test("a sesh's groups are told apart from another sesh's and named after the sesh", async ({ sesh, dirs }) => {
  const support = await sesh.startSesh(folder(dirs, 'support'))
  const billing = await sesh.startSesh(folder(dirs, 'billing'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(support, 'miro.com')
  await sesh.openPage(billing, 'jira.com')
  await expect(labels(sesh, support)).toHaveText(['miro.com'])
  await expect(labels(sesh, billing)).toHaveText(['jira.com'])
  const groups = extension.windows.flatMap(({ groups: found }) => found).map(({ title, color }) => [title, color])
  expect(groups).toEqual([
    ['support', 'blue'],
    ['billing', 'orange'],
  ])
})

test("showing a sesh collapses the other seshes' groups and expands its own, leaving the user's groups alone", async ({
  sesh,
  dirs,
}) => {
  const support = await sesh.startSesh(folder(dirs, 'support'))
  const billing = await sesh.startSesh(folder(dirs, 'billing'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(support, 'miro.com')
  await sesh.openPage(billing, 'jira.com')
  await expect(labels(sesh, billing)).toHaveText(['jira.com'])
  const window = extension.windows.find(({ groups }) => groups.some(({ title }) => title === 'support'))
  const reading = extension.addGroup(window?.id ?? -1, 'Reading', 'news.com')
  // A window keeps an open tab, else it is left as it is.
  const billingWindow = extension.windows.find(({ groups }) => groups.some(({ title }) => title === 'billing'))
  extension.addTab(billingWindow?.id ?? -1, 'inbox.com')
  const collapsed = () => ['support', 'billing', 'Reading'].map((title) => extension.group(title)?.collapsed)

  await sesh.activeEntry(support).click()
  await expect.poll(collapsed).toEqual([false, true, false])
  await sesh.activeEntry(billing).click()
  await expect.poll(collapsed).toEqual([true, false, false])
  expect(extension.requests('collapse-group').filter(({ groupId }) => groupId === reading)).toEqual([])
})

test("Move to sesh lists the open seshes and moves a page into the chosen sesh's group in its window", async ({
  sesh,
  dirs,
}) => {
  const support = await sesh.startSesh(folder(dirs, 'support'))
  const billing = await sesh.startSesh(folder(dirs, 'billing'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await expect.poll(() => extension.menu).toEqual(['support', 'billing'])
  await sesh.openPage(support, 'miro.com')
  await expect(labels(sesh, support)).toHaveText(['miro.com'])
  const windowId = extension.windows[0]?.id ?? -1
  const miro = extension.windows[0]?.tabs[0]?.id ?? -1

  // Into the sesh's group in that window.
  const inbox = extension.addTab(windowId, 'inbox.com')
  extension.pickMoveToSesh(inbox, support)
  await expect(labels(sesh, support)).toHaveText(['miro.com', 'inbox.com'])
  expect(extension.group('support')?.id).toBe(extension.windows[0]?.tabs[1]?.groupId)

  // Into a new group in that window, named and coloured after a sesh with none there; it leaves the sesh it was in.
  extension.pickMoveToSesh(miro, billing)
  await expect(labels(sesh, billing)).toHaveText(['miro.com'])
  await expect(labels(sesh, support)).toHaveText(['inbox.com'])
  expect(extension.group('billing')).toMatchObject({ color: 'orange' })
  expect(extension.windows).toHaveLength(1)

  // The list follows the open seshes.
  await sesh.closeButton(billing).click()
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect.poll(() => extension.menu).toEqual(['support'])
})

test("after the browser and sesh restart, a sesh's group comes back with the pages its tabs were on", async ({
  sesh,
  dirs,
}) => {
  test.setTimeout(90_000)
  const support = await sesh.startSesh(folder(dirs, 'support'))
  const before = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(support, 'miro.com')
  await expect(labels(sesh, support)).toHaveText(['miro.com'])
  const [window] = before.windows
  const groupId = window?.groups[0]?.id ?? -1
  before.navigate(window?.tabs[0]?.id ?? -1, 'https://miro.com/board', 'Board')
  before.addTab(window?.id ?? -1, 'notion.so', groupId)
  await expect(labels(sesh, support)).toHaveText(['Board', 'notion.so'])
  await saved(dirs, ({ groups }) => groups?.[0]?.tabs?.length === 2)

  // A reboot: sesh and Edge stop, and Edge starts again as a new run with the owner's own window only.
  before.close()
  await sesh.kill()
  rmSync(dirs.fakeEdge)
  const next = await launchSesh(dirs)
  const after = await FakeExtension.connect(dirs, next, 'e2eedge02')
  after.addWindow('inbox.com')
  await expect(labels(next, support)).toHaveText(['miro.com', 'notion.so'])
  expect(after.requests('restore-group')).toEqual([
    expect.objectContaining({
      group: { title: 'support', color: 'blue' },
      urls: ['https://miro.com/board', 'https://notion.so/'],
    }),
  ])
  // The group's window is the sesh's again, and the owner's window is left alone.
  await expect.poll(() => fakeBrowserFile(dirs).windows.map(({ title }) => title.split(' ')[0])).toEqual(['miro.com'])
})

test('Settings shows whether the extension is connected in each browser, and how to load it', async ({
  sesh,
  dirs,
}) => {
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  const edge = dialog.locator('[data-extension-browser="edge"]')
  await expect(edge.locator('[data-extension-badge]')).toHaveText('Not connected')
  await expect(edge).toContainText('Turn the extension on in edge://extensions')
  await expect(dialog.locator('[data-extension-folder]')).toHaveText(/browser-extension$/)
  await expect(dialog).toContainText('Choose Load unpacked and pick the folder below.')
  await expect(dialog).toContainText('with it off, the browser turns the extension off')
  await expect(dialog.getByRole('button', { name: 'Copy path' })).toBeEnabled()

  const extension = await FakeExtension.connect(dirs)
  await expect(edge.locator('[data-extension-badge]')).toHaveText('Connected')
  await expect(dialog.getByRole('status', { name: 'Browser extension status' })).toContainText(
    /Microsoft Edge\s*Connected/,
  )
  await expect(edge).not.toContainText('Turn the extension on')
  extension.close()
  await expect(edge.locator('[data-extension-badge]')).toHaveText('Not connected')
})

test('when the extension is turned off in the browser, a page opens in its own window and sesh says so once', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(seshId, 'miro.com')
  extension.close()
  await sesh.agentRuns(seshId, 'sesh-open https://notion.so/ && sesh-open https://jira.com/')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com', 'notion.so', 'jira.com'])
  const notice = sesh.page.getByRole('dialog', { name: 'sesh needs you to know' })
  await expect(notice).toContainText(
    'The browser extension is not connected in Microsoft Edge, so this page opened in its own window.',
  )
  await notice.getByRole('button', { name: 'OK' }).click()
  await expect(notice).toHaveCount(0)
  expect(readFileSync(path.join(dirs.userData, 'warnings.log'), 'utf8')).toMatch(
    /Opened a page on notion\.so in a plain Microsoft Edge window, not in a tab group: the extension is not connected in Microsoft Edge/,
  )
})

test('the agent asks which page the user is looking at, and is told as the setting says', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  expect(await sesh.agentRuns(seshId, 'sesh-page')).toContain('This sesh has no web pages open.')
  const extension = await FakeExtension.connect(dirs, sesh)
  await sesh.openPage(seshId, 'miro.com')
  await expect(labels(sesh, seshId)).toHaveText(['miro.com'])

  // Ask first, the default: the request names the page, and the agent waits for the answer.
  const told = sesh.agentRuns(seshId, 'sesh-page')
  const request = sesh.agentRequestBar(seshId).getByRole('listitem')
  await expect(request).toContainText('The agent wants to know which page you are looking at: miro.com (miro.com)')
  await request.getByRole('button', { name: 'Tell the agent' }).click()
  const output = await told
  expect(output).toContain('Title: miro.com')
  expect(output).toContain('Address: https://miro.com/')
  expect(output).toContain('exit 0')

  const dismissed = sesh.agentRuns(seshId, 'sesh-page')
  await sesh.agentRequestBar(seshId).getByRole('button', { name: 'Dismiss' }).click()
  expect(await dismissed).toContain('The user chose not to share the page they are looking at.')

  await sesh.page.evaluate(() => window.sesh.settings.update({ agentThisPage: 'never' }))
  const never = await sesh.agentRuns(seshId, 'sesh-page')
  expect(never).toContain("The user's settings do not let sesh tell the agent")
  expect(never).toContain('exit 1')

  // Without the extension, the agent is told the address the window opened on, and that it may be out of date.
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentThisPage: 'always' }))
  extension.close()
  await expect(sesh.webTabs(seshId).first()).not.toHaveAttribute('data-browser-tab-id')
  const unknown = await sesh.agentRuns(seshId, 'sesh-page')
  expect(unknown).toContain('Address: https://miro.com/')
  expect(unknown).toContain("sesh's browser extension is not connected")
})
