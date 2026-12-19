import type { Locator, Page } from '@playwright/test'
import { expect, saved, test, type SeshApp } from './harness'
import {
  area,
  box,
  fitted,
  groupOf,
  layoutSwitch,
  pane,
  paneHeader,
  paneIds,
  screenshot,
  splitOf,
  startSeshes,
  zone,
} from './split-helpers'

function floatsSplit(page: Page, splitId: string): boolean {
  try {
    return new URL(page.url()).searchParams.get('float') === `split:${splitId}`
  } catch {
    return false
  }
}

/** The page of a split's floating window, once it shows its panes. */
async function floatingSplitPage(sesh: SeshApp, splitId: string): Promise<Page> {
  const find = (): Page | undefined => sesh.app.windows().find((page) => !page.isClosed() && floatsSplit(page, splitId))
  await expect.poll(() => find() !== undefined).toBe(true)
  const page = find()
  if (!page) throw new Error(`no floating window for split ${splitId}`)
  await page.waitForSelector('section[data-pane]')
  return page
}

/** Whether a split has a floating window now. */
function floats(sesh: SeshApp, splitId: string): boolean {
  return sesh.app.windows().some((page) => !page.isClosed() && floatsSplit(page, splitId))
}

/** Clicks a button that closes its own window. The window can go before the click reports back, which is no fault. */
async function clickClosing(button: Locator): Promise<void> {
  await expect(button).toBeVisible()
  await button.click().catch(() => undefined)
}

/** Places a split's floating window, as the user would by moving and resizing it. */
async function placeWindow(
  sesh: SeshApp,
  splitId: string,
  bounds: { x: number; y: number; width: number; height: number },
): Promise<void> {
  await sesh.app.evaluate(
    ({ BrowserWindow }, [id, to]) => {
      const window = BrowserWindow.getAllWindows().find(
        (w) => new URL(w.webContents.getURL()).searchParams.get('float') === `split:${id}`,
      )
      window?.setBounds(to)
    },
    [splitId, bounds] as const,
  )
}

/** The bounds of a split's floating window, or null when it has none. */
function windowBounds(sesh: SeshApp, splitId: string) {
  return sesh.app.evaluate(({ BrowserWindow }, id) => {
    const window = BrowserWindow.getAllWindows().find(
      (w) => !w.isDestroyed() && new URL(w.webContents.getURL()).searchParams.get('float') === `split:${id}`,
    )
    return window ? window.getNormalBounds() : null
  }, splitId)
}

test('a split floats in a window of its own, works there as in the main window, and docks back', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1400)
  const splitId = await splitOf(sesh, a, b)
  await sesh.activeEntry(a).click()
  await expect.poll(() => paneIds(sesh)).toEqual([a, b])

  const float = sesh.header().locator('[data-float-split]')
  await expect(float).toHaveText('Float split')
  await expect(float).toHaveAttribute('title', /Float this split in a window of its own.*Ctrl\+Alt\+Down/)
  await fitted(sesh, [a, b])
  await screenshot(sesh, 'split-with-the-float-button')
  await float.click()
  const split = await floatingSplitPage(sesh, splitId)
  await placeWindow(sesh, splitId, { x: 60, y: 60, width: 1100, height: 600 })

  // The main window shows another sesh, and none of the split's.
  await expect(sesh.activeEntry(c)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.page.locator(`section[data-sesh-id="${a}"]`)).toHaveCount(0)
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '0')
  await expect(sesh.header().locator('[data-float-split]')).toHaveCount(0)
  // Active marks the group and its seshes as floating.
  await expect(groupOf(sesh, a)).toHaveAttribute('data-floating', 'true')
  await expect(sesh.activeEntry(a).locator('[data-split-floats]')).toBeVisible()
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /Its split floats in a window of its own/)

  // The floating window has the split's own bar only, and the pane that had the keyboard keeps it.
  await expect.poll(() => paneIds(split)).toEqual([a, b])
  await expect(pane(split, a)).toHaveAttribute('data-pane', 'keyboard')
  await expect(split.locator('aside')).toHaveCount(0)
  await expect(split.getByRole('button', { name: 'New sesh' })).toHaveCount(0)
  await expect(split.locator('[data-dock-split]')).toHaveText('Dock back')
  await fitted(sesh, [a, b], split)
  await screenshot(split, 'floating-split')
  await screenshot(sesh, 'main-window-beside-a-floating-split')

  // A click on a sesh of the floating group brings that window forward with the keyboard in its pane.
  await sesh.activeEntry(b).click()
  await expect(pane(split, b)).toHaveAttribute('data-pane', 'keyboard')
  await expect(sesh.activeEntry(c)).toHaveAttribute('aria-selected', 'true')
  await split.keyboard.type('typed in the floating split')
  await split.keyboard.press('Enter')
  await sesh.waitForScreen(b, 'You said: typed in the floating split')

  // The layout button, the pane keys and Maximise work there.
  await layoutSwitch(split).click()
  await expect(area(split)).toHaveAttribute('data-split-layout', 'tiled')
  await split.keyboard.press('Control+Alt+ArrowLeft')
  await expect(pane(split, a)).toHaveAttribute('data-pane', 'keyboard')
  await split.keyboard.press('Control+Alt+ArrowUp')
  await expect(paneHeader(split, a).locator('[data-maximised-mark]')).toHaveText('Maximised, 1 of 2')
  await split.locator(`[data-show-all="${a}"]`).click()
  await expect(split.locator('section[data-pane]:visible')).toHaveCount(2)

  // Dock back: the window closes, the seshes run on, and the main window shows what it showed.
  await clickClosing(split.locator('[data-dock-split]'))
  await expect.poll(() => floats(sesh, splitId)).toBe(false)
  await expect(groupOf(sesh, a)).toHaveAttribute('data-floating', 'false')
  await expect(sesh.activeEntry(c)).toHaveAttribute('aria-selected', 'true')
  await sesh.activeEntry(a).click()
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  await expect.poll(() => paneIds(sesh)).toEqual([a, b])
  await sesh.waitForScreen(b, 'You said: typed in the floating split')
})

test('two splits float at once, a sesh is dropped on one, and a floating split left with one sesh docks', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = '', d = '', e = ''] = await startSeshes(
    sesh,
    dirs,
    'shop-api',
    'docs-site',
    'mobile-app',
    'billing',
    'search',
  )
  await sesh.setWindowWidth(1400)
  const first = await splitOf(sesh, a, b)
  const second = await splitOf(sesh, c, d)
  await sesh.page.evaluate((id) => window.sesh.splits.float(id, null), first)
  await sesh.page.evaluate((id) => window.sesh.splits.float(id, null), second)
  const firstPage = await floatingSplitPage(sesh, first)
  const secondPage = await floatingSplitPage(sesh, second)
  await placeWindow(sesh, first, { x: 40, y: 40, width: 1000, height: 520 })
  await placeWindow(sesh, second, { x: 140, y: 140, width: 1000, height: 520 })
  await expect.poll(() => paneIds(firstPage)).toEqual([a, b])
  await expect.poll(() => paneIds(secondPage)).toEqual([c, d])
  // The main window shows the one sesh that is in no floating split.
  await expect(sesh.activeEntry(e)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeSection().locator('[data-split-group][data-floating="true"]')).toHaveCount(2)
  await fitted(sesh, [a, b], firstPage)
  await fitted(sesh, [c, d], secondPage)
  await screenshot(firstPage, 'floating-split-one')
  await screenshot(secondPage, 'floating-split-two')
  await screenshot(sesh, 'main-window-beside-two-floating-splits')

  // A sesh dragged from Active shows the drop zones in the floating windows too, and is dropped there.
  await sesh.page.evaluate((id) => window.sesh.splits.setDrag({ seshId: id, from: 'active' }), e)
  await expect(zone(firstPage, `after-${b}`)).toHaveText('After docs-site')
  await expect(zone(secondPage, 'bottom')).toBeVisible()
  await screenshot(firstPage, 'drop-zones-on-a-floating-split')
  await zone(firstPage, `after-${b}`).evaluate((element) => {
    const data = new DataTransfer()
    data.setData('application/x-sesh-sesh', 'dragged')
    element.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data }))
    element.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect.poll(() => paneIds(firstPage)).toEqual([a, b, e])
  await expect(pane(firstPage, e)).toHaveAttribute('data-pane', 'keyboard')
  await expect(firstPage.locator('[data-zone]')).toHaveCount(0)
  await expect(secondPage.locator('[data-zone]')).toHaveCount(0)
  // Every open sesh floats now, and the main window says so.
  await expect(sesh.page.locator('[data-all-float]')).toBeVisible()

  // Taken out in the floating window, the sesh shows in the main window again.
  await firstPage.locator(`[data-take-out="${e}"]`).click()
  await expect.poll(() => paneIds(firstPage)).toEqual([a, b])
  await expect(sesh.activeEntry(e)).toHaveAttribute('aria-selected', 'true')

  // A floating split left with one sesh ends: its window closes and the sesh is on its own, docked.
  await clickClosing(secondPage.locator(`[data-take-out="${d}"]`))
  await expect.poll(() => floats(sesh, second)).toBe(false)
  await expect(groupOf(sesh, c)).toHaveCount(0)
  await sesh.activeEntry(c).click()
  await expect(sesh.page.locator(`section[data-sesh-id="${c}"]`)).toBeVisible()
  expect(floats(sesh, first)).toBe(true)
})

test('a floating split comes back at its place after a restart, and closing its window docks it', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  const splitId = await splitOf(sesh, a, b)
  await sesh.page.evaluate(([id, shown]) => window.sesh.splits.float(id, shown), [splitId, b] as const)
  await floatingSplitPage(sesh, splitId)
  const place = { x: 120, y: 90, width: 900, height: 480 }
  await placeWindow(sesh, splitId, place)
  await saved(dirs, (w) => w.floatingSplits?.[0]?.floating === true && w.floatingSplits[0].bounds.width === 900)

  const next = await sesh.restart('quit')
  const split = await floatingSplitPage(next, splitId)
  expect(await windowBounds(next, splitId)).toEqual(place)
  await expect.poll(() => paneIds(split)).toEqual([a, b])
  await expect(pane(split, b)).toHaveAttribute('data-pane', 'keyboard')
  await expect(next.activeEntry(c)).toHaveAttribute('aria-selected', 'true')
  await expect(groupOf(next, a)).toHaveAttribute('data-floating', 'true')

  // Closing the window is docking: the seshes stay open, and the main window shows what it showed.
  await split.close()
  await expect(groupOf(next, a)).toHaveAttribute('data-floating', 'false')
  await expect(next.activeEntries()).toHaveCount(3)
  await expect(next.activeEntry(c)).toHaveAttribute('aria-selected', 'true')
  // Floated again, it opens where it was.
  await next.page.evaluate((id) => window.sesh.splits.float(id, null), splitId)
  await floatingSplitPage(next, splitId)
  expect(await windowBounds(next, splitId)).toEqual(place)
  const width = (await box(area(split.isClosed() ? await floatingSplitPage(next, splitId) : split))).width
  expect(width).toBeGreaterThan(800)
})
