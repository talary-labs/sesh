import { folder, test, expect, type SeshApp, LOOK_OFTEN, START_MS, terminalInput } from './harness'

/** A command that keeps running for a while in a child process of the shell. */
const LONG_COMMAND = process.platform === 'win32' ? 'ping -n 30 127.0.0.1' : 'sleep 30'

/** What a shell in the named folder shows once it is ready: its prompt on Windows, the answer to `pwd` elsewhere. */
function shellPrompt(folderName: string): string {
  return process.platform === 'win32' ? `${folderName}>` : `/${folderName}`
}

/** Waits until the shown terminal's shell is ready in the named folder. */
async function waitForShell(sesh: SeshApp, tabId: string, folderName: string): Promise<void> {
  if (process.platform !== 'win32') await sesh.enter('pwd')
  await sesh.waitForScreen(tabId, shellPrompt(folderName), START_MS)
}

/** The tab of the shown sesh's terminal with this number. */
function terminalTab(sesh: SeshApp, number: number) {
  return sesh.tabRow().getByRole('tab', { name: `Terminal ${number}` })
}

/** Opens a terminal from the tab bar's "+" menu and returns its tab id once its shell is ready. */
async function openTerminal(sesh: SeshApp, seshId: string, number: number, folderName: string): Promise<string> {
  await sesh.newTerminal()
  const tabId = `${seshId}/t${number}`
  await expect(terminalTab(sesh, number)).toHaveAttribute('aria-selected', 'true')
  await waitForShell(sesh, tabId, folderName)
  return tabId
}

/** The close button on a terminal's tab. */
function closeTabButton(sesh: SeshApp, label: string) {
  return sesh.tabRow().getByRole('button', { name: `Close ${label}. Asks first while a command runs in it` })
}

test('opens terminals in the sesh folder as tabs, each shown and taking the keyboard', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  const menu = await sesh.openTabMenu()
  await expect(menu.getByRole('menuitem').filter({ hasText: 'default' })).toHaveAttribute('title', /Ctrl\+Shift\+`/)
  await sesh.page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)

  await sesh.newTerminal()
  const first = `${seshId}/t1`
  await expect(terminalTab(sesh, 1)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1'])
  await expect(terminalInput(sesh.page, first)).toBeFocused()
  // Typed while the shell starts, which runs it once it is ready, so the second shell can start meanwhile.
  if (process.platform !== 'win32') await sesh.enter('pwd')
  await sesh.enter('echo first-terminal-here')

  await sesh.page.keyboard.press('Control+Shift+Backquote')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1', 'Terminal 2'])
  await expect(terminalTab(sesh, 2)).toHaveAttribute('aria-selected', 'true')
  await sesh.waitForScreen(first, shellPrompt('support'), START_MS)
  await sesh.waitForScreen(first, 'first-terminal-here')
  await waitForShell(sesh, `${seshId}/t2`, 'support')
  await expect(terminalInput(sesh.page, `${seshId}/t2`)).toBeFocused()
})

test('switches tabs by click and by keyboard, keeping each terminal running', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const first = await openTerminal(sesh, seshId, 1, 'support')

  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).click()
  await expect(terminalInput(sesh.page, seshId)).toBeFocused()
  await sesh.enter('hello agent')
  await sesh.waitForScreen(seshId, 'You said: hello agent')
  expect(await sesh.screenText(first)).toContain('support')

  await expect(sesh.tabTerminal(first)).toBeHidden()

  await sesh.page.keyboard.press('Control+Alt+PageDown')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')
  await expect(terminalInput(sesh.page, first)).toBeFocused()
  await expect(sesh.terminal(seshId)).toBeHidden()
  await sesh.page.keyboard.press('Control+Alt+PageUp')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')
})

test('each sesh keeps its own tabs and the tab it showed', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'support'))
  await openTerminal(sesh, a, 1, 'support')
  const b = await sesh.startSesh(folder(dirs, 'vault'))
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])

  await sesh.activeEntry(a).click()
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')
  await expect(terminalInput(sesh.page, `${a}/t1`)).toBeFocused()
  await sesh.activeEntry(b).click()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
})

test('closes an idle terminal at once, asks first while a command runs, and closes the tab when the shell exits', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  // The three shells start at once. The idle one is closed last, when it is the only terminal left.
  for (const number of [1, 2, 3]) {
    await sesh.newTerminal()
    await expect(terminalTab(sesh, number)).toHaveAttribute('aria-selected', 'true')
  }
  const [idle, exiting, busy] = [1, 2, 3].map((number) => `${seshId}/t${number}`) as [string, string, string]

  await waitForShell(sesh, busy, 'support')
  await sesh.enter(LONG_COMMAND)
  await expect.poll(() => sesh.page.evaluate((id) => window.sesh.terminals.busy(id), busy), LOOK_OFTEN).toBe(true)
  await closeTabButton(sesh, 'Terminal 3').click()
  const question = sesh.page.getByRole('dialog', { name: 'Close Terminal 3?' })
  await expect(question).toBeVisible()
  await question.getByRole('button', { name: 'Close terminal' }).click()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1', 'Terminal 2'])

  await terminalTab(sesh, 2).click()
  await waitForShell(sesh, exiting, 'support')
  await sesh.enter('exit')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1'])
  await expect(sesh.tabPane(exiting)).toHaveCount(0)

  await terminalTab(sesh, 1).click()
  await waitForShell(sesh, idle, 'support')
  await closeTabButton(sesh, 'Terminal 1').click()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  await expect(sesh.page.getByRole('dialog')).toHaveCount(0)
  await expect(terminalInput(sesh.page, seshId)).toBeFocused()
})

test('floats a terminal on its own, and docks it back from its tab, its notice or its window', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const tabId = await openTerminal(sesh, seshId, 1, 'support')
  await sesh.enter('echo before-floating')
  await sesh.waitForScreen(tabId, 'before-floating')

  await sesh.tabFloatButton(tabId).click()
  const floating = await sesh.floatingPage(tabId)
  expect((await sesh.floatingWindow(tabId))?.title).toBe('Terminal 1 · support')
  expect(await sesh.floatingWindow(seshId)).toBeNull()
  await expect(terminalInput(floating)).toBeFocused()
  await floating.keyboard.type('echo from-afar')
  await floating.keyboard.press('Enter')
  await sesh.waitForScreen(tabId, 'from-afar')
  expect(await sesh.screenText(tabId)).toContain('before-floating')
  await expect(sesh.tabPane(tabId)).toContainText('This terminal is in its own window')
  await expect(sesh.tabFloatButton(tabId)).toHaveAttribute('aria-pressed', 'true')
  await expect(sesh.tabFloatButton(seshId)).toHaveAttribute('aria-pressed', 'false')

  await sesh.tabPane(tabId).getByRole('button', { name: 'Dock back' }).click()
  await expect.poll(() => sesh.floatingWindow(tabId)).toBeNull()
  await expect(sesh.tabTerminal(tabId)).toBeVisible()

  await sesh.page.keyboard.press('Control+Shift+D')
  await sesh.floatingPage(tabId)
  await sesh.page.bringToFront()
  await sesh.tabFloatButton(tabId).click()
  await expect.poll(() => sesh.floatingWindow(tabId)).toBeNull()

  await sesh.tabFloatButton(tabId).click()
  await sesh.floatingPage(tabId)
  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => new URL(w.webContents.getURL()).searchParams.get('float') === id)
      ?.close()
  }, tabId)
  await expect.poll(() => sesh.floatingWindow(tabId)).toBeNull()
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')
  await expect(terminalInput(sesh.page, tabId)).toBeFocused()
})

test('floating the conversation leaves the terminals in the main window', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const tabId = await openTerminal(sesh, seshId, 1, 'support')
  await sesh.tabFloatButton(seshId).click()
  await sesh.floatingPage(seshId)
  expect(await sesh.floatingWindow(tabId)).toBeNull()

  await sesh.tabRow().getByRole('tab', { name: 'Terminal 1' }).click()
  await expect(sesh.tabTerminal(tabId)).toBeVisible()
  await expect(terminalInput(sesh.page, tabId)).toBeFocused()
  await expect(sesh.shownTabFloatButton()).toHaveAttribute('aria-pressed', 'false')
  await expect(sesh.tabFloatButton(seshId)).toHaveAttribute('aria-pressed', 'true')
})

test('closing a sesh closes its terminals and their windows, and resuming it opens the conversation only', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const tabId = await openTerminal(sesh, seshId, 1, 'support')
  await sesh.tabFloatButton(tabId).click()
  await sesh.floatingPage(tabId)

  await sesh.headerCloseButton().click()
  const question = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  await expect(question).toContainText('Claude Code is still running in this sesh.')
  await question.getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntry(seshId)).toHaveCount(0)
  await expect.poll(() => sesh.floatingWindow(tabId)).toBeNull()

  await sesh.seshEntry(seshId).click()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
  await sesh.waitForScreen(seshId, '> ')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
})

test('an ended conversation resumes in place, keeping the terminals', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.enter('keep the refund')
  await sesh.waitForScreen(seshId, 'keep the refund')
  await openTerminal(sesh, seshId, 1, 'support')
  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).click()
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')

  await sesh.page.getByRole('status').getByRole('button', { name: 'Resume' }).click()
  await sesh.waitForScreen(seshId, 'earlier: keep the refund')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await expect(sesh.page.getByRole('status')).toHaveCount(0)
  // A terminal's tab closes when its shell ends, so the tab shows the shell still runs.
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1'])
})

test('closing a sesh asks once when a command runs in a terminal', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  const tabId = await openTerminal(sesh, seshId, 1, 'support')
  await sesh.enter(LONG_COMMAND)
  await expect.poll(() => sesh.page.evaluate((id) => window.sesh.terminals.busy(id), tabId)).toBe(true)

  await sesh.headerCloseButton().click()
  const question = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  await expect(question).toContainText('A command may still be running in a terminal of this sesh.')
  await question.getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntry(seshId)).toHaveCount(0)
})

/** The tooltip of a terminal's tab, which names its shell. */
function tabTooltip(sesh: SeshApp, label: string) {
  return sesh.tabRow().getByRole('tab', { name: label })
}

test.describe('choosing the shell', () => {
  test.skip(process.platform !== 'win32', 'Command Prompt is a Windows shell')

  test("opens another shell once from the tab bar's + menu", async ({ sesh, dirs }) => {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    const menu = await sesh.openTabMenu()
    await expect(menu.getByRole('menuitem', { name: 'New terminal with Command Prompt' })).toBeVisible()
    await menu.getByRole('menuitem', { name: 'New terminal with Command Prompt' }).click()
    await expect(menu).toHaveCount(0)
    await expect(tabTooltip(sesh, 'Terminal 1')).toHaveAttribute('title', /Command Prompt/)
    await sesh.waitForScreen(`${seshId}/t1`, 'support>', START_MS)

    const settings = await sesh.page.evaluate(() => window.sesh.settings.get())
    expect(settings.defaultShell).toBe('')
    await sesh.newTerminal()
    await expect(tabTooltip(sesh, 'Terminal 2')).not.toHaveAttribute('title', /Command Prompt/)
  })

  test('the default shell item opens the default shell from Settings, and Settings says when it is gone', async ({
    sesh,
    dirs,
  }) => {
    await sesh.startSesh(folder(dirs, 'support'))
    await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
    const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
    await dialog.getByLabel('Default shell for new terminals').selectOption({ label: 'Command Prompt' })
    await dialog.getByRole('button', { name: 'Save' }).click()
    await sesh.newTerminal()
    await expect(tabTooltip(sesh, 'Terminal 1')).toHaveAttribute('title', /Command Prompt/)

    await sesh.page.evaluate(() => window.sesh.settings.update({ defaultShell: 'C:/Gone/gone-shell' }))
    await sesh.newTerminal()
    await expect(tabTooltip(sesh, 'Terminal 2')).toHaveAttribute(
      'title',
      /Show Terminal 2, (PowerShell 7|Windows PowerShell) in/,
    )
    await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
    await expect(dialog.getByRole('status').filter({ hasText: 'gone-shell' })).toContainText(
      'gone-shell was not found on this computer',
    )
  })
})
