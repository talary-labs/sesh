import { folder, launchSesh, test, expect, type SeshApp } from './harness'

test(
  'Ctrl+C copies a selection without interrupting, and interrupts without one',
  { tag: '@clipboard' },
  async ({ sesh, dirs }) => {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    await sesh.app.evaluate(({ clipboard }) => clipboard.writeText(''))

    // The first row reads "Fake Claude Code"; double-clicking its start selects "Fake".
    const box = await sesh.terminal(seshId).locator('.xterm-screen').boundingBox()
    if (!box) throw new Error('terminal not shown')
    await sesh.page.mouse.dblclick(box.x + 10, box.y + 8)
    await sesh.page.keyboard.press('Control+C')
    await expect.poll(() => sesh.clipboardText()).toBe('Fake')
    expect(sesh.agentLog().some((entry) => entry.type === 'interrupt')).toBe(false)

    await sesh.page.keyboard.press('Control+C')
    await expect.poll(() => sesh.agentLog().some((entry) => entry.type === 'interrupt')).toBe(true)
  },
)

test('pasting several lines reaches the agent as one block', { tag: '@clipboard' }, async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.app.evaluate(({ clipboard }) => clipboard.writeText('first line\nsecond line\nthird line'))
  await sesh.page.keyboard.press('Control+V')
  await sesh.waitForScreen(seshId, '[pasted 3 lines]')
  const pastes = sesh.agentLog().filter((entry) => entry.type === 'paste')
  expect(pastes).toHaveLength(1)
  expect(sesh.agentLog().some((entry) => entry.type === 'line')).toBe(false)

  await sesh.page.keyboard.press('Control+Shift+V')
  await expect.poll(() => sesh.agentLog().filter((entry) => entry.type === 'paste').length).toBe(2)
})

test('Escape reaches the agent', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.keyboard.press('Escape')
  await sesh.waitForScreen(seshId, '[Escape]')
})

test('Ctrl+click on a web link opens it in the browser, a named link too, with no warning', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.app.evaluate(({ shell }) => {
    const opened: string[] = []
    ;(globalThis as { opened?: string[] }).opened = opened
    shell.openExternal = (url) => {
      opened.push(url)
      return Promise.resolve()
    }
  })
  const dialogs: string[] = []
  sesh.page.on('dialog', (dialog) => {
    dialogs.push(dialog.message())
    void dialog.dismiss()
  })
  const opened = () => sesh.app.evaluate(() => (globalThis as { opened?: string[] }).opened)

  await sesh.enter('/link')
  await sesh.waitForScreen(seshId, 'See https://example.com/docs')
  await ctrlClickText(sesh, seshId, 'https://example.com/docs', /Ctrl\+click to open https:\/\/example.com\/docs/)
  await expect.poll(opened).toEqual(['https://example.com/docs'])

  await sesh.enter('/named-link')
  await sesh.waitForScreen(seshId, 'Read the guide next')
  await ctrlClickText(sesh, seshId, 'the guide', /Ctrl\+click to open https:\/\/example.com\/named/)
  await expect.poll(opened).toEqual(['https://example.com/docs', 'https://example.com/named'])
  expect(dialogs).toEqual([])
})

/** Hovers the first place `text` shows on the sesh's screen, checks the tooltip, then Ctrl+clicks it. */
async function ctrlClickText(sesh: SeshApp, seshId: string, text: string, tooltip: RegExp): Promise<void> {
  const screen = sesh.terminal(seshId).locator('.xterm-screen')
  const box = await screen.boundingBox()
  const { cols, rows } = await sesh.page.evaluate((id) => window.sesh.terminal.snapshot(id), seshId)
  if (!box) throw new Error('terminal not shown')
  const lines = (await sesh.screenText(seshId)).split('\n')
  const line = lines.findIndex((shown) => shown.includes(text))
  // A line longer than the terminal is wide, such as a long folder path, wraps onto more rows.
  const row = lines
    .slice(0, line)
    .reduce((rowsAbove, shown) => rowsAbove + Math.max(1, Math.ceil(shown.length / cols)), 0)
  const column = (lines[line] ?? '').indexOf(text) + 4
  const x = box.x + ((column + 0.5) * box.width) / cols
  const y = box.y + ((row + 0.5) * box.height) / rows

  await sesh.page.mouse.move(x, y)
  await expect(sesh.terminal(seshId)).toHaveAttribute('title', tooltip)
  await sesh.page.keyboard.down('Control')
  await sesh.page.mouse.click(x, y)
  await sesh.page.keyboard.up('Control')
}

test('the agent is told the new size when the window gets narrower', async ({ sesh, dirs }) => {
  await sesh.startSesh(folder(dirs, 'support'))
  // A size other than the one sesh opens at, so the agent hears of it even if it missed the first one.
  await sesh.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setSize(1100, 800))
  await expect.poll(() => sesh.agentLog().filter((entry) => entry.type === 'resize').length).toBeGreaterThan(0)
  const before = sesh.agentLog().findLast((entry) => entry.type === 'resize')?.cols ?? 0
  await sesh.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setSize(700, 800))
  await expect.poll(() => sesh.agentLog().findLast((entry) => entry.type === 'resize')?.cols ?? 0).toBeLessThan(before)
})

test('zoom changes the text size with the keyboard, counting every step', async ({ sesh, dirs }) => {
  await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.keyboard.press('Control+=')
  await sesh.page.keyboard.press('Control+=')
  await sesh.page.keyboard.press('Control+=')
  await expect.poll(() => sesh.page.evaluate(() => window.sesh.settings.get().then((s) => s.fontSize))).toBe(17)
  await sesh.page.keyboard.press('Control+0')
  await expect.poll(() => sesh.page.evaluate(() => window.sesh.settings.get().then((s) => s.fontSize))).toBe(14)
})

test('font and size chosen in settings apply at once and are kept after a restart', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const rows = () => sesh.page.evaluate((id) => window.sesh.terminal.snapshot(id).then((s) => s.rows), seshId)
  const rowsAt14 = await rows()
  await sesh.page.getByRole('button', { name: /^Settings/ }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByLabel('Text size').fill('18')
  await dialog.getByLabel('Terminal font').fill('monospace')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(sesh.terminal(seshId).locator('.xterm-helper-textarea')).toBeFocused()
  // Bigger text fits fewer rows in the same window, and the terminal is refitted at once.
  await expect.poll(rows).toBeLessThanOrEqual(Math.floor((rowsAt14 * 14) / 18) + 1)
  await sesh.quit()

  const restarted = await launchSesh(dirs)
  const settings = await restarted.page.evaluate(() => window.sesh.settings.get())
  expect(settings).toMatchObject({ fontSize: 18, fontFamily: 'monospace' })
})

test('F1 shows help with every shortcut', async ({ sesh }) => {
  await sesh.page.keyboard.press('F1')
  const dialog = sesh.page.getByRole('dialog', { name: 'Help and keyboard shortcuts' })
  await expect(dialog).toContainText('Ctrl+Shift+T')
  await expect(dialog).toContainText('Ctrl+Tab')
  await expect(dialog).toContainText('Shift+F10')
  await expect(dialog).toContainText('A sesh is one task')
  await sesh.page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})
