import { expect, launchSesh, test, type SeshApp } from './harness'
import { dragOnto } from './split-helpers'

/** The places from the top, each as its panels and its chosen panel, such as "pinned folders/folders". */
function places(sesh: SeshApp): Promise<string[]> {
  return sesh
    .list()
    .locator('[data-panel-place]')
    .evaluateAll((elements) =>
      elements.map(
        (element) => `${element.getAttribute('data-panel-place')}/${element.getAttribute('data-shown-panel')}`,
      ),
    )
}

function place(sesh: SeshApp, panels: string) {
  return sesh.list().locator(`[data-panel-place="${panels}"]`)
}

async function height(sesh: SeshApp, panels: string): Promise<number> {
  return (await place(sesh, panels).boundingBox())?.height ?? 0
}

function title(sesh: SeshApp, name: string) {
  return sesh.list().locator('h2[data-panel-title], [role="tab"][data-panel-title]').filter({ hasText: name })
}

const STACKED = ['active/active', 'pinned/pinned', 'folders/folders']

test('panels are stacked out of the box, and the bars between them share the height', async ({ dirs }) => {
  const first = await launchSesh(dirs)
  await expect.poll(() => places(first)).toEqual(STACKED)
  await expect(title(first, 'Active')).toHaveAttribute(
    'title',
    /Drag to make a tab or move this panel, or onto a tab to put it before or after that tab; right-click/,
  )
  expect(await height(first, 'folders')).toBeGreaterThan(await height(first, 'pinned'))

  // The keyboard: the bar between Active and Pinned gives Active more height and Pinned less.
  const [active, pinned] = [await height(first, 'active'), await height(first, 'pinned')]
  const bar = first.list().getByRole('separator', { name: 'Resize Active and Pinned' })
  await bar.focus()
  await first.page.keyboard.press('ArrowDown')
  await first.page.keyboard.press('ArrowDown')
  await expect.poll(() => height(first, 'active')).toBeCloseTo(active + 32, 0)
  expect(await height(first, 'pinned')).toBeCloseTo(pinned - 32, 0)

  // The pointer: dragging the bar between Pinned and Conversations up makes Conversations taller.
  const folders = await height(first, 'folders')
  const box = await first.list().getByRole('separator', { name: 'Resize Pinned and Conversations' }).boundingBox()
  if (!box) throw new Error('no bar between Pinned and Conversations')
  await first.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await first.page.mouse.down()
  await first.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 30, { steps: 3 })
  await first.page.mouse.up()
  await expect.poll(() => height(first, 'folders')).toBeCloseTo(folders + 30, 0)

  const kept = [await height(first, 'active'), await height(first, 'pinned'), await height(first, 'folders')]
  const sesh = await first.restart()
  await expect.poll(() => places(sesh)).toEqual(STACKED)
  await expect.poll(() => height(sesh, 'active')).toBeCloseTo(kept[0] ?? 0, 0)
  expect(await height(sesh, 'pinned')).toBeCloseTo(kept[1] ?? 0, 0)
  expect(await height(sesh, 'folders')).toBeCloseTo(kept[2] ?? 0, 0)
})

test('the panel menu makes tabs, takes a panel out, moves panels and resets them', async ({ sesh }) => {
  await expect.poll(() => places(sesh)).toEqual(STACKED)

  // The top panel has nothing above it to join or move past.
  await title(sesh, 'Active').click({ button: 'right' })
  const menu = sesh.page.getByRole('menu')
  await expect(menu.getByRole('menuitem', { name: 'Move up' })).toHaveCount(0)
  await expect(menu.getByRole('menuitem', { name: 'Make a tab with the panel above' })).toHaveCount(0)
  await sesh.page.keyboard.press('Escape')

  await sesh.pickFromMenu(title(sesh, 'Pinned'), 'Make a tab with the panel above')
  await expect.poll(() => places(sesh)).toEqual(['active pinned/pinned', 'folders/folders'])
  await expect(sesh.list().getByRole('tab', { name: 'Pinned' })).toHaveAttribute('aria-selected', 'true')
  await expect(title(sesh, 'Pinned')).toBeFocused()
  await sesh
    .list()
    .getByRole('tab', { name: /^Active/ })
    .click()
  await expect(sesh.activeSection()).toContainText('No open seshes')

  await sesh.pickFromMenu(title(sesh, 'Conversations'), 'Make a tab with the panel above')
  await expect.poll(() => places(sesh)).toEqual(['active pinned folders/folders'])

  await sesh.pickFromMenu(title(sesh, 'Pinned'), 'Move out of the tabs')
  await expect.poll(() => places(sesh)).toEqual(['active folders/folders', 'pinned/pinned'])

  await sesh.pickFromMenu(title(sesh, 'Pinned'), 'Move up')
  await expect.poll(() => places(sesh)).toEqual(['pinned/pinned', 'active folders/folders'])

  await sesh.pickFromMenu(title(sesh, 'Pinned'), 'Reset panel layout')
  await expect.poll(() => places(sesh)).toEqual(STACKED)
})

test('dragging a title onto a panel makes a tab, and a tab to an edge stacks it again', async ({ sesh }) => {
  await expect.poll(() => places(sesh)).toEqual(STACKED)
  const pinned = place(sesh, 'pinned')

  // The middle of a panel makes a tab.
  const pinnedBox = await pinned.boundingBox()
  if (!pinnedBox) throw new Error('no Pinned panel')
  await title(sesh, 'Conversations').dragTo(pinned, { targetPosition: { x: 40, y: pinnedBox.height / 2 } })
  await expect.poll(() => places(sesh)).toEqual(['active/active', 'pinned folders/folders'])

  // The bottom edge of a place stacks the tab below it.
  const tabs = place(sesh, 'pinned folders')
  const tabsBox = await tabs.boundingBox()
  if (!tabsBox) throw new Error('no tabs')
  await title(sesh, 'Pinned').dragTo(tabs, { targetPosition: { x: 40, y: tabsBox.height - 4 } })
  await expect.poll(() => places(sesh)).toEqual(['active/active', 'folders/folders', 'pinned/pinned'])

  // The top edge stacks above.
  await title(sesh, 'Pinned').dragTo(place(sesh, 'active'), { targetPosition: { x: 40, y: 4 } })
  await expect.poll(() => places(sesh)).toEqual(['pinned/pinned', 'active/active', 'folders/folders'])

  // The very top of a tab is the top edge of its group, also in a short group: it stacks above, and marks it.
  await sesh.pickFromMenu(title(sesh, 'Active'), 'Make a tab with the panel above')
  await expect.poll(() => places(sesh)).toEqual(['pinned active/active', 'folders/folders'])
  const bar = sesh.list().getByRole('separator', { name: 'Resize Pinned and Active and Conversations' })
  await bar.focus()
  // The list's height differs from screen to screen, so the bar moves until the group is short, 16 px a key.
  for (let step = 0; step < 60 && (await height(sesh, 'pinned active')) >= 110; step++) await bar.press('ArrowUp')
  await expect.poll(() => height(sesh, 'pinned active')).toBeLessThan(110)
  await dragOnto(sesh, title(sesh, 'Conversations'), title(sesh, 'Active'), false, { x: 0.5, y: 0.03 })
  await expect(place(sesh, 'pinned active').locator('[data-zone="above"]')).toHaveText('Stack above')
  await expect(sesh.list().locator('[role="tab"][data-insert]')).toHaveCount(0)
  await sesh.page.mouse.up()
  await expect.poll(() => places(sesh)).toEqual(['folders/folders', 'pinned active/active'])
})

test('a tab is dragged before or after another tab, a line marks the place, and the menu moves it left and right', async ({
  sesh,
}) => {
  const tab = (name: string) => title(sesh, name)
  const marked = sesh.list().locator('[role="tab"][data-insert]')
  // A wider list, so the three titles show in full.
  const edge = sesh.page.getByRole('separator', { name: 'Resize the session list' })
  await edge.focus()
  for (let step = 0; step < 7; step++) await edge.press('ArrowRight')
  await expect.poll(async () => (await sesh.list().boundingBox())?.width ?? 0).toBeGreaterThan(400)
  await sesh.pickFromMenu(tab('Pinned'), 'Make a tab with the panel above')
  await sesh.pickFromMenu(tab('Conversations'), 'Make a tab with the panel above')
  await expect.poll(() => places(sesh)).toEqual(['active pinned folders/folders'])

  // Held over the left half of a tab, a line shows at its left; the drop puts the tab there and the chosen tab stays.
  await dragOnto(sesh, tab('Conversations'), tab('Pinned'), false, { x: 0.2, y: 0.5 })
  await expect(tab('Pinned')).toHaveAttribute('data-insert', 'before')
  await expect(sesh.list().locator('[data-zone]')).toHaveCount(0)
  await sesh.page.screenshot({ path: test.info().outputPath('list-panel-tab-order.png') })
  await sesh.page.mouse.up()
  await expect.poll(() => places(sesh)).toEqual(['active folders pinned/folders'])
  await expect(marked).toHaveCount(0)

  // The right half puts it after.
  await dragOnto(sesh, tab('Active'), tab('Conversations'), false, { x: 0.8, y: 0.5 })
  await expect(tab('Conversations')).toHaveAttribute('data-insert', 'after')
  await sesh.page.mouse.up()
  await expect.poll(() => places(sesh)).toEqual(['folders active pinned/folders'])

  // A drop that would change nothing shows no line and does nothing.
  await dragOnto(sesh, tab('Active'), tab('Pinned'), false, { x: 0.2, y: 0.5 })
  await expect(marked).toHaveCount(0)
  await sesh.page.mouse.up()
  await expect.poll(() => places(sesh)).toEqual(['folders active pinned/folders'])

  // Without a mouse: the menu key on a tab, then Move right; it is off at the end and says why.
  await tab('Active').focus()
  await sesh.page.keyboard.press('Shift+F10')
  const menu = sesh.page.getByRole('menu')
  await menu.getByRole('menuitem', { name: 'Move right', exact: true }).press('Enter')
  await expect.poll(() => places(sesh)).toEqual(['folders pinned active/folders'])
  await tab('Active').click({ button: 'right' })
  const right = menu.getByRole('menuitem', { name: 'Move right', exact: true })
  await expect(right).toHaveAttribute('aria-disabled', 'true')
  await expect(right).toHaveAttribute('title', 'This tab is the last of its tabs already')
  await expect(menu.getByRole('menuitem', { name: 'Move left', exact: true })).toHaveAttribute('aria-disabled', 'false')
  await sesh.page.keyboard.press('Escape')

  // A panel from another place joins at the tab it is dropped on, and is chosen.
  await sesh.pickFromMenu(tab('Pinned'), 'Move out of the tabs')
  await expect.poll(() => places(sesh)).toEqual(['folders active/folders', 'pinned/pinned'])
  await dragOnto(sesh, tab('Pinned'), tab('Active'), true, { x: 0.2, y: 0.5 })
  await expect.poll(() => places(sesh)).toEqual(['folders pinned active/pinned'])
})

test('tabs and the chosen tab are kept after a restart, and hiding the list shows Active alone', async ({ dirs }) => {
  const first = await launchSesh(dirs)
  await first.pickFromMenu(title(first, 'Active'), 'Make a tab with the panel below')
  await first.pickFromMenu(title(first, 'Conversations'), 'Make a tab with the panel above')
  await expect.poll(() => places(first)).toEqual(['pinned active folders/folders'])
  // An order of the tabs made afterwards is kept too.
  await first.pickFromMenu(title(first, 'Conversations'), 'Move left')
  await expect.poll(() => places(first)).toEqual(['pinned folders active/folders'])
  await first.list().getByRole('tab', { name: 'Pinned' }).click()

  const sesh = await first.restart()
  await expect.poll(() => places(sesh)).toEqual(['pinned folders active/pinned'])

  // The search box sits above the panels: the shortcut leaves the chosen tab, and each tab counts its matches.
  await sesh.page.keyboard.press('Control+Shift+F')
  await expect(sesh.search()).toBeFocused()
  await sesh.page.keyboard.type('refund')
  await expect.poll(() => places(sesh)).toEqual(['pinned folders active/pinned'])
  for (const name of ['Pinned', 'Active', 'Conversations']) {
    await expect(sesh.list().getByRole('tab', { name: new RegExp(`^${name}`) })).toContainText('0')
  }
  await sesh.search().press('Escape')
  await expect(sesh.search()).toHaveValue('')

  // With the list hidden, only Active shows, as a panel of its own.
  await sesh
    .list()
    .getByRole('tab', { name: /^Active/ })
    .click()
  await sesh
    .list()
    .getByRole('button', { name: /^Hide the pinned folders/ })
    .click()
  await expect.poll(() => places(sesh)).toEqual(['active/active'])
  await sesh.list().getByRole('button', { name: 'Show list', exact: true }).click()
  await expect.poll(() => places(sesh)).toEqual(['pinned folders active/active'])
})
