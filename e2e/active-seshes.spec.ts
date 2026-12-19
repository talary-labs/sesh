import { agentNeverRan, folder, hostInfo, hostTerminals, isRunning, launchSesh, literal, test, expect } from './harness'

test('lists the open seshes newest activity first, with no tabs along the top', async ({ sesh, dirs }) => {
  await expect(sesh.activeSection()).toContainText('No open seshes. Start one with New sesh')
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  // Switching to a sesh is not activity.
  await sesh.activeEntry(a).click()
  const c = await sesh.startSesh(folder(dirs, 'c'))
  await expect.poll(() => sesh.activeIds()).toEqual([c, b, a])
  await expect(sesh.activeSection()).toContainText('3')
  await expect(sesh.activeEntries()).toHaveCount(3)
  await expect(sesh.header().getByRole('tab')).toHaveCount(0)
})

test('an open sesh stays in its folder group, marked as open, switches from there, and shows closed once closed', async ({
  sesh,
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  const kept = await sesh.startSesh(support)
  const closing = await sesh.startSesh(support)
  const only = await sesh.startSesh(vault)
  await expect.poll(async () => (await sesh.groupNames()).sort()).toEqual([support, vault].sort())
  await expect(sesh.seshEntry(only)).toHaveAttribute('data-open', 'true')
  await expect(sesh.seshEntry(kept)).toHaveAttribute('data-state', 'running')
  await expect(sesh.seshEntry(kept)).toHaveAttribute('title', /Open\. Click to switch to it/)

  // Clicking the folder row switches to the open sesh, with no second Active entry.
  await expect(sesh.seshEntry(only)).toHaveAttribute('aria-current', 'true')
  await sesh.seshEntry(kept).click()
  await expect(sesh.activeEntry(kept)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.seshEntry(kept)).toHaveAttribute('aria-current', 'true')
  await expect(sesh.activeEntries()).toHaveCount(3)

  await sesh.closeButton(closing).click()
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.seshEntry(closing)).toHaveAttribute('data-state', 'closed')
  await expect(sesh.seshEntry(closing)).toHaveAttribute('data-open', 'false')
  await expect(sesh.activeEntry(closing)).toHaveCount(0)
  await expect(sesh.group(support).locator('li')).toHaveCount(2)
})

test('the Active section groups by folder, collapses apart from Folders, and keeps the choice', async ({
  sesh: first,
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  const a = await first.startSesh(support)
  const b = await first.startSesh(vault)
  const c = await first.startSesh(support)
  await first
    .activeSection()
    .getByRole('button', { name: /^Group by folder is off/ })
    .click()
  await expect(first.activeGroup(support).getByRole('tab')).toHaveCount(2)
  // Groups by their newest sesh, newest first inside.
  await expect.poll(() => first.activeIds()).toEqual([c, a, b])

  // Arrows follow the order shown.
  await first.activeEntry(a).focus()
  await first.page.keyboard.press('ArrowDown')
  await expect(first.activeEntry(b)).toHaveAttribute('aria-selected', 'true')

  const toggle = first.activeGroup(support).locator('button[aria-expanded]')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(first.activeGroup(support).getByRole('tab')).toHaveCount(0)
  await expect(first.activeGroup(support)).toContainText('2')
  await expect(first.group(support).locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'true')

  const sesh = await first.restart()
  try {
    await expect(sesh.activeGroup(support).locator('button[aria-expanded]')).toHaveAttribute('aria-expanded', 'false')
    await expect(sesh.activeGroup(vault).getByRole('tab')).toHaveCount(1)

    await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = sesh.page.getByRole('dialog', { name: 'Settings' })
    await settings.getByLabel('Group the Active section by folder').uncheck()
    await settings.getByRole('button', { name: 'Save' }).click()
    await expect(sesh.activeGroup(vault)).toHaveCount(0)
    await expect(sesh.activeEntries()).toHaveCount(3)
  } finally {
    await sesh.kill()
  }
})

test('Up and Down arrows on an Active entry show the one beside it, wrapping', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  await sesh.activeEntry(a).click()
  await sesh.activeEntry(a).focus()
  await sesh.page.keyboard.press('ArrowDown')
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntry(b)).toBeFocused()
  await sesh.page.keyboard.press('ArrowDown')
  await expect(sesh.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntry(a)).toBeFocused()
  await sesh.page.keyboard.press('ArrowUp')
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
})

test('the header follows the shown sesh and closes it', async ({ sesh, dirs }) => {
  await expect(sesh.headerCloseButton()).toHaveCount(0)
  await expect(sesh.header().getByRole('button', { name: 'New sesh', exact: true })).toBeVisible()
  await expect(sesh.header().getByRole('button', { name: 'Settings', exact: true })).toBeVisible()
  await expect(sesh.header().getByRole('button', { name: 'Help', exact: true })).toBeVisible()

  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.enter('/title Alpha work')
  await expect(sesh.header()).toContainText('Alpha work')
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await expect(sesh.header()).toContainText('beta')
  await expect(sesh.header()).not.toContainText('Alpha work')
  const colourOf = (id: string) => sesh.activeEntry(id).locator('..').getAttribute('data-colour')
  await expect(sesh.header().locator('[data-colour]')).toHaveAttribute('data-colour', (await colourOf(b)) ?? '')

  await sesh.activeEntry(a).click()
  await expect(sesh.header()).toContainText('Alpha work')
  await sesh.enter('/exit')
  await expect(sesh.header().locator('[data-state]')).toHaveAttribute('data-state', 'ended')
  await sesh.headerCloseButton().click()
  await expect(sesh.page.getByRole('dialog')).toHaveCount(0)
  await expect(sesh.activeEntry(a)).toHaveCount(0)
  await expect(sesh.seshEntry(a)).toHaveAttribute('data-state', 'closed')
  await expect(sesh.header()).toContainText('beta')
})

test('a name the user gives before the first message shows at once and stays after a close and a restart', async ({
  dirs,
}) => {
  // The first conversation on this PC: sesh finds the agent's folder of names once the agent makes it.
  agentNeverRan(dirs)
  const first = await launchSesh(dirs)
  const seshId = await first.startSesh(folder(dirs, 'dev'))
  await first.enter('/rename Release notes')
  await expect(first.activeEntry(seshId)).toContainText('Release notes')
  await expect(first.activeEntry(seshId)).toContainText('dev')
  await expect(first.header()).toContainText('Release notes')

  await first.enter('/exit')
  await expect(first.header().locator('[data-state]')).toHaveAttribute('data-state', 'ended')
  await first.headerCloseButton().click()
  await expect(first.seshEntry(seshId)).toHaveAttribute('data-state', 'closed')
  await expect(first.seshEntry(seshId)).toContainText('Release notes')

  const sesh = await first.restart()
  try {
    await expect(sesh.seshEntry(seshId)).toContainText('Release notes')
  } finally {
    await sesh.kill()
  }
})

test('hiding the list keeps the Active section, switching still works, and it stays hidden after a restart', async ({
  sesh: first,
  dirs,
}) => {
  const a = await first.startSesh(folder(dirs, 'a'))
  const b = await first.startSesh(folder(dirs, 'b'))
  await first
    .list()
    .getByRole('button', { name: /^Hide the pinned folders/ })
    .click()
  await expect(first.search()).toHaveCount(0)
  await expect(first.list().getByRole('region', { name: 'Pinned folders' })).toHaveCount(0)
  await expect(first.activeEntries()).toHaveCount(2)
  await first.activeEntry(a).click()
  await expect(first.activeEntry(a)).toHaveAttribute('aria-selected', 'true')
  await first.enter('to a')
  await first.waitForScreen(a, 'You said: to a')
  expect(await first.screenText(b)).not.toContain('to a')

  const sesh = await first.restart()
  try {
    await expect(sesh.activeSection()).toBeVisible()
    await expect(sesh.search()).toHaveCount(0)
    await sesh.list().getByRole('button', { name: 'Show list', exact: true }).click()
    await expect(sesh.search()).toBeVisible()
    await expect(sesh.list().getByRole('region', { name: 'Pinned folders' })).toBeVisible()
  } finally {
    await sesh.kill()
  }
})

test('switches between seshes with Ctrl+Tab, and typing goes to the shown one', async ({ sesh, dirs }) => {
  const first = await sesh.startSesh(folder(dirs, 'one'))
  const second = await sesh.startSesh(folder(dirs, 'two'))
  const third = await sesh.startSesh(folder(dirs, 'three'))
  // Newest first: third, second, first. Next and previous follow that order, wrapping.
  await sesh.activeEntry(second).click()
  await expect(sesh.activeEntry(second)).toHaveAttribute('aria-selected', 'true')

  await sesh.page.keyboard.press('Control+Tab')
  await expect(sesh.activeEntry(first)).toHaveAttribute('aria-selected', 'true')
  await sesh.enter('to the first')
  await sesh.waitForScreen(first, 'You said: to the first')
  const firstConversation = sesh.record(first)?.conversationId
  expect(sesh.agentLog().find((entry) => entry.text === 'to the first')?.conversationId).toBe(firstConversation)

  await sesh.page.keyboard.press('Control+Shift+Tab')
  await expect(sesh.activeEntry(second)).toHaveAttribute('aria-selected', 'true')
  await sesh.page.keyboard.press('Control+PageUp')
  await expect(sesh.activeEntry(third)).toHaveAttribute('aria-selected', 'true')
})

test('a sesh keeps working while another is shown', async ({ sesh, dirs }) => {
  const busy = await sesh.startSesh(folder(dirs, 'busy'))
  const other = await sesh.startSesh(folder(dirs, 'other'))
  await sesh.activeEntry(busy).click()
  await sesh.enter('/flood 2000')
  await sesh.activeEntry(other).click()
  await sesh.waitForScreen(busy, 'flood line 2000')
  await sesh.activeEntry(busy).click()
  await expect(sesh.activeEntry(busy)).toHaveAttribute('aria-selected', 'true')
})

test('two seshes in the same folder are separate, and the Active entry shows the full path on hover', async ({
  sesh,
  dirs,
}) => {
  const api = folder(dirs, 'a', 'api')
  const otherApi = folder(dirs, 'b', 'api')
  const first = await sesh.startSesh(api)
  const second = await sesh.startSesh(api)
  const third = await sesh.startSesh(otherApi)
  expect(sesh.record(first)?.conversationId).not.toBe(sesh.record(second)?.conversationId)
  await expect(sesh.activeEntry(first)).toHaveAttribute('title', new RegExp(`^${literal(api)}\\n`))
  await expect(sesh.activeEntry(third)).toHaveAttribute('title', new RegExp(`^${literal(otherApi)}\\n`))
})

test('an Active entry shows when the conversation of a sesh not shown ends', async ({ sesh, dirs }) => {
  const ending = await sesh.startSesh(folder(dirs, 'ending'))
  await sesh.enter('/exit 1')
  const shown = await sesh.startSesh(folder(dirs, 'shown'))
  await expect(sesh.activeEntry(shown)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntry(ending)).toHaveAttribute('data-state', 'ended')
  await expect(sesh.activeEntry(shown)).toHaveAttribute('data-state', 'running')
})

test('closing a running sesh asks first, then ends it and keeps the record', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.closeButton(seshId).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  await expect(dialog).toContainText('still running')

  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(sesh.activeEntries()).toHaveCount(1)

  await sesh.page.keyboard.press('Control+Shift+W')
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntries()).toHaveCount(0)
  expect(sesh.record(seshId)).toMatchObject({ open: false })
  await expect(sesh.page.getByRole('heading', { name: 'Start a sesh' })).toBeVisible()
})

test('closing an ended sesh does not ask', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'done'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  await sesh.closeButton(seshId).click()
  await expect(sesh.activeEntries()).toHaveCount(0)
  await expect(sesh.page.getByRole('dialog')).toHaveCount(0)
})

test('closing sesh with two running conversations asks once; keeping them, remembered, leaves them running', async ({
  sesh,
  dirs,
}) => {
  const one = await sesh.startSesh(folder(dirs, 'one'))
  const two = await sesh.startSesh(folder(dirs, 'two'))
  await sesh.closeMainWindow()
  const dialog = sesh.page.getByRole('dialog', { name: '2 seshes are still running' })
  await expect(dialog).toContainText('The sesh icon by the clock shows them')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(sesh.activeEntries()).toHaveCount(2)

  await sesh.closeMainWindow()
  await dialog.getByRole('checkbox', { name: 'Remember my choice' }).check()
  await sesh.clickToQuit(dialog.getByRole('button', { name: 'Keep them running' }))
  expect((await hostTerminals(dirs)).map(({ tabId }) => tabId).sort()).toEqual([one, two].sort())

  const next = await launchSesh(dirs)
  await expect(next.activeEntries()).toHaveCount(2)
  const closedAgain = next.whenEnded()
  await next.closeMainWindow()
  await closedAgain
  expect(await hostTerminals(dirs)).toHaveLength(2)
})

test('closing sesh and stopping the seshes stops them, and they come back resumed', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'one'))
  await sesh.enter('keep this')
  await sesh.waitForScreen(seshId, 'You said: keep this')
  const conversationId = sesh.record(seshId)?.conversationId ?? 'missing'
  const host = hostInfo(dirs)?.pid ?? 0
  await sesh.closeMainWindow()
  await sesh.clickToQuit(
    sesh.page.getByRole('dialog', { name: '1 sesh is still running' }).getByRole('button', { name: 'Stop them' }),
  )
  await expect.poll(() => hostInfo(dirs)).toBeUndefined()
  // The host's process ends with it, and does not stay for seconds holding its folder.
  try {
    await expect.poll(() => isRunning(host), { timeout: 2000 }).toBe(false)
  } finally {
    // A host that stayed is ended here, as nothing else knows of it any more and it would run on beside the tests.
    if (isRunning(host)) process.kill(host, 'SIGKILL')
  }

  const next = await launchSesh(dirs)
  await expect(next.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await next.waitForScreen(seshId, `resumed ${conversationId}`)
  await next.waitForScreen(seshId, 'earlier: keep this')
})

test('closing sesh with nothing running does not ask', async ({ dirs }) => {
  const sesh = await launchSesh(dirs)
  const seshId = await sesh.startSesh(folder(dirs, 'done'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  const closed = sesh.whenEnded()
  await sesh.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.close())
  await closed
})

test('quitting from outside, as at system shutdown, does not wait for an answer', async ({ sesh, dirs }) => {
  await sesh.startSesh(folder(dirs, 'one'))
  const closed = sesh.whenEnded()
  await sesh.app.evaluate(({ app }) => app.quit())
  await closed
})

test('a message moves its sesh to the top, but not while the pointer is over the Active section', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'a'))
  const b = await sesh.startSesh(folder(dirs, 'b'))
  await expect.poll(() => sesh.activeIds()).toEqual([b, a])

  // The pointer rests on the list while a's agent writes: the rows hold still.
  await sesh.activeEntry(a).click()
  await sesh.enter('busy in a')
  await sesh.waitForScreen(a, 'You said: busy in a')
  // The folder groups, newest first, show the message has reached the list.
  await expect.poll(async () => (await sesh.groupNames())[0]).toBe(sesh.record(a)?.folder)
  // The screen's own pointer must rest off the tests' windows: a window opening under it moves the pointer here.
  const stillOver = await sesh
    .activeEntries()
    .first()
    .evaluate((entry) => entry.closest('[role="tablist"]')?.matches(':hover'))
  expect(stillOver, 'the pointer was moved off the Active section from outside the test').toBe(true)
  expect(await sesh.activeIds()).toEqual([b, a])

  // Once the pointer leaves, the order catches up.
  await sesh.header().hover()
  await expect.poll(() => sesh.activeIds()).toEqual([a, b])
})
