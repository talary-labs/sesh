import type { Page } from '@playwright/test'
import { folder, hostTerminals, test, expect, type SeshApp, terminalInput } from './harness'

/** Selects every row a page's terminal shows by dragging across it, and copies it with Ctrl+C. */
async function copyScreen(sesh: SeshApp, page: Page): Promise<string> {
  await sesh.app.evaluate(({ clipboard }) => clipboard.writeText(''))
  const box = await page.locator('[data-testid="terminal"] .xterm-screen').boundingBox()
  if (!box) throw new Error('terminal not shown')
  await page.mouse.move(box.x + 1, box.y + 1)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 1, box.y + box.height - 1, { steps: 5 })
  await page.mouse.up()
  await page.keyboard.press('Control+C')
  await expect.poll(() => sesh.clipboardText()).not.toBe('')
  return sesh.clipboardText()
}

/** Closes a sesh's floating window as its close button does. */
async function closeFloatingWindow(sesh: SeshApp, seshId: string): Promise<void> {
  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes(`float=${id}`))
      ?.close()
  }, seshId)
}

async function minimiseFloatingWindow(sesh: SeshApp, seshId: string): Promise<void> {
  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes(`float=${id}`))
      ?.minimize()
  }, seshId)
  await expect.poll(async () => (await sesh.floatingWindow(seshId))?.minimized).toBe(true)
}

test('floats from the Active entry, takes the keyboard, and the main window says where it is', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.floatButton(seshId).click()
  const floating = await sesh.floatingPage(seshId)
  await expect(terminalInput(floating)).toBeFocused()
  await floating.keyboard.type('hello from afar')
  await floating.keyboard.press('Enter')
  await sesh.waitForScreen(seshId, 'You said: hello from afar')

  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-floating', 'true')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.terminal(seshId)).toHaveCount(0)
  const main = sesh.page.locator(`section[data-sesh-id="${seshId}"]`)
  await expect(main).toContainText('terminal is in its own window')
  await expect(main.getByRole('button', { name: 'Dock back' })).toBeVisible()
  await expect(main.getByRole('button', { name: 'Bring forward' })).toBeVisible()
  expect((await sesh.floatingWindow(seshId))?.title).toBe('support')
})

test('the float shortcut floats the shown sesh, and docks it back from the floating window', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.keyboard.press('Control+Shift+D')
  const floating = await sesh.floatingPage(seshId)
  await expect(terminalInput(floating)).toBeFocused()

  // The window closes on the key press, so releasing the keys there fails.
  await floating.keyboard.press('Control+Shift+D').catch(() => undefined)
  await expect.poll(() => sesh.floatingWindow(seshId)).toBeNull()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-floating', 'false')
  await expect(terminalInput(sesh.page)).toBeFocused()
  await sesh.enter('back home')
  await sesh.waitForScreen(seshId, 'You said: back home')
})

test("floats and docks from the conversation's tab", async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const button = sesh.tabFloatButton(seshId)
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await expect(button).toHaveAttribute('title', /^Float the conversation in its own window \(Ctrl\+Shift\+D/)
  await button.click()
  const floating = await sesh.floatingPage(seshId)
  await expect(terminalInput(floating)).toBeFocused()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-floating', 'true')
  await expect(sesh.header().locator('[data-floating]')).toHaveAttribute('data-floating', 'true')

  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('data-floating', 'true')
  await button.click()
  await expect.poll(() => sesh.floatingWindow(seshId)).toBeNull()
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-floating', 'false')
  await expect(terminalInput(sesh.page)).toBeFocused()
})

test('clicking a floating sesh in the Active section while the list is hidden brings its window forward', async ({
  sesh,
  dirs,
}) => {
  const floatingId = await sesh.startSesh(folder(dirs, 'floating'))
  await sesh.page.keyboard.press('Control+Shift+D')
  const floating = await sesh.floatingPage(floatingId)
  await sesh.startSesh(folder(dirs, 'docked'))
  await sesh.page.keyboard.press('Control+Shift+B')
  await expect(sesh.search()).toHaveCount(0)

  await minimiseFloatingWindow(sesh, floatingId)
  await floating.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await sesh.activeEntry(floatingId).click()
  await expect.poll(async () => (await sesh.floatingWindow(floatingId))?.minimized).toBe(false)
  await expect(terminalInput(floating)).toBeFocused()
})

test('floating a sesh that is not shown leaves the shown one in place', async ({ sesh, dirs }) => {
  const behind = await sesh.startSesh(folder(dirs, 'behind'))
  const shown = await sesh.startSesh(folder(dirs, 'shown'))
  await sesh.activeEntry(behind).hover()
  await sesh.floatButton(behind).click()
  const floating = await sesh.floatingPage(behind)
  await floating.keyboard.type('to behind')
  await floating.keyboard.press('Enter')
  await sesh.waitForScreen(behind, 'You said: to behind')
  await expect(sesh.activeEntry(shown)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.terminal(shown)).toBeVisible()
})

test('an ended sesh can float, and a conversation that ends while floating says so in both windows', async ({
  sesh,
  dirs,
}) => {
  const ended = await sesh.startSesh(folder(dirs, 'ended'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(ended)).toHaveAttribute('data-state', 'ended')
  await sesh.floatButton(ended).click()
  const endedPage = await sesh.floatingPage(ended)
  await expect(endedPage.getByRole('status')).toContainText('Conversation ended')

  const ending = await sesh.startSesh(folder(dirs, 'ending'))
  await sesh.floatButton(ending).click()
  const endingPage = await sesh.floatingPage(ending)
  await endingPage.keyboard.type('/exit')
  await endingPage.keyboard.press('Enter')
  await expect(endingPage.getByRole('status')).toContainText('Conversation ended')
  await expect(sesh.activeEntry(ending)).toHaveAttribute('data-state', 'ended')
  await expect(sesh.activeEntry(ending)).toHaveAttribute('data-floating', 'true')

  await endingPage.getByRole('status').getByRole('button', { name: 'Resume' }).click()
  await expect(sesh.activeEntry(ending)).toHaveAttribute('data-state', 'running')
  await expect(endingPage.getByRole('status')).toHaveCount(0)
  await sesh.waitForScreen(ending, '> ')
})

test(
  'a reply carries on in the floating window with no gap or repeat',
  { tag: '@clipboard' },
  async ({ sesh, dirs }) => {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    await sesh.enter('/stream 60 40')
    await sesh.waitForScreen(seshId, 'stream line 40')
    await sesh.page.keyboard.press('Control+Shift+D')
    const floating = await sesh.floatingPage(seshId)
    await sesh.waitForScreen(seshId, 'stream line 60')

    const numbers = [...(await copyScreen(sesh, floating)).matchAll(/stream line (\d+)/g)].map((m) => Number(m[1]))
    const first = numbers[0] ?? 0
    // The screen holds lines from before the move (from the snapshot) and after it (live), in order, once each.
    expect(first).toBeLessThan(40)
    expect(numbers).toEqual(Array.from({ length: 61 - first }, (_, i) => first + i))
  },
)

test('a half-typed message is still there after floating', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.type('half typed')
  await sesh.floatButton(seshId).click()
  const floating = await sesh.floatingPage(seshId)
  await floating.keyboard.press('Enter')
  await sesh.waitForScreen(seshId, 'You said: half typed')
})

test(
  'the whole history can be scrolled back after floating and docking',
  { tag: '@clipboard' },
  async ({ sesh, dirs }) => {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    await sesh.enter('/flood 500')
    await sesh.waitForScreen(seshId, 'flood line 500')
    await sesh.floatButton(seshId).click()
    await sesh.floatingPage(seshId)
    await sesh.floatButton(seshId).click()
    await expect.poll(() => sesh.floatingWindow(seshId)).toBeNull()
    await expect(sesh.terminal(seshId)).toBeVisible()

    const box = await sesh.terminal(seshId).boundingBox()
    if (!box) throw new Error('terminal not shown')
    await sesh.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    // Each wheel step scrolls a few lines; 300 steps reach the top of 500 lines and the banner above them. They are
    // turned in the page, ten to a frame, as one round trip each would take most of the test's time.
    await sesh.page.evaluate(
      async ({ x, y, steps }) => {
        const target = document.elementFromPoint(x, y)
        if (!target) throw new Error('nothing under the pointer')
        for (let i = 0; i < steps; i++) {
          const wheel = new WheelEvent('wheel', {
            deltaY: -1000,
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          })
          // The terminal reads the older wheelDeltaY, which a made event leaves at 0; a real step up sets it.
          Object.defineProperty(wheel, 'wheelDeltaY', { value: 1000 })
          target.dispatchEvent(wheel)
          if (i % 10 === 9) await new Promise(requestAnimationFrame)
        }
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2, steps: 300 },
    )
    // The terminal scrolls smoothly, so the top may take a moment to arrive.
    await expect.poll(() => copyScreen(sesh, sesh.page)).toMatch(/^flood line 1$/m)
  },
)

test('closing the floating window docks it back and keeps the conversation running', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const other = await sesh.startSesh(folder(dirs, 'other'))
  await sesh.activeEntry(seshId).click()
  await sesh.page.keyboard.press('Control+Shift+D')
  await sesh.floatingPage(seshId)
  await sesh.activeEntry(other).click()

  await closeFloatingWindow(sesh, seshId)
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-floating', 'false')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'running')
  await expect(sesh.page.getByRole('dialog')).toHaveCount(0)
  await expect(terminalInput(sesh.page).first()).toBeFocused()
  await sesh.enter('still here')
  await sesh.waitForScreen(seshId, 'You said: still here')
})

test('switching to a floating sesh brings its window forward, restored; a click gives it the keyboard', async ({
  sesh,
  dirs,
}) => {
  const floatingId = await sesh.startSesh(folder(dirs, 'floating'))
  await sesh.page.keyboard.press('Control+Shift+D')
  const floating = await sesh.floatingPage(floatingId)
  const docked = await sesh.startSesh(folder(dirs, 'docked'))

  await minimiseFloatingWindow(sesh, floatingId)
  await floating.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await sesh.activeEntry(floatingId).click()
  await expect.poll(async () => (await sesh.floatingWindow(floatingId))?.minimized).toBe(false)
  await expect(terminalInput(floating)).toBeFocused()

  await sesh.activeEntry(docked).click()
  await minimiseFloatingWindow(sesh, floatingId)
  await floating.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await sesh.page.keyboard.press('Control+Tab')
  await expect(sesh.activeEntry(floatingId)).toHaveAttribute('aria-selected', 'true')
  await expect.poll(async () => (await sesh.floatingWindow(floatingId))?.minimized).toBe(false)
  // Switching by keyboard leaves the keyboard in the main window, so the next switch works too.
  await expect(terminalInput(floating)).not.toBeFocused()
  await sesh.page.keyboard.press('Control+Tab')
  await expect(sesh.activeEntry(docked)).toHaveAttribute('aria-selected', 'true')
})

test('two seshes float at once, each named after its sesh, and switching leaves the other alone', async ({
  sesh,
  dirs,
}) => {
  const first = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.page.keyboard.press('Control+Shift+D')
  const firstPage = await sesh.floatingPage(first)
  const second = await sesh.startSesh(folder(dirs, 'billing'))
  await sesh.page.keyboard.press('Control+Shift+D')
  const secondPage = await sesh.floatingPage(second)

  await firstPage.keyboard.type('/title Ticket 4821 refund')
  await firstPage.keyboard.press('Enter')
  await expect.poll(async () => (await sesh.floatingWindow(first))?.title).toBe('Ticket 4821 refund · support')
  expect((await sesh.floatingWindow(second))?.title).toBe('billing')
  await expect(firstPage.locator('header')).toContainText('Ticket 4821 refund')

  await secondPage.keyboard.type('to billing')
  await secondPage.keyboard.press('Enter')
  await sesh.waitForScreen(second, 'You said: to billing')

  const secondBefore = await sesh.floatingWindow(second)
  await sesh.activeEntry(first).click()
  await expect(terminalInput(firstPage)).toBeFocused()
  expect(await sesh.floatingWindow(second)).toEqual(secondBefore)
})

test(
  'a floating window copies, pastes and interrupts like the main window',
  { tag: '@clipboard' },
  async ({ sesh, dirs }) => {
    const seshId = await sesh.startSesh(folder(dirs, 'support'))
    await sesh.floatButton(seshId).click()
    const floating = await sesh.floatingPage(seshId)
    expect(await copyScreen(sesh, floating)).toContain('Fake Claude Code')
    expect(sesh.agentLog().some((entry) => entry.type === 'interrupt')).toBe(false)

    await sesh.app.evaluate(({ clipboard }) => clipboard.writeText('pasted\ntext'))
    await floating.keyboard.press('Control+V')
    await expect.poll(() => sesh.agentLog().filter((entry) => entry.type === 'paste').length).toBe(1)

    await floating.keyboard.press('Control+C')
    await expect.poll(() => sesh.agentLog().some((entry) => entry.type === 'interrupt')).toBe(true)
  },
)

test('zoom, font and window size reach the terminal in a floating window', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.floatButton(seshId).click()
  const floating = await sesh.floatingPage(seshId)
  await floating.keyboard.press('Control+=')
  await expect.poll(() => sesh.page.evaluate(() => window.sesh.settings.get().then((s) => s.fontSize))).toBe(15)

  const rows = () => sesh.page.evaluate((id) => window.sesh.terminal.snapshot(id).then((s) => s.rows), seshId)
  const rowsBefore = await rows()
  await sesh.page.getByRole('button', { name: /^Settings/ }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByLabel('Text size').fill('22')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect.poll(rows).toBeLessThan(rowsBefore)

  const colsBefore = sesh.agentLog().findLast((entry) => entry.type === 'resize')?.cols ?? 0
  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes(`float=${id}`))
      ?.setSize(500, 400)
  }, seshId)
  await expect
    .poll(() => sesh.agentLog().findLast((entry) => entry.type === 'resize')?.cols ?? 0)
    .toBeLessThan(colsBefore)
})

test('floating again opens the window at its last size', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.floatButton(seshId).click()
  await sesh.floatingPage(seshId)
  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.webContents.getURL().includes(`float=${id}`))
      ?.setSize(700, 500)
  }, seshId)
  // At a display scale that is not a whole number, Windows rounds a window's size by a pixel or two.
  const width = async () => (await sesh.floatingWindow(seshId))?.bounds.width ?? 0
  await expect.poll(async () => Math.abs((await width()) - 700)).toBeLessThanOrEqual(2)
  const sized = (await sesh.floatingWindow(seshId))?.bounds
  if (!sized) throw new Error('no floating window')
  expect(Math.abs(sized.height - 500)).toBeLessThanOrEqual(2)
  await closeFloatingWindow(sesh, seshId)
  await expect.poll(() => sesh.floatingWindow(seshId)).toBeNull()

  await sesh.floatButton(seshId).click()
  await sesh.floatingPage(seshId)
  const bounds = (await sesh.floatingWindow(seshId))?.bounds
  expect(bounds).toMatchObject({ width: sized.width, height: sized.height })
})

test("closing a floating sesh's Active entry asks first, then closes its window too", async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.floatButton(seshId).click()
  await sesh.floatingPage(seshId)

  await sesh.closeButton(seshId).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Close this sesh?' })
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(sesh.activeEntries()).toHaveCount(1)
  expect(await sesh.floatingWindow(seshId)).not.toBeNull()

  await sesh.closeButton(seshId).click()
  await sesh.page.getByRole('dialog', { name: 'Close this sesh?' }).getByRole('button', { name: 'Close sesh' }).click()
  await expect(sesh.activeEntries()).toHaveCount(0)
  await expect.poll(() => sesh.floatingWindow(seshId)).toBeNull()
  expect(sesh.record(seshId)).toMatchObject({ open: false })
})

test('closing sesh, with keeping seshes remembered, closes floating windows without asking and they run on', async ({
  sesh,
  dirs,
}) => {
  await sesh.page.evaluate(() => window.sesh.settings.update({ whenClosingWithSeshes: 'keep' }))
  const floatingId = await sesh.startSesh(folder(dirs, 'floating'))
  await sesh.floatButton(floatingId).click()
  await sesh.floatingPage(floatingId)
  const dockedId = await sesh.startSesh(folder(dirs, 'docked'))

  const closed = sesh.app.waitForEvent('close')
  await sesh.closeMainWindow()
  await closed
  expect((await hostTerminals(dirs)).map(({ tabId }) => tabId).sort()).toEqual([floatingId, dockedId].sort())
})

test('closing the main window with nothing running closes floating windows too', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'done'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  await sesh.floatButton(seshId).click()
  await sesh.floatingPage(seshId)
  const closed = sesh.app.waitForEvent('close')
  await sesh.closeMainWindow()
  await closed
})
