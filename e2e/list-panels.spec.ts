import { expect, launchSesh, test, type SeshApp } from './harness'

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
  await expect(title(first, 'Active')).toHaveAttribute('title', /Drag to make a tab or move this panel, right-click/)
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
})

test('tabs and the chosen tab are kept after a restart, and hiding the list shows Active alone', async ({ dirs }) => {
  const first = await launchSesh(dirs)
  await first.pickFromMenu(title(first, 'Active'), 'Make a tab with the panel below')
  await first.pickFromMenu(title(first, 'Conversations'), 'Make a tab with the panel above')
  await expect.poll(() => places(first)).toEqual(['pinned active folders/folders'])
  await first.list().getByRole('tab', { name: 'Pinned' }).click()

  const sesh = await first.restart()
  await expect.poll(() => places(sesh)).toEqual(['pinned active folders/pinned'])

  // The search box sits above the panels: the shortcut leaves the chosen tab, and each tab counts its matches.
  await sesh.page.keyboard.press('Control+Shift+F')
  await expect(sesh.search()).toBeFocused()
  await sesh.page.keyboard.type('refund')
  await expect.poll(() => places(sesh)).toEqual(['pinned active folders/pinned'])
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
  await expect.poll(() => places(sesh)).toEqual(['pinned active folders/active'])
})
