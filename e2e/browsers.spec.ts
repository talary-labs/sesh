import { writeFileSync } from 'node:fs'
import {
  expect,
  fakeBrowserFile,
  folder,
  launchSesh,
  test,
  type FakeBrowserFile,
  type SeshApp,
  type TestDirs,
} from './harness'

/** Restarting starts conversations again, which takes a few seconds more than a plain test. */
test.describe.configure({ timeout: 90_000 })

/** The fake browsers installed in these tests: Edge, Chrome and Brave, but not Vivaldi or Opera. */
const BROWSERS_ENV = { SESH_FAKE_BROWSERS: 'edge,chrome,brave' }

function fakeWindows(dirs: TestDirs): FakeBrowserFile['windows'] {
  return fakeBrowserFile(dirs).windows
}

function launch(dirs: TestDirs): Promise<SeshApp> {
  return launchSesh(dirs, undefined, BROWSERS_ENV)
}

/** Each web tab as its label and the browser its window is in. */
async function listed(sesh: SeshApp, seshId: string): Promise<string[]> {
  return sesh
    .webTabs(seshId)
    .evaluateAll((tabs) =>
      tabs.map((tab) => `${tab.querySelector('[data-tab-label]')?.textContent ?? ''} ${tab.dataset.browser ?? ''}`),
    )
}

async function chooseBrowser(sesh: SeshApp, name: string): Promise<void> {
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByLabel('Browser for web pages').selectOption({ label: name })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
}

test('Settings lists only the installed browsers, and the chosen one opens the sesh’s pages', async ({ dirs }) => {
  const sesh = await launch(dirs)
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  const select = dialog.getByLabel('Browser for web pages')
  await expect(select.locator('option')).toHaveText(['Microsoft Edge', 'Google Chrome', 'Brave'])
  await expect(select).toHaveValue('edge')
  await dialog.getByRole('button', { name: 'Cancel' }).click()

  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await chooseBrowser(sesh, 'Google Chrome')
  await sesh.openPage(seshId, 'notion.so')
  await expect.poll(() => listed(sesh, seshId)).toEqual(['notion.so chrome'])
  expect(fakeWindows(dirs).map(({ browser, title }) => [browser, title])).toEqual([
    ['chrome', 'notion.so - Google Chrome'],
  ])
})

test('a browser chosen and then uninstalled is shown as such, and pages open in Edge', async ({ dirs }) => {
  let sesh = await launch(dirs)
  await sesh.page.evaluate(() => window.sesh.settings.update({ webBrowser: 'brave' }))
  await sesh.quit()
  sesh = await launchSesh(dirs, undefined, { SESH_FAKE_BROWSERS: 'edge,chrome' })
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog.getByLabel('Browser for web pages').locator('option:checked')).toHaveText('Brave (not installed)')
  await expect(dialog).toContainText('Brave is not installed on this computer. Pages open in Microsoft Edge')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const pageBox = await sesh.openPageBox()
  await expect(pageBox.getByRole('textbox', { name: 'Web address or bookmark' })).toHaveAttribute(
    'title',
    /new Edge window/,
  )
  await pageBox.getByRole('button', { name: 'Close', exact: true }).click()
  const result = await sesh.page.evaluate((id) => window.sesh.web.open(id, 'notion.so'), seshId)
  expect(result).toMatchObject({ outcome: 'opened', window: { browser: 'edge' } })
})

test('without Edge, pages open in another installed browser, and the page box says which', async ({ dirs }) => {
  const sesh = await launchSesh(dirs, undefined, { SESH_FAKE_BROWSERS: 'chrome,brave' })
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const dialog = await sesh.openPageBox()
  await expect(dialog).toContainText('open it in a new Chrome window that belongs to this sesh')
  const box = dialog.getByRole('textbox', { name: 'Web address or bookmark' })
  await box.fill('notion.so')
  await box.press('Enter')
  await expect.poll(() => listed(sesh, seshId)).toEqual(['notion.so chrome'])
})

test('the agent opens one page in a named browser, and is told when it cannot', async ({ dirs }) => {
  const sesh = await launch(dirs)
  const seshId = await sesh.startSesh(folder(dirs, 'support'))

  const chrome = await sesh.agentRuns(seshId, 'sesh-open --browser chrome https://app.example.com/')
  expect(chrome).toContain('Opened https://app.example.com/ in Google Chrome, in a web window of this sesh.')
  expect(chrome).toContain('exit 0')

  const vivaldi = await sesh.agentRuns(seshId, 'sesh-open --browser vivaldi https://docs.example.com/')
  expect(vivaldi).toContain('Vivaldi is not installed')
  expect(vivaldi).toContain('in Microsoft Edge')
  expect(vivaldi).toContain('exit 0')

  const firefox = await sesh.agentRuns(seshId, 'sesh-open --browser firefox https://news.example.com/')
  expect(firefox).toContain('"firefox" is not a browser sesh can open pages in (it can: edge, chrome, brave)')
  expect(firefox).toContain('exit 0')

  await expect
    .poll(() => listed(sesh, seshId))
    .toEqual(['app.example.com chrome', 'docs.example.com edge', 'news.example.com edge'])
})

test('with Ask first, the request names the browser the agent asked for, and opens in it', async ({ dirs }) => {
  const sesh = await launch(dirs)
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentPages: 'ask' }))
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.agentRuns(seshId, 'sesh-open --browser brave https://example.com/asked')
  const bar = sesh.page.locator(`section[data-sesh-id="${seshId}"]`).getByRole('list', {
    name: 'Pages and files the agent wants to open',
  })
  await expect(bar).toContainText('The agent wants to open https://example.com/asked in Brave')
  await expect(bar.getByRole('button', { name: 'Open in sesh' })).toHaveAttribute('title', /Brave window of this sesh/)
  await bar.getByRole('button', { name: 'Open in sesh' }).click()
  await expect.poll(() => listed(sesh, seshId)).toEqual(['example.com brave'])
})

test('a sesh holding Edge and Chrome windows steps both back and brings both forward', async ({ dirs }) => {
  const sesh = await launch(dirs)
  const a = await sesh.startSesh(folder(dirs, 'a'))
  await sesh.page.evaluate((id) => window.sesh.web.open(id, 'notion.so'), a)
  await sesh.agentRuns(a, 'sesh-open --browser chrome https://miro.com/')
  await expect.poll(() => listed(sesh, a)).toEqual(['notion.so edge', 'miro.com chrome'])
  const b = await sesh.startSesh(folder(dirs, 'b'))
  await expect.poll(() => fakeWindows(dirs).map(({ minimised }) => minimised)).toEqual([true, true])
  await sesh.activeEntry(a).click()
  await expect.poll(() => fakeWindows(dirs).map(({ minimised }) => minimised)).toEqual([false, false])
  await sesh.activeEntry(b).click()
  await expect.poll(() => fakeWindows(dirs).every(({ minimised }) => minimised)).toBe(true)
})

test('every conversation is told which browsers it can name', async ({ dirs }) => {
  const sesh = await launch(dirs)
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await expect
    .poll(() =>
      sesh
        .agentLog()
        .some(
          ({ type, text }) => type === 'context' && text?.includes('Browsers on this computer: edge, chrome, brave.'),
        ),
    )
    .toBe(true)
  await sesh.waitForScreen(seshId, '> ')
})

test('after a restart, a Chrome window still open is taken back and a closed one opens again in Chrome', async ({
  dirs,
}) => {
  let sesh = await launch(dirs)
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.agentRuns(seshId, 'sesh-open --browser chrome https://jira.example.com/')
  await sesh.agentRuns(seshId, 'sesh-open --browser chrome https://notion.so/')
  await expect.poll(() => listed(sesh, seshId)).toEqual(['jira.example.com chrome', 'notion.so chrome'])

  await sesh.quit()
  const file = fakeBrowserFile(dirs)
  writeFileSync(
    dirs.fakeEdge,
    JSON.stringify({ ...file, windows: file.windows.filter(({ title }) => !title.startsWith('notion')) }),
  )
  sesh = await launch(dirs)
  await expect.poll(() => listed(sesh, seshId)).toEqual(['jira.example.com chrome', 'notion.so chrome'])
  expect(
    fakeWindows(dirs)
      .map(({ browser, title }) => `${browser} ${title}`)
      .sort(),
  ).toEqual(['chrome jira.example.com - Google Chrome', 'chrome notion.so - Google Chrome'])
})
