import type { Locator } from '@playwright/test'
import type { JoinPlace } from '../src/shared/splits'
import { expect, folder, test, type SeshApp, type TestDirs } from './harness'

/** The area that shows the shown sesh or the panes of the shown split. */
function area(sesh: SeshApp) {
  return sesh.page.locator('[data-split-layout]')
}

/** A sesh's pane of the shown split. */
function pane(sesh: SeshApp, seshId: string) {
  return sesh.page.locator(`section[data-pane][data-sesh-id="${seshId}"]`)
}

function paneHeader(sesh: SeshApp, seshId: string) {
  return sesh.page.locator(`[data-pane-header="${seshId}"]`)
}

/** A place to drop on the shown sesh or split, by its key, shown while a sesh is dragged. */
function zone(sesh: SeshApp, key: string) {
  return sesh.page.locator(`[data-zone="${key}"]`)
}

/** The groups of splits in the Active section. */
function groups(sesh: SeshApp) {
  return sesh.activeSection().locator('[data-split-group]')
}

function layoutSwitch(sesh: SeshApp) {
  return sesh.header().locator('[data-split-layout-switch]')
}

/** Starts one sesh per name, each in a folder of that name, and resolves to their ids in that order. */
async function startSeshes(sesh: SeshApp, dirs: TestDirs, ...names: string[]): Promise<string[]> {
  const ids: string[] = []
  for (const name of names) ids.push(await sesh.startSesh(folder(dirs, name)))
  return ids
}

/** Puts a sesh beside another without dragging, as set-up. */
async function join(sesh: SeshApp, seshId: string, target: string, place: JoinPlace = 'after'): Promise<void> {
  await sesh.page.evaluate(([id, to, where]) => window.sesh.splits.join(id, to, where), [
    seshId,
    target,
    place,
  ] as const)
}

/** One split of these seshes, in columns, in this order. */
async function splitOf(sesh: SeshApp, ...ids: string[]): Promise<void> {
  for (let index = 1; index < ids.length; index++) await join(sesh, ids[index] ?? '', ids[index - 1] ?? '')
  await expect(sesh.page.locator(`[data-split-group]:has([data-sesh-id="${ids[0]}"]) [role="tab"]`)).toHaveCount(
    ids.length,
  )
}

/** The seshes of the shown split in reading order: left to right, the top row first. */
async function paneIds(sesh: SeshApp): Promise<string[]> {
  const panes = await sesh.page.locator('section[data-pane]').evaluateAll((sections) =>
    sections.map((section) => {
      const { top, left } = section.getBoundingClientRect()
      return { id: section.getAttribute('data-sesh-id') ?? '', top: Math.round(top), left: Math.round(left) }
    }),
  )
  return panes.sort((a, b) => a.top - b.top || a.left - b.left).map(({ id }) => id)
}

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox()
  if (!found) throw new Error('nothing drawn to measure')
  return found
}

/** Drags `source` and drops it on the middle of `target`, which may show only once the drag has started. */
async function dragOnto(sesh: SeshApp, source: Locator, target: Locator, drop = true): Promise<void> {
  const from = await box(source)
  await sesh.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await sesh.page.mouse.down()
  // The first moves start the drag.
  await sesh.page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 4 })
  await expect(target).toBeVisible()
  const to = await box(target)
  await sesh.page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 6 })
  // One more move once the pointer is there, as a drag over a place that was just drawn can miss its first moves.
  await sesh.page.mouse.move(to.x + to.width / 2 + 3, to.y + to.height / 2 + 3, { steps: 2 })
  if (drop) await sesh.page.mouse.up()
}

/** Waits until the screen of a sesh's terminal is as wide as its pane, as it is a moment after the layout changes. */
async function fitted(sesh: SeshApp, ...seshIds: string[]): Promise<void> {
  for (const seshId of seshIds) {
    await expect
      .poll(async () => {
        const { cols } = await sesh.page.evaluate((id) => window.sesh.terminal.snapshot(id), seshId)
        const { width } = await box(sesh.terminal(seshId))
        // A character of the terminal is between 6 and 12 pixels wide.
        return cols * 6 < width && cols * 12 > width
      })
      .toBe(true)
  }
}

async function screenshot(sesh: SeshApp, name: string): Promise<void> {
  await sesh.page.screenshot({ path: test.info().outputPath(`${name}.png`) })
}

test('a sesh dropped on another in Active, or at the right of the shown sesh, makes two columns', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site')
  await sesh.setWindowWidth(1400)
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '0')
  await expect(layoutSwitch(sesh)).toHaveCount(0)

  // On another sesh in Active: a split of the two, the sesh dropped on at the left.
  await dragOnto(sesh, sesh.activeEntry(a), sesh.activeEntry(b), false)
  await expect(sesh.activeSection().locator('[data-drop="split"]')).toContainText('Split with this sesh')
  await sesh.page.mouse.up()
  await expect.poll(() => paneIds(sesh)).toEqual([b, a])
  await expect(groups(sesh)).toHaveCount(1)
  await expect(pane(sesh, a)).toHaveAttribute('data-pane', 'keyboard')
  await sesh.page.locator(`[data-take-out="${a}"]`).click()
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '0')
  await expect(groups(sesh)).toHaveCount(0)

  await dragOnto(sesh, sesh.activeEntry(a), zone(sesh, 'right'), false)
  await expect(zone(sesh, 'right')).toHaveAttribute('data-over', 'true')
  await expect(zone(sesh, 'right')).toHaveText('Put shop-api at the right')
  await screenshot(sesh, 'zones-on-a-sesh')
  await sesh.page.mouse.up()

  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'columns')
  await expect.poll(() => paneIds(sesh)).toEqual([b, a])
  await expect(sesh.page.locator('[data-zone]')).toHaveCount(0)
  // The dropped sesh has the keyboard, and the bar at the top names it.
  await expect(pane(sesh, a)).toHaveAttribute('data-pane', 'keyboard')
  await expect(paneHeader(sesh, a)).toHaveAttribute('data-has-keyboard', 'true')
  await expect(paneHeader(sesh, b)).toHaveAttribute('data-has-keyboard', 'false')
  await expect(sesh.header()).toContainText('shop-api')
  await sesh.enter('to the right pane')
  await sesh.waitForScreen(a, 'You said: to the right pane')
  await expect(layoutSwitch(sesh)).toHaveText('Columns')
  await expect(layoutSwitch(sesh)).toHaveAttribute('title', /^Columns layout.*Click for Tiled/)
  await screenshot(sesh, 'two-columns')

  // The button on the pane header takes the sesh out; the split of one ends.
  await sesh.page.locator(`[data-take-out="${a}"]`).click()
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '0')
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.activeEntries()).toHaveCount(2)
})

test('a drop at the left or the bottom of the shown sesh puts the sesh there', async ({ sesh, dirs }) => {
  const [a = '', b = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site')
  await dragOnto(sesh, sesh.activeEntry(a), zone(sesh, 'left'))
  await expect.poll(() => paneIds(sesh)).toEqual([a, b])
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'columns')

  await sesh.pickFromMenu(sesh.activeEntry(a), 'Take out of split')
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '0')
  // What is left of the split stays shown.
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')

  await dragOnto(sesh, sesh.activeEntry(a), zone(sesh, 'bottom'))
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  await expect.poll(() => paneIds(sesh)).toEqual([b, a])
  const top = await box(pane(sesh, b))
  const bottom = await box(pane(sesh, a))
  expect(bottom.y).toBeGreaterThan(top.y + top.height - 2)
  expect(Math.abs(bottom.width - top.width)).toBeLessThan(2)
  await expect(layoutSwitch(sesh)).toHaveText('Tiled')
  await expect(layoutSwitch(sesh)).toHaveAttribute('aria-label', /^Tiled layout.*Click for Columns/)
  await screenshot(sesh, 'two-rows')
})

test('a sesh joins a split before or after a pane or across the bottom, and a pane is moved from Active', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1400)
  await splitOf(sesh, a, b)
  await sesh.activeEntry(a).click()
  await expect.poll(() => paneIds(sesh)).toEqual([a, b])

  await dragOnto(sesh, sesh.activeEntry(c), zone(sesh, `after-${a}`), false)
  await expect(zone(sesh, `after-${a}`)).toHaveText('After shop-api')
  await expect(zone(sesh, 'bottom')).toHaveText('Across the bottom')
  await screenshot(sesh, 'zones-on-a-split')
  await sesh.page.mouse.up()
  await expect.poll(() => paneIds(sesh)).toEqual([a, c, b])
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'columns')
  await screenshot(sesh, 'three-columns')

  // A sesh of the split, dragged from Active, moves within it.
  await dragOnto(sesh, sesh.activeEntry(a), zone(sesh, `after-${b}`))
  await expect.poll(() => paneIds(sesh)).toEqual([c, b, a])

  // Across the bottom: last, and the split is tiled.
  await sesh.page.locator(`[data-take-out="${c}"]`).click()
  await expect.poll(() => paneIds(sesh)).toEqual([b, a])
  await dragOnto(sesh, sesh.activeEntry(c), zone(sesh, 'bottom'))
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  await expect.poll(() => paneIds(sesh)).toEqual([b, a, c])
  const bottom = await box(pane(sesh, c))
  const whole = await box(area(sesh))
  expect(Math.abs(bottom.width - whole.width)).toBeLessThan(2)
  await screenshot(sesh, 'three-tiled')
})

test('the menu shows a sesh beside the shown one, adds it to another split and takes it out', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  // The shown sesh cannot be shown beside itself, and says so.
  await sesh.activeEntry(c).click({ button: 'right' })
  const beside = sesh.page.getByRole('menuitem', { name: 'Show beside the shown sesh', exact: true })
  await expect(beside).toHaveAttribute('aria-disabled', 'true')
  await expect(beside).toHaveAttribute('title', /This sesh is the shown one/)
  await sesh.page.keyboard.press('Escape')

  await sesh.pickFromMenu(sesh.activeEntry(b), 'Show beside the shown sesh')
  await expect.poll(() => paneIds(sesh)).toEqual([c, b])
  await expect(pane(sesh, b)).toHaveAttribute('data-pane', 'keyboard')

  // A sesh in no split joins the split from its menu, without the window changing what it shows.
  await sesh.pickFromMenu(sesh.activeEntry(a), 'Add to the split with mobile-app, docs-site')
  await expect.poll(() => paneIds(sesh)).toEqual([c, b, a])
  await sesh.pickFromMenu(sesh.activeEntry(a), 'Take out of split')
  await expect.poll(() => paneIds(sesh)).toEqual([c, b])
})

test('one pane has the keyboard: a click, its Active entry and the pane shortcuts move it', async ({ sesh, dirs }) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1400)
  await splitOf(sesh, a, b, c)
  await sesh.activeEntry(a).click()
  await expect(pane(sesh, a)).toHaveAttribute('data-pane', 'keyboard')
  await expect(sesh.page.locator('section[data-pane="keyboard"]')).toHaveCount(1)

  await sesh.terminal(b).click()
  await expect(pane(sesh, b)).toHaveAttribute('data-pane', 'keyboard')
  await expect(sesh.activeEntry(b)).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.header()).toContainText('docs-site')
  await sesh.enter('typed in docs-site')
  await sesh.waitForScreen(b, 'You said: typed in docs-site')

  await sesh.page.keyboard.press('Control+Alt+ArrowRight')
  await expect(pane(sesh, c)).toHaveAttribute('data-pane', 'keyboard')
  await sesh.enter('typed in mobile-app')
  await sesh.waitForScreen(c, 'You said: typed in mobile-app')
  // Round at the end, and back.
  await sesh.page.keyboard.press('Control+Alt+ArrowRight')
  await expect(pane(sesh, a)).toHaveAttribute('data-pane', 'keyboard')
  await sesh.page.keyboard.press('Control+Alt+ArrowLeft')
  await expect(pane(sesh, c)).toHaveAttribute('data-pane', 'keyboard')

  // A pane shows its sesh as a sesh alone does: a new terminal opens in the pane with the keyboard only.
  await sesh.page.keyboard.press('Control+Shift+Backquote')
  await expect(sesh.tabPane(`${c}/t1`)).toBeVisible()
  await expect(sesh.tabPane(`${a}/t1`)).toHaveCount(0)

  // The help lists the pane shortcuts.
  await sesh.page.keyboard.press('F1')
  const help = sesh.page.getByRole('dialog', { name: /Help/ })
  await expect(help).toContainText('Ctrl+Alt+Right')
  await expect(help).toContainText('In a split, give the keyboard to the next pane')
  await expect(help).toContainText('A split shows two to six open seshes together')
})

test('a split is a group in Active: a sesh is dragged into a group, to another group and out', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = '', d = ''] = await startSeshes(
    sesh,
    dirs,
    'shop-api',
    'docs-site',
    'mobile-app',
    'billing',
  )
  await splitOf(sesh, a, b)
  await splitOf(sesh, c, d)
  await sesh.setWindowWidth(1400)
  const groupOf = (seshId: string) => sesh.activeSection().locator(`[data-split-group]:has([data-sesh-id="${seshId}"])`)
  await expect(groups(sesh)).toHaveCount(2)
  await expect(groupOf(a)).toHaveAttribute('aria-label', 'Split of shop-api, docs-site')
  await expect(sesh.activeEntry(a).locator('[data-split-mark="split"]')).toBeVisible()
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /In a split with docs-site/)
  // A row in a group is as high as any other.
  expect((await box(sesh.activeEntry(a))).height).toBe((await box(sesh.activeEntry(c))).height)
  await expect(groupOf(a).getByRole('tab')).toHaveCount(2)
  // The shown sesh is billing, so its group is the shown one.
  await expect(groupOf(d)).toHaveAttribute('data-shown', 'true')
  await expect(groupOf(a)).toHaveAttribute('data-shown', 'false')
  // The seshes of a split are next to each other, in pane order.
  const order = await sesh.activeIds()
  expect(order.indexOf(b) - order.indexOf(a)).toBe(1)
  expect(order.indexOf(d) - order.indexOf(c)).toBe(1)
  await screenshot(sesh, 'active-with-two-groups')

  // From one group to another: the group left with one sesh ends.
  await dragOnto(sesh, sesh.activeEntry(d), groupOf(a), false)
  await expect(groupOf(a)).toHaveAttribute('data-drop', 'join')
  await expect(groupOf(a)).toContainText('Add to this split')
  await sesh.page.mouse.up()
  await expect(groups(sesh)).toHaveCount(1)
  await expect(groupOf(a)).toHaveAttribute('aria-label', 'Split of shop-api, docs-site, billing')
  await expect.poll(() => paneIds(sesh)).toEqual([a, b, d])
  await fitted(sesh, a, b, d)
  await screenshot(sesh, 'active-with-a-group')

  // Into a group, from no split.
  await dragOnto(sesh, sesh.activeEntry(c), groupOf(a))
  await expect(groupOf(a).getByRole('tab')).toHaveCount(4)

  // Out of the group: dropped outside every group.
  await dragOnto(sesh, sesh.activeEntry(c), sesh.activeSection().locator('[data-drop-out]'))
  await expect(groupOf(a).getByRole('tab')).toHaveCount(3)
  await expect(sesh.activeEntries()).toHaveCount(4)

  // The arrow keys pass through a group as through any entries.
  const ids = await sesh.activeIds()
  await sesh.activeEntry(ids[0] ?? '').focus()
  await sesh.page.keyboard.press('ArrowDown')
  await expect(sesh.activeEntry(ids[1] ?? '')).toHaveAttribute('aria-selected', 'true')
})

test('the panes are resized by the bar between them, made equal by a double-click, and swapped by their headers', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1600)
  await splitOf(sesh, a, b, c)
  await sesh.activeEntry(a).click()
  await expect.poll(() => paneIds(sesh)).toEqual([a, b, c])
  const widthOf = async (seshId: string): Promise<number> => (await box(pane(sesh, seshId))).width
  const equal = await widthOf(a)

  // Only the two sides of the bar change, and only once the bar is let go.
  const bar = sesh.page.locator('[data-split-bar="column-0-0"]')
  const at = await box(bar)
  await sesh.page.mouse.move(at.x + 2, at.y + at.height / 2)
  await sesh.page.mouse.down()
  await sesh.page.mouse.move(at.x + 82, at.y + at.height / 2, { steps: 4 })
  expect(Math.abs((await widthOf(a)) - equal)).toBeLessThan(2)
  await sesh.page.mouse.up()
  await expect.poll(() => widthOf(a)).toBeGreaterThan(equal + 70)
  expect(Math.abs((await widthOf(c)) - equal)).toBeLessThan(2)
  expect(await widthOf(b)).toBeLessThan(equal - 70)
  // The terminal fills its pane at the new size.
  const terminal = await box(sesh.terminal(a))
  expect(terminal.width).toBeGreaterThan(equal + 50)

  // A pane stops at its least width.
  const moved = await box(bar)
  await sesh.page.mouse.move(moved.x + 2, moved.y + moved.height / 2)
  await sesh.page.mouse.down()
  await sesh.page.mouse.move(moved.x - 1200, moved.y + moved.height / 2, { steps: 4 })
  await sesh.page.mouse.up()
  await expect.poll(() => widthOf(a)).toBeLessThan(equal - 70)
  expect(await widthOf(a)).toBeGreaterThan(295)

  await bar.dblclick()
  await expect.poll(async () => Math.abs((await widthOf(a)) - (await widthOf(b)))).toBeLessThan(2)
  // From the keyboard.
  const before = await widthOf(a)
  await bar.focus()
  await sesh.page.keyboard.press('ArrowLeft')
  await expect.poll(() => widthOf(a)).toBeLessThan(before - 5)

  // Tiled, there is a bar between the two rows.
  await layoutSwitch(sesh).click()
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  const rowBar = await box(sesh.page.locator('[data-split-bar="row"]'))
  const tall = (await box(pane(sesh, c))).height
  await sesh.page.mouse.move(rowBar.x + rowBar.width / 2, rowBar.y + 2)
  await sesh.page.mouse.down()
  await sesh.page.mouse.move(rowBar.x + rowBar.width / 2, rowBar.y - 60, { steps: 4 })
  await sesh.page.mouse.up()
  await expect.poll(async () => (await box(pane(sesh, c))).height).toBeGreaterThan(tall + 50)

  // A pane dragged by its header onto another swaps the two.
  await dragOnto(sesh, paneHeader(sesh, c), zone(sesh, `swap-${a}`), false)
  await expect(zone(sesh, `swap-${a}`)).toHaveText('Swap places')
  await sesh.page.mouse.up()
  await expect.poll(() => paneIds(sesh)).toEqual([c, b, a])
  await expect(pane(sesh, c)).toHaveAttribute('data-pane', 'keyboard')
})

test('columns that do not fit the window show tiled until it is wide enough', async ({ sesh, dirs }) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1600)
  await splitOf(sesh, a, b, c)
  await sesh.activeEntry(a).click()
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'columns')
  await expect(layoutSwitch(sesh)).toHaveAttribute(
    'title',
    /^Columns layout: the 3 panes show as three columns\. Click for Tiled: two over one/,
  )

  await sesh.setWindowWidth(1000)
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  await expect.poll(() => paneIds(sesh)).toEqual([a, b, c])
  await expect(layoutSwitch(sesh)).toHaveAttribute('aria-disabled', 'true')
  await expect(layoutSwitch(sesh)).toHaveText('Tiled')
  await expect(layoutSwitch(sesh)).toHaveAttribute('title', /too narrow for 3 columns/)
  await expect(sesh.page.locator('[data-split-bar]')).toHaveCount(0)

  await sesh.setWindowWidth(1600)
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'columns')
  await expect(layoutSwitch(sesh)).toHaveAttribute('aria-disabled', 'false')
})

test('a split of six shows tiled as three over three, shrinks as seshes close, and refuses a seventh', async ({
  sesh,
  dirs,
}) => {
  const ids = await startSeshes(
    sesh,
    dirs,
    'shop-api',
    'docs-site',
    'mobile-app',
    'billing',
    'search',
    'admin-ui',
    'data-sync',
  )
  await sesh.setWindowWidth(1400)
  const six = ids.slice(0, 6)
  const seventh = ids[6] ?? ''
  await splitOf(sesh, ...six)
  await sesh.activeEntry(six[0] ?? '').click()
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '6')
  const split = (await sesh.page.evaluate(() => window.sesh.splits.list()))[0]
  await sesh.page.evaluate((id) => window.sesh.splits.setLayout(id, 'tiled'), split?.id ?? '')
  await expect(area(sesh)).toHaveAttribute('data-split-layout', 'tiled')
  await expect.poll(() => paneIds(sesh)).toEqual(six)
  const tops = await Promise.all(six.map(async (id) => Math.round((await box(pane(sesh, id))).y)))
  expect(new Set(tops.slice(0, 3)).size).toBe(1)
  expect(new Set(tops.slice(3)).size).toBe(1)
  expect(tops[3]).toBeGreaterThan(tops[0] ?? 0)
  await screenshot(sesh, 'six-tiled')

  // A seventh sesh is refused, with the reason, on the window and in its menu.
  await dragOnto(sesh, sesh.activeEntry(seventh), area(sesh), false)
  await expect(sesh.page.locator('[data-split-zones="refused"]')).toHaveText('A split holds 6 seshes at most')
  await screenshot(sesh, 'split-full')
  await sesh.page.mouse.up()
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '6')
  await sesh.activeEntry(seventh).click({ button: 'right' })
  const beside = sesh.page.getByRole('menuitem', { name: 'Show beside the shown sesh', exact: true })
  await expect(beside).toHaveAttribute('aria-disabled', 'true')
  await expect(beside).toHaveAttribute('title', 'A split holds 6 seshes at most')
  await sesh.page.keyboard.press('Escape')

  // Closing a sesh takes it out: five are three over two, the bottom row filling the width.
  await sesh.page.evaluate((id) => window.sesh.seshes.close(id), six[1] ?? '')
  await expect(area(sesh)).toHaveAttribute('data-split-panes', '5')
  const five = six.filter((_, index) => index !== 1)
  await expect.poll(() => paneIds(sesh)).toEqual(five)
  const whole = await box(area(sesh))
  const bottomLeft = await box(pane(sesh, five[3] ?? ''))
  expect(Math.abs(bottomLeft.width - whole.width / 2)).toBeLessThan(3)
  await screenshot(sesh, 'five-tiled')
})

test('a pane is maximised and all panes shown again as they were, also after a restart', async ({ sesh, dirs }) => {
  const [a = '', b = '', c = ''] = await startSeshes(sesh, dirs, 'shop-api', 'docs-site', 'mobile-app')
  await sesh.setWindowWidth(1400)
  await splitOf(sesh, a, b, c)
  await sesh.activeEntry(a).click()
  const split = (await sesh.page.evaluate(() => window.sesh.splits.list()))[0]
  await sesh.page.evaluate((id) => window.sesh.splits.setShares(id, [1], [[0.5, 0.25, 0.25]]), split?.id ?? '')
  const whole = await box(area(sesh))
  const widthOf = async (seshId: string): Promise<number> => (await box(pane(sesh, seshId))).width
  await expect.poll(() => widthOf(a)).toBeGreaterThan(whole.width * 0.45)

  // From the pane header: the pane fills the split, with the keyboard, and says so.
  await sesh.page.locator(`[data-maximise="${b}"]`).click()
  await expect(area(sesh)).toHaveAttribute('data-split-maximised', 'true')
  await expect(sesh.page.locator('section[data-pane]:visible')).toHaveCount(1)
  await expect.poll(() => widthOf(b)).toBeGreaterThan(whole.width - 3)
  await expect(paneHeader(sesh, b).locator('[data-maximised-mark]')).toHaveText('Maximised, 2 of 3')
  await expect(sesh.page.locator('[data-split-bar]')).toHaveCount(0)
  await sesh.enter('typed while maximised')
  await sesh.waitForScreen(b, 'You said: typed while maximised')
  // The group in Active still lists all three, with the maximised one marked.
  await expect(groups(sesh).getByRole('tab')).toHaveCount(3)
  await expect(sesh.activeEntry(b).locator('[data-split-mark="maximised"]')).toBeVisible()
  await expect(sesh.activeEntry(a)).toHaveAttribute('title', /Hidden while another pane is maximised/)
  await screenshot(sesh, 'maximised')

  // Another sesh of the group, from Active and by the pane shortcut, is maximised in its place.
  await sesh.activeEntry(c).click()
  await expect(paneHeader(sesh, c).locator('[data-maximised-mark]')).toHaveText('Maximised, 3 of 3')
  await sesh.page.keyboard.press('Control+Alt+ArrowRight')
  await expect(paneHeader(sesh, a).locator('[data-maximised-mark]')).toHaveText('Maximised, 1 of 3')
  await expect(sesh.activeEntry(a).locator('[data-split-mark="maximised"]')).toBeVisible()

  // Show all: the layout and the sizes are as they were.
  await sesh.page.locator(`[data-show-all="${a}"]`).click()
  await expect(area(sesh)).toHaveAttribute('data-split-maximised', 'false')
  await expect.poll(() => paneIds(sesh)).toEqual([a, b, c])
  expect((await widthOf(a)) / (await widthOf(b))).toBeCloseTo(2, 1)

  // The shortcut and a double-click on the header toggle.
  await sesh.page.keyboard.press('Control+Alt+ArrowUp')
  await expect(paneHeader(sesh, a).locator('[data-maximised-mark]')).toBeVisible()
  await sesh.page.keyboard.press('Control+Alt+ArrowUp')
  await expect(sesh.page.locator('section[data-pane]:visible')).toHaveCount(3)
  await paneHeader(sesh, b).locator('span').first().dblclick()
  await expect(paneHeader(sesh, b).locator('[data-maximised-mark]')).toHaveText('Maximised, 2 of 3')

  const next = await sesh.restart('quit')
  await expect(next.page.locator('[data-split-layout]')).toHaveAttribute('data-split-maximised', 'true')
  await expect(next.page.locator(`[data-pane-header="${b}"] [data-maximised-mark]`)).toHaveText('Maximised, 2 of 3')
  await next.page.locator(`[data-show-all="${b}"]`).click()
  await expect(next.page.locator('section[data-pane]:visible')).toHaveCount(3)
})

test('a maximised split takes no dropped sesh, and taking out its maximised pane shows the panes that are left', async ({
  sesh,
  dirs,
}) => {
  const [a = '', b = '', c = '', d = ''] = await startSeshes(
    sesh,
    dirs,
    'shop-api',
    'docs-site',
    'mobile-app',
    'billing',
  )
  await sesh.setWindowWidth(1400)
  await splitOf(sesh, a, b, c)
  await sesh.activeEntry(a).click()
  await sesh.page.locator(`[data-maximise="${b}"]`).click()
  await expect(paneHeader(sesh, b).locator('[data-maximised-mark]')).toHaveText('Maximised, 2 of 3')

  // A sesh dragged over the maximised split is told to show all panes first, and a drop changes nothing.
  await dragOnto(sesh, sesh.activeEntry(d), area(sesh), false)
  await expect(sesh.page.locator('[data-split-zones="refused"]')).toHaveText('Show all panes to add a sesh')
  await expect(sesh.page.locator('[data-zone]')).toHaveCount(0)
  await sesh.page.mouse.up()
  await expect(groups(sesh).getByRole('tab')).toHaveCount(3)
  // A hidden pane of the same split is not offered beside the shown sesh.
  await sesh.activeEntry(a).click({ button: 'right' })
  const beside = sesh.page.getByRole('menuitem', { name: 'Show beside the shown sesh', exact: true })
  await expect(beside).toHaveAttribute('aria-disabled', 'true')
  await expect(beside).toHaveAttribute('title', /already in the shown split/)
  await sesh.page.keyboard.press('Escape')

  // The maximised sesh is taken out: the two that are left both show, and neither is maximised.
  await expect(paneHeader(sesh, b).locator('[data-maximised-mark]')).toBeVisible()
  await sesh.page.locator(`[data-take-out="${b}"]`).click()
  await expect(area(sesh)).toHaveAttribute('data-split-maximised', 'false')
  await expect.poll(() => paneIds(sesh)).toEqual([a, c])
  await expect(sesh.page.locator('section[data-pane]:visible')).toHaveCount(2)
  await expect(sesh.page.locator('[data-maximised-mark]')).toHaveCount(0)
})
