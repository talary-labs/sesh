import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { folder, launchSesh, test, expect, type SeshApp, START_MS } from './harness'

async function choose(sesh: SeshApp, label: string): Promise<void> {
  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog).toContainText('Ask first: The sesh shows each page the agent wants to open')
  await dialog.getByLabel('Pages the agent opens').selectOption({ label })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
}

test('the agent opens a page in its own sesh with sesh-open, and is told so', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  const output = await sesh.agentRuns(b, 'sesh-open https://release.example.com/watch')
  expect(output).toContain('Opened https://release.example.com/watch in a web window of this sesh.')
  expect(output).toContain('exit 0')
  expect(await sesh.webAddresses(b)).toEqual(['https://release.example.com/watch'])
  expect(await sesh.webAddresses(a)).toEqual([])

  const again = await sesh.agentRuns(b, 'sesh-open release.example.com/watch')
  expect(again).toContain('is already open in this sesh')
  expect(await sesh.webAddresses(b)).toHaveLength(1)

  const notAddress = await sesh.agentRuns(b, "sesh-open 'refund for 4821'")
  expect(notAddress).toContain('is not a web address')
  expect(notAddress).toContain('exit 1')
  expect(await sesh.webAddresses(b)).toHaveLength(1)
})

test('every conversation is told how to open pages, also after clearing', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.enter('/clear')
  await expect
    .poll(() => sesh.agentLog().filter(({ type, text }) => type === 'context' && text?.includes('sesh-open <address>')))
    .toHaveLength(2)
  const [first, second] = sesh.agentLog().filter(({ type }) => type === 'context')
  expect(first?.conversationId).not.toBe(second?.conversationId)
  await sesh.waitForScreen(seshId, '> ')
})

test('a tool that opens the browser through BROWSER opens the page in the sesh', async ({ sesh, dirs }) => {
  const work = folder(dirs, 'support')
  const seshId = await sesh.startSesh(work)
  // On Windows, cmd.exe would cut the address at `&` and run the rest.
  const address = 'https://tool.example.com/report?a=1&echo.>marker&b=x^y'
  const output = await sesh.agentRuns(seshId, `"$BROWSER" '${address}'; echo "browser $BROWSER"`)
  expect(output).toContain('exit 0')
  if (process.platform === 'win32') expect(output).toMatch(/browser .*sesh-open-[0-9a-f]+\.exe/)
  expect(await sesh.webAddresses(seshId)).toEqual([new URL(address).href])
  expect(existsSync(path.join(work, 'marker'))).toBe(false)
})

test('a page opened in one of the sesh’s terminals belongs to the sesh', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.newTerminal()
  const tabId = `${seshId}/t1`
  if (process.platform === 'win32') {
    await sesh.waitForScreen(tabId, 'support>', START_MS)
  } else {
    await sesh.enter('pwd')
    await sesh.waitForScreen(tabId, '/support', START_MS)
  }
  await sesh.enter('sesh-open https://terminal.example.com/')
  await expect.poll(() => sesh.webAddresses(seshId), { timeout: START_MS }).toEqual(['https://terminal.example.com/'])
})

test('with Never open in sesh, the page opens outside sesh', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await choose(sesh, 'Never open in sesh')
  const output = await sesh.agentRuns(seshId, 'sesh-open https://example.com/outside')
  expect(output).toContain('outside sesh')
  expect(await sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())).toEqual([
    'https://example.com/outside',
  ])
  expect(await sesh.webAddresses(seshId)).toEqual([])
})

test('with Ask first, the sesh asks and the page opens or is dismissed', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await choose(sesh, 'Ask first')
  const output = await sesh.agentRuns(seshId, 'sesh-open https://example.com/asked')
  expect(output).toContain('sesh asked the user whether to open https://example.com/asked')
  expect(await sesh.webAddresses(seshId)).toEqual([])
  const bar = sesh.agentRequestBar(seshId)
  await expect(bar).toContainText('The agent wants to open https://example.com/asked')
  await expect(bar.getByRole('button', { name: 'Open in sesh' })).toHaveAttribute('title', /Edge window of this sesh/)
  await bar.getByRole('button', { name: 'Open in sesh' }).click()
  await expect(bar).toBeHidden()
  await expect.poll(() => sesh.webAddresses(seshId)).toEqual(['https://example.com/asked'])

  await sesh.agentRuns(seshId, 'sesh-open https://example.com/not-now')
  await bar.getByRole('button', { name: 'Dismiss' }).click()
  await expect(bar).toBeHidden()
  expect(await sesh.webAddresses(seshId)).toEqual(['https://example.com/asked'])
})

test('a request for a sesh that is not shown waits there, and goes when the sesh closes', async ({ sesh, dirs }) => {
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentPages: 'ask' }))
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  // The agent asks once sesh a is shown: its command waits for a file written then.
  await sesh.enter('/run until [ -e a-is-shown ]; do sleep 0.1; done; sesh-open https://example.com/for-b')
  await sesh.activeEntry(a).click()
  await expect(sesh.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  writeFileSync(path.join(folder(dirs, 'b'), 'a-is-shown'), '')
  await expect.poll(() => sesh.page.evaluate(() => window.sesh.agentRequests.list())).toHaveLength(1)
  await expect(sesh.agentRequestBar(a)).toHaveCount(0)
  await sesh.activeEntry(b).click()
  await expect(sesh.agentRequestBar(b)).toContainText('https://example.com/for-b')

  await sesh.closeButton(b).click()
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntries()).toHaveCount(1)
  expect(await sesh.page.evaluate(() => window.sesh.agentRequests.list())).toEqual([])
  expect(await sesh.webAddresses(b)).toEqual([])
})

test('the choice for pages the agent opens is kept', async ({ sesh, dirs }) => {
  await choose(sesh, 'Ask first')
  await sesh.quit()
  const again = await launchSesh(dirs)
  try {
    expect((await again.page.evaluate(() => window.sesh.settings.get())).agentPages).toBe('ask')
  } finally {
    await again.kill()
  }
})
