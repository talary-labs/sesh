import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Workspace } from '../src/main/restore/workspace'
import {
  expect,
  fakeBrowserFile,
  folder,
  launchSesh,
  saved,
  test,
  transcriptFile,
  type FakeBrowserFile,
  type SeshApp,
  type TestDirs,
  LOOK_OFTEN,
} from './harness'

/** Restarting starts conversations and shells again, which takes a few seconds more than a plain test. */
test.describe.configure({ timeout: 90_000 })

/** The shell can take a few seconds to start, more with a user profile. */
const SHELL_START_MS = 30_000

function changeFakeEdge(dirs: TestDirs, change: (edge: FakeBrowserFile) => FakeBrowserFile): void {
  writeFileSync(dirs.fakeEdge, JSON.stringify(change(fakeBrowserFile(dirs))))
}

function webRows(sesh: SeshApp, seshId: string) {
  return sesh.webTabs(seshId)
}

function webTitles(sesh: SeshApp, seshId: string) {
  return sesh.webTitles(seshId)
}

async function waitForShell(sesh: SeshApp, tabId: string, folderName: string): Promise<void> {
  const prompt = process.platform === 'win32' ? `${folderName}>` : '$'
  await expect.poll(() => sesh.screenText(tabId), { ...LOOK_OFTEN, timeout: SHELL_START_MS }).toContain(prompt)
}

async function setFloatingBounds(sesh: SeshApp, tabId: string, bounds: object): Promise<void> {
  await sesh.app.evaluate(
    ({ BrowserWindow }, [id, to]) => {
      BrowserWindow.getAllWindows()
        .find((w) => new URL(w.webContents.getURL()).searchParams.get('float') === id)
        ?.setBounds(to)
    },
    [tabId, bounds] as const,
  )
}

test('after closing sesh and a reboot, the open seshes come back in order with the shown one, resumed', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.enter('hello from a')
  await sesh.waitForScreen(a, 'You said: hello from a')
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  const c = await sesh.startSesh(folder(dirs, 'gamma'))
  await sesh.page.evaluate((id) => window.sesh.seshes.close(id), c)
  await sesh.activeEntry(b).click()
  await saved(dirs, (w) => w.shownSeshId === b && w.seshes.length === 2)
  const conversationA = sesh.record(a)?.conversationId ?? 'missing'
  // b started after a's message, so it is above a.
  await expect.poll(() => sesh.activeIds()).toEqual([b, a])

  const next = await sesh.restart('reboot')
  await expect.poll(() => next.activeIds()).toEqual([b, a])
  await expect(next.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await next.waitForScreen(a, `resumed ${conversationA}`)
  await next.waitForScreen(a, 'earlier: hello from a')
  await next.activeEntry(a).click()
  await next.enter('carrying on')
  await next.waitForScreen(a, 'You said: carrying on')
  await expect(next.seshEntry(c)).toBeVisible()
})

test('after a crash, a new sesh, its replaced conversation and a moved floating window come back', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.enter('first conversation')
  await sesh.waitForScreen(a, 'You said: first conversation')
  await sesh.enter('/clear')
  await expect.poll(() => sesh.record(a)?.pastConversationIds.length).toBe(1)
  await sesh.enter('second conversation')
  await sesh.waitForScreen(a, 'You said: second conversation')
  const latest = sesh.record(a)?.conversationId ?? 'missing'

  // Nothing is ever said in this one.
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await sesh.floatButton(b).click()
  await sesh.floatingPage(b)
  await setFloatingBounds(sesh, b, { x: 220, y: 160, width: 640, height: 420 })
  // As the window reports it, which on a scaled screen can differ from what was asked by a pixel or two.
  const moved = (await sesh.floatingWindow(b))?.bounds
  await saved(dirs, (w) =>
    w.floating.some(
      ({ tabId, floating, bounds }) => tabId === b && floating && JSON.stringify(bounds) === JSON.stringify(moved),
    ),
  )

  const order = await sesh.activeIds()
  const next = await sesh.restart('kill')
  await expect.poll(() => next.activeIds()).toEqual(order)
  await next.waitForScreen(a, `resumed ${latest}`)
  await next.waitForScreen(a, 'earlier: second conversation')
  expect(await next.screenText(a)).not.toContain('earlier: first conversation')
  await next.floatingPage(b)
  await expect.poll(async () => (await next.floatingWindow(b))?.bounds).toEqual(moved)
  await next.waitForScreen(b, `conversation ${sesh.record(b)?.conversationId ?? 'missing'}`)
  expect(await next.screenText(b)).not.toContain('No conversation found')
  await expect(next.restoredNote(b)).toHaveCount(0)
})

test('an ended conversation stays ended, and terminal tabs come back with the shown and floating ones', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  // Both shells start at once, as only their start is waited for.
  await sesh.newTerminal()
  await sesh.newTerminal()
  await Promise.all([waitForShell(sesh, `${a}/t1`, 'alpha'), waitForShell(sesh, `${a}/t2`, 'alpha')])
  await sesh.tabFloatButton(`${a}/t2`).click()
  await sesh.floatingPage(`${a}/t2`)
  await sesh.page.bringToFront()
  await sesh.tabRow().getByRole('tab', { name: 'Terminal 1' }).click()

  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(b)).toHaveAttribute('data-state', 'ended')
  await saved(dirs, (w) => {
    const [first, second] = w.seshes
    return first?.shownTab === 1 && first.terminals.length === 2 && second?.ended === true
  })

  const order = await sesh.activeIds()
  const next = await sesh.restart('quit')
  await expect.poll(() => next.activeIds()).toEqual(order)
  await next.activeEntry(a).click()
  await expect(next.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1', 'Terminal 2'])
  await expect(next.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')
  await waitForShell(next, `${a}/t1`, 'alpha')
  await next.floatingPage(`${a}/t2`)
  await expect(next.tabFloatButton(`${a}/t2`)).toHaveAttribute('aria-pressed', 'true')

  await next.activeEntry(b).click()
  await expect(next.restoredNote(b)).toContainText('This conversation had ended')
  await expect(next.activeEntry(b)).toHaveAttribute('data-state', 'ended')
  await expect(next.terminal(b)).toHaveCount(0)
  await expect(next.tabFloatButton(b)).toBeDisabled()
  await next.restoredNote(b).getByRole('button', { name: 'Close sesh' }).click()
  await expect.poll(() => next.activeIds()).toEqual([a])
})

test('a sesh whose folder or conversation is gone says so in its place, and comes back on try again', async ({
  sesh,
  dirs,
}) => {
  const movable = folder(dirs, 'movable')
  const a = await sesh.startSesh(movable)
  const b = await sesh.startSesh(folder(dirs, 'stays'))
  const chat = folder(dirs, 'chat')
  const c = await sesh.startSesh(chat)
  await sesh.enter('something to keep')
  await sesh.waitForScreen(c, 'You said: something to keep')
  const conversationC = sesh.record(c)?.conversationId ?? 'missing'
  await saved(dirs, (w) => w.seshes.some(({ id, kept }) => id === c && kept))
  const order = await sesh.activeIds()

  await sesh.kill()
  const away = path.join(dirs.work, 'moved-away')
  renameSync(movable, away)
  rmSync(transcriptFile(dirs, chat, conversationC))
  const next = await launchSesh(dirs)

  await expect.poll(() => next.activeIds()).toEqual(order)
  await next.activeEntry(a).click()
  await expect(next.restoredNote(a)).toContainText('cannot be found')
  await expect(next.restoredNote(a)).toContainText(movable)
  await expect(next.terminal(a)).toHaveCount(0)
  await next.waitForScreen(b, '> ')
  await next.activeEntry(c).click()
  await expect(next.restoredNote(c)).toContainText('can no longer be found')
  await expect(next.terminal(c)).toHaveCount(0)

  renameSync(away, movable)
  await next.activeEntry(a).click()
  await next.restoredNote(a).getByRole('button', { name: 'Try again' }).click()
  await expect(next.restoredNote(a)).toHaveCount(0)
  await next.waitForScreen(a, '> ')
  await expect(next.activeEntry(a)).toHaveAttribute('data-state', 'running')
  expect(await next.activeIds()).toEqual(order)
})

test('web windows still open are taken back, and those that are gone open again at their place', async ({
  sesh,
  dirs,
}) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.openPage(a, 'jira.example.com/4821')
  await sesh.openPage(a, 'notion.so')
  await expect(webTitles(sesh, a)).toHaveText(['jira.example.com', 'notion.so'])
  await saved(dirs, (w) => w.web.length === 2)

  // sesh closed, Edge left open, and the user moves a window meanwhile.
  await sesh.quit()
  const place = { x: 300, y: 200, width: 900, height: 650 }
  changeFakeEdge(dirs, (edge) => ({
    ...edge,
    windows: edge.windows.map((window) => (window.title.startsWith('notion') ? { ...window, bounds: place } : window)),
  }))
  let next = await launchSesh(dirs)
  await expect(webTitles(next, a)).toHaveText(['jira.example.com', 'notion.so'])
  expect(fakeBrowserFile(dirs).windows).toHaveLength(2)
  await saved(dirs, (w) => w.web.some(({ bounds }) => bounds?.x === place.x))

  // The user closes one window while sesh is closed.
  await next.quit()
  changeFakeEdge(dirs, (edge) => ({
    ...edge,
    windows: edge.windows.filter(({ title }) => !title.startsWith('notion')),
  }))
  next = await launchSesh(dirs)
  await expect(webTitles(next, a)).toHaveText(['jira.example.com', 'notion.so'])
  await expect
    .poll(() =>
      fakeBrowserFile(dirs)
        .windows.map(({ title }) => title.split(' ')[0])
        .sort(),
    )
    .toEqual(['jira.example.com', 'notion.so'])
  expect(fakeBrowserFile(dirs).windows.find(({ title }) => title.startsWith('notion'))?.bounds).toEqual(place)

  // A reboot: Edge's windows are all gone.
  await next.kill()
  rmSync(dirs.fakeEdge)
  next = await launchSesh(dirs)
  await expect(webTitles(next, a)).toHaveText(['jira.example.com', 'notion.so'])
  await expect.poll(() => fakeBrowserFile(dirs).windows).toHaveLength(2)
})

test('with restoring turned off sesh starts empty, and turned back on it restores again', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  await sesh.openPage(b, 'notion.so')
  await expect(webRows(sesh, b)).toHaveCount(1)
  await sesh.page.evaluate(() => window.sesh.settings.update({ restoreOnStart: false }))

  // After a reboot: running seshes would come back even with restoring off.
  let next = await sesh.restart('reboot')
  await expect(next.activeEntries()).toHaveCount(0)
  await expect(next.page.getByRole('heading', { name: 'Start a sesh' })).toBeVisible()
  await expect(next.seshEntry(a)).toBeVisible()
  await expect(next.seshEntry(b)).toBeVisible()
  expect(fakeBrowserFile(dirs).windows).toHaveLength(1)

  await next.page.evaluate(() => window.sesh.settings.update({ restoreOnStart: true }))
  const c = await next.startSesh(folder(dirs, 'gamma'))
  const d = await next.startSesh(folder(dirs, 'delta'))
  await saved(dirs, (w) => w.seshes.map(({ id }) => id).join() === [c, d].join())
  next = await next.restart('quit')
  await expect.poll(() => next.activeIds()).toEqual([d, c])
})

test('a floating window saved off every screen comes back fully on one', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  await sesh.floatButton(a).click()
  await sesh.floatingPage(a)
  await saved(dirs, (w) => w.floating.some(({ floating }) => floating))
  await sesh.kill()
  const file = path.join(dirs.userData, 'workspace.json')
  const kept = JSON.parse(readFileSync(file, 'utf8')) as { version: number; workspace: Workspace }
  kept.workspace.floating = kept.workspace.floating.map((float) => ({
    ...float,
    bounds: { x: 50_000, y: 40_000, width: 800, height: 600 },
  }))
  writeFileSync(file, JSON.stringify(kept))

  const next = await launchSesh(dirs)
  await next.floatingPage(a)
  const workArea = await next.app.evaluate(({ screen }) => screen.getPrimaryDisplay().workArea)
  await expect
    .poll(async () => {
      const bounds = (await next.floatingWindow(a))?.bounds
      return (
        bounds !== undefined &&
        bounds.x >= workArea.x &&
        bounds.y >= workArea.y &&
        bounds.x + bounds.width <= workArea.x + workArea.width &&
        bounds.y + bounds.height <= workArea.y + workArea.height
      )
    })
    .toBe(true)
})

test('a split comes back with its seshes, layout, sizes and the pane with the keyboard', async ({ sesh, dirs }) => {
  const a = await sesh.startSesh(folder(dirs, 'alpha'))
  const b = await sesh.startSesh(folder(dirs, 'beta'))
  const c = await sesh.startSesh(folder(dirs, 'gamma'))
  await sesh.page.evaluate(([id, to]) => window.sesh.splits.join(id, to, 'after'), [b, a] as const)
  await sesh.page.evaluate(([id, to]) => window.sesh.splits.join(id, to, 'bottom'), [c, b] as const)
  const split = (await sesh.page.evaluate(() => window.sesh.splits.list()))[0]
  await sesh.page.evaluate((id) => window.sesh.splits.setShares(id, [0.7, 0.3], [[0.25, 0.75], [1]]), split?.id ?? '')
  await sesh.activeEntry(b).click()
  await saved(dirs, (w) => w.shownSeshId === b && w.splits?.[0]?.rowShares[0] === 0.7)

  const next = await sesh.restart('reboot')
  const pane = (seshId: string) => next.page.locator(`section[data-pane][data-sesh-id="${seshId}"]`)
  await expect(next.page.locator('[data-split-layout]')).toHaveAttribute('data-split-layout', 'tiled')
  await expect(next.page.locator('[data-split-layout]')).toHaveAttribute('data-split-panes', '3')
  await expect(pane(b)).toHaveAttribute('data-pane', 'keyboard')
  await expect(next.activeSection().locator('[data-split-group]').getByRole('tab')).toHaveCount(3)
  const boxOf = async (seshId: string) => (await pane(seshId).boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 }
  const [left, right, bottom] = [await boxOf(a), await boxOf(b), await boxOf(c)]
  expect(right.width / left.width).toBeCloseTo(3, 0)
  expect(left.height / bottom.height).toBeCloseTo(7 / 3, 0)
  expect(bottom.y).toBeGreaterThan(left.y)
  expect(Math.abs(bottom.width - (left.width + right.width))).toBeLessThan(3)
})
