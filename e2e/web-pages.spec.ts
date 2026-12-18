import path from 'node:path'
import { expect, fakeBrowserFile, folder, launchSesh, test, type SeshApp, browserStacking } from './harness'

function tabs(sesh: SeshApp, seshId: string) {
  return sesh.webTabs(seshId)
}

/** The label of each web tab: the page's title, or its address until it has one. */
function titles(sesh: SeshApp, seshId: string) {
  return sesh.webTitles(seshId)
}

async function windowIds(sesh: SeshApp, seshId: string): Promise<string[]> {
  const windows = await sesh.page.evaluate(() => window.sesh.web.list())
  return windows.filter((window) => window.seshId === seshId).map(({ id }) => id)
}

test('opens a typed address from the + menu and by shortcut, and shows it as a web tab', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await expect(tabs(sesh, seshId)).toHaveCount(0)

  const dialog = await sesh.openPageBox()
  const box = dialog.getByRole('textbox', { name: 'Web address or bookmark' })
  await expect(box).toBeFocused()
  await box.fill('https://example.deskly.com/a/tickets/4821')
  const addressRow = dialog.locator('[data-address-row]')
  await expect(addressRow).toHaveText('Open https://example.deskly.com/a/tickets/4821')
  await expect(addressRow).toHaveAttribute('data-selected', 'true')
  await addressRow.getByRole('button').click()
  await expect(dialog).toHaveCount(0)
  await expect(titles(sesh, seshId)).toHaveText(['example.deskly.com'])

  await sesh.terminal(seshId).click()
  await sesh.page.keyboard.press('Control+Shift+O')
  await expect(sesh.pageBox().getByRole('textbox', { name: 'Web address or bookmark' })).toBeFocused()
  await sesh.page.keyboard.type('notion.so')
  await sesh.page.keyboard.press('Enter')
  await expect(titles(sesh, seshId)).toHaveText(['example.deskly.com', 'notion.so'])
  const windows = await sesh.page.evaluate(() => window.sesh.web.list())
  expect(windows.map(({ address }) => address)).toEqual([
    'https://example.deskly.com/a/tickets/4821',
    'https://notion.so/',
  ])
  // A web tab always shows outside sesh: it has no float button, and the shown tab stays the conversation.
  await expect(tabs(sesh, seshId).first().locator('[data-float-tab]')).toHaveCount(0)
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')
})

test('says when text is not a web address, and opens nothing', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.openPage(seshId, 'refund for 4821')
  await expect(sesh.pageBox().getByRole('status')).toHaveText('"refund for 4821" is not a web address.')
  const box = sesh.pageBox().getByRole('textbox', { name: 'Web address or bookmark' })
  await box.fill('javascript:alert(1)')
  await box.press('Enter')
  await expect(sesh.pageBox().getByRole('status')).toContainText('is not a web address')
  await expect(tabs(sesh, seshId)).toHaveCount(0)
  expect(await sesh.page.evaluate(() => window.sesh.web.list())).toEqual([])
})

test('says when Edge is not found, and how to install it', async ({ dirs }) => {
  const sesh = await launchSesh(dirs, undefined, { SESH_EDGE_PATH: path.join(dirs.root, 'no-edge', 'msedge.exe') })
  try {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    await sesh.openPage(seshId, 'notion.so')
    await expect(sesh.pageBox().getByRole('status')).toContainText('Microsoft Edge was not found')
    await expect(sesh.pageBox().getByRole('status')).toContainText('microsoft.com/edge')
    await expect(tabs(sesh, seshId)).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('the same address in two seshes gives each its own window', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'a'))
  await sesh.openPage(a, 'dev.azure.com')
  await expect(tabs(sesh, a)).toHaveCount(1)
  const b = await sesh.startSesh(folder(dirs, 'b'))
  await sesh.openPage(b, 'dev.azure.com')
  await expect(titles(sesh, b)).toHaveText(['dev.azure.com'])
  await sesh.activeEntry(a).click()
  await expect(titles(sesh, a)).toHaveText(['dev.azure.com'])
  const [inA] = await windowIds(sesh, a)
  const [inB] = await windowIds(sesh, b)
  expect(inA).toBeDefined()
  expect(inA).not.toBe(inB)
})

test('follows title changes, and drops windows closed in Edge or all at once when Edge quits', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.openPage(seshId, 'deskly.com')
  await expect(tabs(sesh, seshId)).toHaveCount(1)
  await sesh.openPage(seshId, 'miro.com')
  await sesh.openPage(seshId, 'notion.so')
  await expect(tabs(sesh, seshId)).toHaveCount(3)
  const [deskly, miro] = await windowIds(sesh, seshId)

  await sesh.page.evaluate((id) => window.sesh.web.testRetitle(id, 'Ticket 4821'), deskly ?? '')
  await expect(titles(sesh, seshId)).toHaveText(['Ticket 4821', 'miro.com', 'notion.so'])

  await sesh.page.evaluate((id) => window.sesh.web.testClose(id), miro ?? '')
  await expect(titles(sesh, seshId)).toHaveText(['Ticket 4821', 'notion.so'])

  await sesh.page.evaluate(() => window.sesh.web.testQuitEdge())
  await expect(tabs(sesh, seshId)).toHaveCount(0)
})

test('a web tab brings its window forward, and its close button closes the window holding only its page', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.openPage(seshId, 'miro.com')
  await sesh.openPage(seshId, 'notion.so')
  await expect(titles(sesh, seshId)).toHaveText(['miro.com', 'notion.so'])
  const miroTab = sesh.webTabs(seshId).filter({ hasText: 'miro.com' })
  await expect(miroTab.getByRole('tab')).toHaveAttribute('title', /In its own Microsoft Edge window/)

  await expect.poll(() => browserStacking(dirs)).toEqual(['notion.so', 'miro.com'])
  await miroTab.getByRole('tab').click()
  await expect.poll(() => browserStacking(dirs)).toEqual(['miro.com', 'notion.so'])
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')

  // The keyboard reaches web tabs too: arrows move the focus, Enter brings the focused page's window forward.
  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).focus()
  await sesh.page.keyboard.press('End')
  const notionTab = sesh.webTabs(seshId).filter({ hasText: 'notion.so' }).getByRole('tab')
  await expect(notionTab).toBeFocused()
  await sesh.page.keyboard.press('ArrowLeft')
  await expect(miroTab.getByRole('tab')).toBeFocused()
  await sesh.page.keyboard.press('ArrowRight')
  await sesh.page.keyboard.press('Enter')
  await expect.poll(() => browserStacking(dirs)).toEqual(['notion.so', 'miro.com'])

  await miroTab
    .getByRole('button', { name: /^Close this page's tab: closes the Microsoft Edge tab showing miro\.com/ })
    .click()
  await expect(titles(sesh, seshId)).toHaveText(['notion.so'])
  await expect.poll(() => browserStacking(dirs)).toEqual(['notion.so'])
})

test("a web tab's close button closes only its page's tab when the user added tabs, or else leaves the window open", async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.openPage(seshId, 'miro.com')
  await sesh.openPage(seshId, 'notion.so')
  await expect(titles(sesh, seshId)).toHaveText(['miro.com', 'notion.so'])
  const [miro, notion] = await windowIds(sesh, seshId)
  await sesh.page.evaluate((id) => window.sesh.web.testAddTab(id, 'Inbox'), miro ?? '')
  // A second tab with the page's own title: sesh cannot tell which one it opened.
  await sesh.page.evaluate((id) => window.sesh.web.testAddTab(id, 'notion.so'), notion ?? '')
  // Edge titles each window after its page and how many more pages it holds.
  await expect(titles(sesh, seshId)).toHaveText(['miro.com and 1 more page', 'notion.so and 1 more page'])
  // By handle, as a window closed down to the user's tabs is titled after them.
  const handles = new Map(fakeBrowserFile(dirs).windows.map(({ handle, title }) => [title.split(' ')[0], handle]))
  const tabsOf = (site: string): string[] | undefined =>
    fakeBrowserFile(dirs).windows.find(({ handle }) => handle === handles.get(site))?.tabs

  await sesh.webTabs(seshId).filter({ hasText: 'miro.com' }).locator('[data-close-tab]').click()
  await expect(titles(sesh, seshId)).toHaveText(['notion.so and 1 more page'])
  await expect.poll(() => tabsOf('miro.com')).toEqual(['Inbox'])

  await sesh.webTabs(seshId).filter({ hasText: 'notion.so' }).locator('[data-close-tab]').click()
  await expect(tabs(sesh, seshId)).toHaveCount(0)
  const notice = sesh.page.getByRole('dialog', { name: 'sesh needs you to know' })
  await expect(notice).toContainText("The page's browser window was left open, as it may hold other tabs.")
  await notice.getByRole('button', { name: 'OK' }).click()
  expect(tabsOf('notion.so')).toEqual(['notion.so', 'notion.so'])
  expect(browserStacking(dirs)).toEqual(['notion.so', 'Inbox'])
})

test('gives three seshes different colours, the same on each Active entry, the header and the closed entry', async ({
  sesh,
  dirs,
}) => {
  const ids = [
    await sesh.startSesh(folder(dirs, 'one')),
    await sesh.startSesh(folder(dirs, 'two')),
    await sesh.startSesh(folder(dirs, 'three')),
  ]
  const colours = await Promise.all(ids.map((id) => sesh.activeEntry(id).locator('..').getAttribute('data-colour')))
  expect(new Set(colours).size).toBe(3)
  for (const [index, id] of ids.entries()) {
    await sesh.activeEntry(id).click()
    await expect(sesh.header().locator('[data-colour]')).toHaveAttribute('data-colour', colours[index] ?? '')
  }
  const bars = await Promise.all(
    ids.map((id) =>
      sesh
        .activeEntry(id)
        .locator('..')
        .evaluate((entry) => getComputedStyle(entry).boxShadow),
    ),
  )
  expect(new Set(bars).size).toBe(3)

  // Once closed, the sesh's entry in its folder group keeps its colour.
  const last = ids[2] ?? ''
  await sesh.closeButton(last).click()
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.seshEntry(last).locator('[data-colour]')).toHaveAttribute('data-colour', colours[2] ?? '')
})

test('keeps the setting to leave other seshes’ windows in view after a restart', async ({ sesh, dirs }) => {
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  const checkbox = dialog.getByRole('checkbox', { name: "Minimise other seshes' web windows when switching" })
  await expect(checkbox).toBeChecked()
  await checkbox.uncheck()
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
  await sesh.quit()

  const again = await launchSesh(dirs)
  try {
    await again.page.getByRole('button', { name: 'Settings', exact: true }).click()
    await expect(
      again.page
        .getByRole('dialog', { name: 'Settings' })
        .getByRole('checkbox', { name: "Minimise other seshes' web windows when switching" }),
    ).not.toBeChecked()
  } finally {
    await again.kill()
  }
})

test('the web windows of every sesh in the shown split stay in view, and a sesh that leaves it steps back', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  const c = await sesh.startSesh(folder(dirs, 'c'))
  for (const [seshId, address] of [
    [a, 'alpha.example.com'],
    [b, 'beta.example.com'],
    [c, 'gamma.example.com'],
  ] as const) {
    await sesh.page.evaluate(([id, text]) => window.sesh.web.open(id, text), [seshId, address] as const)
  }
  /** The first title words of the browser windows that are in view. */
  const inView = (): string[] =>
    fakeBrowserFile(dirs)
      .windows.filter(({ minimised }) => !minimised)
      .map(({ title }) => title.split(' ')[0] ?? '')
      .sort()
  await expect.poll(() => fakeBrowserFile(dirs).windows.length).toBe(3)

  await sesh.page.evaluate(([id, to]) => window.sesh.splits.join(id, to, 'after'), [b, a] as const)
  await sesh.activeEntry(a).click()
  await expect.poll(inView).toEqual(['alpha.example.com', 'beta.example.com'])
  // The keyboard moves to the other pane: its window comes to the front, and none steps back.
  await sesh.terminal(b).click()
  await expect.poll(() => browserStacking(dirs)[0]).toBe('beta.example.com')
  expect(inView()).toEqual(['alpha.example.com', 'beta.example.com'])

  await sesh.page.evaluate((id) => window.sesh.splits.leave(id), a)
  await expect.poll(inView).toEqual(['beta.example.com'])
})
