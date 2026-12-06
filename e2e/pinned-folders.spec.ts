import { mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'
import type { Locator } from '@playwright/test'
import { FILE_MANAGER, cssString, folder, launchSesh, test, expect, writeConversation, type SeshApp } from './harness'

/** The pinned folders section, below the Active section. */
function pinned(sesh: SeshApp) {
  return sesh.list().getByRole('region', { name: 'Pinned folders' })
}

/** A pin's name, which collapses and expands its group, by its full folder path. */
function pin(sesh: SeshApp, pinnedFolder: string) {
  return pinned(sesh).locator(`button[data-pin=${cssString(pinnedFolder)}]`)
}

/** Starts dragging a pin by its name, moving far enough for the drag to begin before any scroll. */
async function startDrag(sesh: SeshApp, pinnedFolder: string): Promise<void> {
  const name = pin(sesh, pinnedFolder).locator(`text=${path.basename(pinnedFolder)}`)
  await name.hover()
  const box = await name.boundingBox()
  if (!box) throw new Error('The pin is not shown')
  await sesh.page.mouse.down()
  await sesh.page.mouse.move(box.x + box.width / 2 + 12, box.y + box.height / 2, { steps: 3 })
}

/** The list row holding a pin, which shows where a dragged pin lands. */
function pinRow(sesh: SeshApp, pinnedFolder: string) {
  return pinned(sesh).locator(`li:has(button[data-pin=${cssString(pinnedFolder)}])`)
}

/** Moves the held mouse over a row, at a share of its height from the top, scrolling the panel to it first. */
async function moveOver(sesh: SeshApp, row: Locator, share: number): Promise<void> {
  await row.scrollIntoViewIfNeeded()
  const box = await row.boundingBox()
  if (!box) throw new Error('The row is not shown')
  await sesh.page.mouse.move(box.x + 60, box.y + box.height * share, { steps: 4 })
  // A browser repeats dragover while the pointer rests; the test's pointer does not, so it moves once more.
  await sesh.page.mouse.move(box.x + 61, box.y + box.height * share)
}

/** A pin's tooltip: its full path on the first line, then what clicking does. */
function pinTooltip(sesh: SeshApp, pinnedFolder: string): Promise<string | null> {
  return pin(sesh, pinnedFolder).getAttribute('title')
}

/** The pinned folders, top to bottom. */
function pinOrder(sesh: SeshApp) {
  return pinned(sesh)
    .locator('button[data-pin]')
    .evaluateAll((pins) => pins.map((p) => (p as HTMLElement).dataset.pin))
}

/** Chooses an item of the Pin menu, with the folder picker answering `answer`. */
async function pinFromMenu(sesh: SeshApp, item: string, answer: string | null): Promise<void> {
  await sesh.answerFolderPicker(answer)
  await pinned(sesh).getByRole('button', { name: 'Pin', exact: true }).click()
  await sesh.page.getByRole('menuitem', { name: item, exact: true }).click()
}

async function pinFolder(sesh: SeshApp, pinnedFolder: string): Promise<void> {
  await pinFromMenu(sesh, 'Pin a folder', pinnedFolder)
  await expect(pin(sesh, pinnedFolder)).toBeVisible()
}

/** The small pin at the left of a folder or row in Pinned. */
function pinToggle(row: Locator): Locator {
  return row.locator('xpath=..').locator('[data-pin-toggle]').first()
}

/** Starts a new sesh from a pin's New sesh button. */
async function newSeshFromPin(sesh: SeshApp, pinnedFolder: string): Promise<void> {
  await sesh
    .pinGroup(pinnedFolder)
    .getByRole('button', { name: /^New sesh in this folder/ })
    .click()
}

test('shows how to pin, then pins from a folder group and from the Pin menu, once per folder', async ({ dirs }) => {
  const billing = folder(dirs, 'billing-api')
  const vault = folder(dirs, 'vault')
  const firstApi = folder(dirs, 'one', 'api')
  const secondApi = folder(dirs, 'two', 'api')
  writeConversation(dirs, { id: 'b1', cwd: billing, messages: [{ text: 'fix invoices', agoMs: 60_000 }] })
  const sesh = await launchSesh(dirs)
  try {
    await expect(pinned(sesh)).toContainText('Pin the folders you work in most')

    // From a folder group's menu, opened from the keyboard. The group shows no pin button or mark, and lists its entries.
    const group = sesh.group(billing)
    const groupName = group.locator('button[data-list-item]').first()
    await groupName.focus()
    await sesh.page.keyboard.press('Shift+F10')
    await sesh.page.getByRole('menuitem', { name: 'Pin folder', exact: true }).click()
    await expect.poll(() => pinOrder(sesh)).toEqual([billing])
    await expect(pin(sesh, billing)).toContainText('billing-api')
    await expect(group.locator('[aria-pressed]')).toHaveCount(0)
    await expect(group.locator('li')).toHaveText([/fix invoices/])

    // From the Pin menu, without starting a sesh. Cancelling the picker adds nothing.
    await pinFromMenu(sesh, 'Pin a folder', null)
    // Escape closes the menu and gives the keyboard back to the Pin button.
    const pinButton = pinned(sesh).getByRole('button', { name: 'Pin', exact: true })
    await pinButton.click()
    await expect(sesh.page.getByRole('menuitem', { name: 'Pin a folder', exact: true })).toBeFocused()
    await sesh.page.keyboard.press('Escape')
    await expect(sesh.page.getByRole('menu')).toHaveCount(0)
    await expect(pinButton).toBeFocused()
    await pinFolder(sesh, vault)
    await expect(sesh.activeEntries()).toHaveCount(0)
    await expect.poll(() => pinOrder(sesh)).toEqual([billing, vault])
    await expect(sesh.pinGroup(vault)).toContainText('No conversations in this folder.')

    // Pinning the vault again keeps its one pin in place and says so.
    await pinFromMenu(sesh, 'Pin a folder', vault + path.sep)
    await expect(pinned(sesh).getByRole('status')).toHaveText('vault is already pinned')
    await expect.poll(() => pinOrder(sesh)).toEqual([billing, vault])

    // Two folders with the same name: each pin shows its own full path on hover.
    await pinFolder(sesh, firstApi)
    await pinFolder(sesh, secondApi)
    expect((await pinTooltip(sesh, firstApi))?.startsWith(`${firstApi}\n`)).toBe(true)
    expect((await pinTooltip(sesh, secondApi))?.startsWith(`${secondApi}\n`)).toBe(true)
    await expect.poll(() => pinOrder(sesh)).toEqual([billing, vault, firstApi, secondApi])

    // Unpinning from the group's menu under Conversations.
    await sesh.pickFromMenu(groupName, 'Unpin folder')
    await expect.poll(() => pinOrder(sesh)).toEqual([vault, firstApi, secondApi])
  } finally {
    await sesh.kill()
  }
})

test('pins a folder and starts a sesh there in one step', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  await pinFromMenu(sesh, 'Pin a folder and start a sesh', support)
  await expect(sesh.activeEntries()).toHaveCount(1)
  await expect.poll(() => pinOrder(sesh)).toEqual([support])
  const seshId = await sesh.activeEntries().first().getAttribute('data-sesh-id')
  expect(sesh.record(seshId ?? '')?.folder).toBe(support)
})

test('a pin lists its folder, its Conversations group lists it too and opens in the file manager, and hiding leaves the pin whole', async ({
  dirs,
}) => {
  const support = folder(dirs, 'support')
  writeConversation(dirs, { id: 'refund', cwd: support, title: 'Refund', messages: [{ text: 'r', agoMs: 60_000 }] })
  writeConversation(dirs, { id: 'export', cwd: support, title: 'Export', messages: [{ text: 'e', agoMs: 120_000 }] })
  const sesh = await launchSesh(dirs)
  try {
    await pinFolder(sesh, support)
    await expect(sesh.pinGroup(support).locator('li')).toHaveText([/Refund/, /Export/])

    // Under Conversations the pinned folder is a plain folder group, listing its entries with no pin mark.
    const folderGroup = sesh.list().locator(`section[data-section="folders"][data-folder=${cssString(support)}]`)
    const folderToggle = folderGroup.locator('button[aria-expanded]')
    await expect(folderToggle).toContainText('support2')
    await expect(folderGroup.locator('li')).toHaveText([/Refund/, /Export/])
    await expect(folderGroup.locator('[aria-pressed]')).toHaveCount(0)

    // Its menu, and a row's menu in Pinned, open the folder in the file manager.
    await sesh.pickFromMenu(folderToggle, `Open in ${FILE_MANAGER}`)
    await sesh.pickFromMenu(
      sesh.pinGroup(support).locator('button[data-conversation-id="refund"]'),
      `Open folder in ${FILE_MANAGER}`,
    )
    await expect
      .poll(() => sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside()))
      .toEqual([support, support])
    // A folder sesh does not list is refused.
    await expect(sesh.page.evaluate(() => window.sesh.openFolder('C:\\Windows'))).rejects.toThrow(
      /not a folder sesh lists/,
    )

    // Clicking the pin's name collapses it and starts nothing.
    await pin(sesh, support).click()
    await expect(pin(sesh, support)).toHaveAttribute('aria-expanded', 'false')
    await expect(sesh.pinGroup(support).locator('li')).toHaveCount(0)
    await pin(sesh, support).click()

    // An entry hidden one by one leaves the pin; hiding the folder under Conversations does not.
    await sesh.pinGroup(support).locator('button[data-conversation-id="export"]').click({ button: 'right' })
    await sesh.page.getByRole('menuitem', { name: 'Hide', exact: true }).click()
    await expect(sesh.pinGroup(support).locator('li')).toHaveText([/Refund/])
    await folderToggle.click({ button: 'right' })
    await sesh.page.getByRole('menuitem', { name: 'Hide', exact: true }).click()
    await expect(sesh.pinGroup(support).locator('li')).toHaveText([/Refund/])
    await expect(sesh.activeEntries()).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})

test('New sesh on a pin starts one each time, listed in the pin as open; pins sit below Active, stay while searching and hide with the list', async ({
  sesh,
  dirs,
}) => {
  const vault = folder(dirs, 'vault')
  await pinFolder(sesh, vault)

  await newSeshFromPin(sesh, vault)
  await expect(sesh.activeEntries()).toHaveCount(1)
  const first = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
  await expect(sesh.activeEntry(first)).toHaveAttribute('aria-selected', 'true')
  await sesh.waitForScreen(first, '> ')
  // The new sesh takes the keyboard.
  await sesh.enter('hello from the pin')
  await sesh.waitForScreen(first, 'hello from the pin')

  await newSeshFromPin(sesh, vault)
  await expect(sesh.activeEntries()).toHaveCount(2)
  // The newer sesh is at the top.
  const second = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
  expect(second).not.toBe(first)
  expect(sesh.record(second)?.folder).toBe(vault)
  await expect(sesh.activeEntry(second)).toHaveAttribute('aria-selected', 'true')
  const firstRow = sesh.pinGroup(vault).locator(`button[data-sesh-id="${first}"]`)
  await expect(firstRow).toHaveAttribute('data-open', 'true')
  await expect(sesh.pinGroup(vault).locator(`button[data-sesh-id="${second}"]`)).toHaveAttribute('aria-current', 'true')
  // Its row in the pin switches to it.
  await firstRow.click()
  await expect(sesh.activeEntry(first)).toHaveAttribute('aria-selected', 'true')

  // Top to bottom: the search over the whole list, the Active section, then the pins.
  const top = async (locator: ReturnType<SeshApp['search']>) => (await locator.boundingBox())?.y ?? -1
  expect(await top(sesh.search())).toBeLessThan(await top(sesh.activeSection()))
  expect(await top(sesh.activeSection())).toBeLessThan(await top(pinned(sesh)))

  await sesh.search().fill('nothing matches this')
  await expect(pin(sesh, vault)).toBeVisible()
  await expect(pinned(sesh).getByRole('status').first()).toContainText(
    'No pinned conversation matches “nothing matches this”',
  )
  await expect(sesh.pinGroup(vault).locator('li')).toHaveCount(0)
  await expect(sesh.pinGroup(vault)).toContainText('No conversations in this folder match the search.')
  await sesh.search().fill('')

  await sesh.page.keyboard.press('Control+Shift+B')
  await expect(pinned(sesh)).toHaveCount(0)
  await expect(sesh.activeEntries()).toHaveCount(2)
  await sesh.page.keyboard.press('Control+Shift+B')
  await expect(pin(sesh, vault)).toBeVisible()
})

test('moves pins with the buttons, the keyboard and dragging, and unpins without touching seshes', async ({
  sesh,
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  const repos = folder(dirs, 'repos')
  for (const pinnedFolder of [support, vault, repos]) await pinFolder(sesh, pinnedFolder)
  await expect.poll(() => pinOrder(sesh)).toEqual([support, vault, repos])

  // Move repos to the top with its Move up button, twice.
  await pin(sesh, repos).hover()
  await pinned(sesh).getByRole('button', { name: 'Move repos up (Alt+Up)' }).click()
  await pinned(sesh).getByRole('button', { name: 'Move repos up (Alt+Up)' }).click()
  await expect.poll(() => pinOrder(sesh)).toEqual([repos, support, vault])

  // The keyboard: Alt+Down on a focused pin, which keeps the keyboard in its new place.
  await pin(sesh, repos).focus()
  await sesh.page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => pinOrder(sesh)).toEqual([support, repos, vault])
  await expect(pin(sesh, repos)).toBeFocused()
  await sesh.page.keyboard.press('Alt+ArrowDown')
  await expect.poll(() => pinOrder(sesh)).toEqual([support, vault, repos])

  // Pointing at a pinned folder shows its grip, which says how to reorder.
  const mouse = sesh.page.mouse
  const grip = pinRow(sesh, vault).locator('[data-grip]')
  await mouse.move(5, 5)
  await expect(grip).toHaveCSS('opacity', '0')
  await pin(sesh, vault).hover()
  await expect(grip).toHaveCSS('opacity', '1')
  await expect(grip).toHaveAttribute('title', 'Drag to reorder pinned folders; Alt+Up/Alt+Down from the keyboard')

  // Drag vault by its name: over the bottom half of repos a line shows below it and vault is dimmed.
  await startDrag(sesh, vault)
  await moveOver(sesh, pinRow(sesh, repos), 0.75)
  await expect(pinRow(sesh, repos)).toHaveAttribute('data-drop', 'below')
  await expect(pinRow(sesh, vault)).toHaveAttribute('data-dragging', 'true')
  // Just above or below itself shows no line, as the drop would not move it.
  await moveOver(sesh, pinRow(sesh, vault), 0.25)
  await expect(pinned(sesh).locator('li[data-drop]')).toHaveCount(0)
  // Dropped outside the list: no line, nothing dimmed and the same order.
  await moveOver(sesh, pinRow(sesh, support), 0.25)
  await expect(pinRow(sesh, support)).toHaveAttribute('data-drop', 'above')
  await mouse.move(5, 5, { steps: 4 })
  await expect(pinned(sesh).locator('li[data-drop]')).toHaveCount(0)
  await mouse.up()
  await expect(pinned(sesh).locator('li[data-dragging]')).toHaveCount(0)
  await expect.poll(() => pinOrder(sesh)).toEqual([support, vault, repos])

  // Escape mid-drag cancels it: no line, nothing dimmed and the same order.
  await startDrag(sesh, vault)
  await moveOver(sesh, pinRow(sesh, repos), 0.75)
  await expect(pinRow(sesh, repos)).toHaveAttribute('data-drop', 'below')
  await sesh.page.keyboard.press('Escape')
  await expect(pinned(sesh).locator('li[data-drop], li[data-dragging]')).toHaveCount(0)
  await mouse.up()
  await expect.poll(() => pinOrder(sesh)).toEqual([support, vault, repos])

  // Dropped on the bottom half of the last pin, vault goes last.
  await startDrag(sesh, vault)
  await moveOver(sesh, pinRow(sesh, repos), 0.75)
  await mouse.up()
  await expect.poll(() => pinOrder(sesh)).toEqual([support, repos, vault])

  // Dropped on the top half of support, vault goes first.
  await startDrag(sesh, vault)
  await moveOver(sesh, pinRow(sesh, support), 0.25)
  await mouse.up()
  await expect.poll(() => pinOrder(sesh)).toEqual([vault, support, repos])

  // Unpinning support leaves its seshes where they are: one open, one closed under its folder.
  const kept = await sesh.startSesh(support)
  const closed = await sesh.startSesh(support)
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(closed)).toHaveAttribute('data-state', 'ended')
  await sesh.closeButton(closed).click()
  await expect(sesh.pinGroup(support).locator('li')).toHaveCount(2)
  await expect(sesh.group(support).locator('li')).toHaveCount(2)
  await pin(sesh, support).focus()
  await sesh.page.keyboard.press('Delete')
  await expect.poll(() => pinOrder(sesh)).toEqual([vault, repos])
  await expect(sesh.group(support).locator('li')).toHaveCount(2)
  await expect(sesh.activeEntries()).toHaveCount(1)
  await expect(sesh.activeEntry(kept)).toBeVisible()

  // A folder here for its pinned conversation only has no grip, cannot be dragged and takes no drop.
  await sesh.pickFromMenu(sesh.activeEntry(kept), 'Pin conversation')
  await expect.poll(() => pinOrder(sesh)).toEqual([vault, repos, support])
  await expect(pinRow(sesh, support).locator('[data-grip]')).toHaveCount(0)
  await expect(pin(sesh, support).locator('..')).toHaveAttribute('draggable', 'false')
  await startDrag(sesh, vault)
  await moveOver(sesh, pinRow(sesh, support), 0.25)
  await expect(pinned(sesh).locator('li[data-drop]')).toHaveCount(0)
  await mouse.up()
  await expect.poll(() => pinOrder(sesh)).toEqual([vault, repos, support])
})

test('marks a missing folder, offers to unpin it, and works again when the folder is back', async ({ sesh, dirs }) => {
  const drive = folder(dirs, 'drive', 'notes')
  const other = folder(dirs, 'other')
  await pinFolder(sesh, drive)
  await pinFolder(sesh, other)

  rmSync(drive, { recursive: true })
  await expect(pin(sesh, drive)).toHaveAttribute('data-missing', 'true')

  // Opening it in the file manager says it cannot be found.
  await sesh.pickFromMenu(pin(sesh, drive), `Open in ${FILE_MANAGER}`)
  const notice = sesh.page.getByRole('dialog', { name: 'sesh needs you to know' })
  await expect(notice).toContainText(`sesh could not open ${drive}: the folder cannot be found`)
  await notice.getByRole('button', { name: 'OK' }).click()
  await expect.poll(() => pinOrder(sesh)).toEqual([drive, other])
  expect((await pinTooltip(sesh, drive))?.startsWith(`${drive}\nThis folder cannot be found`)).toBe(true)

  // New sesh on it says so, starts nothing and offers to unpin. Keeping the pin leaves it in place.
  await newSeshFromPin(sesh, drive)
  const dialog = sesh.page.getByRole('dialog', { name: 'The folder cannot be found' })
  await expect(dialog).toContainText(drive)
  // Keep pin has the keyboard: Enter keeps the pin.
  await expect(dialog.getByRole('button', { name: 'Keep pin' })).toBeFocused()
  await sesh.page.keyboard.press('Enter')
  await expect(dialog).toHaveCount(0)
  await expect(sesh.activeEntries()).toHaveCount(0)
  await expect.poll(() => pinOrder(sesh)).toEqual([drive, other])

  // The folder comes back: the pin works again without any step.
  mkdirSync(drive, { recursive: true })
  await expect(pin(sesh, drive)).toHaveAttribute('data-missing', 'false')
  await newSeshFromPin(sesh, drive)
  await expect(sesh.activeEntries()).toHaveCount(1)

  // Gone again: unpin it from the dialog. Windows cannot remove a folder a running agent works in, so end it first.
  const seshId = (await sesh.activeEntries().first().getAttribute('data-sesh-id')) ?? 'missing'
  await sesh.waitForScreen(seshId, '> ')
  await sesh.enter('/exit')
  await expect(sesh.activeEntry(seshId)).toHaveAttribute('data-state', 'ended')
  await expect(() => rmSync(drive, { recursive: true })).toPass()
  await expect(pin(sesh, drive)).toHaveAttribute('data-missing', 'true')
  await newSeshFromPin(sesh, drive)
  await sesh.page
    .getByRole('dialog', { name: 'The folder cannot be found' })
    .getByRole('button', { name: 'Unpin' })
    .click()
  await expect.poll(() => pinOrder(sesh)).toEqual([other])
  await expect(sesh.activeEntries()).toHaveCount(1)
})

test('keeps pins and their order after a restart', async ({ sesh: first, dirs }) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  await pinFolder(first, vault)
  await pinFolder(first, support)
  await pin(first, support).focus()
  await first.page.keyboard.press('Alt+ArrowUp')
  await expect.poll(() => pinOrder(first)).toEqual([support, vault])
  await first.quit()

  const sesh = await launchSesh(dirs)
  try {
    await expect.poll(() => pinOrder(sesh)).toEqual([support, vault])
    await expect(pinned(sesh)).not.toContainText('Pin the folders you work in most')
  } finally {
    await sesh.kill()
  }
})

test('pins a single conversation under its folder, alone until the folder is pinned too, and keeps it after a restart', async ({
  sesh: first,
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const a = await first.startSesh(support)
  const b = await first.startSesh(support)
  const c = await first.startSesh(support)
  const inPin = (sesh: SeshApp, seshId: string) => sesh.pinGroup(support).locator(`button[data-sesh-id="${seshId}"]`)

  // Only the pinned conversation shows, and its folder is not counted as pinned.
  await first.pickFromMenu(first.seshEntry(a), 'Pin conversation')
  await expect(inPin(first, a)).toBeVisible()
  await expect(inPin(first, b)).toHaveCount(0)
  // Hiding a pinned conversation under Conversations leaves it in Pinned, where it was pinned.
  await first.pickFromMenu(first.seshEntry(c), 'Pin conversation')
  await first.pickFromMenu(first.seshEntry(c), 'Hide')
  await expect(inPin(first, c)).toBeVisible()
  await first.pickFromMenu(inPin(first, c), 'Unpin conversation')
  await expect(inPin(first, c)).toHaveCount(0)

  // The pins in Pinned: the folder's is dim, as only its conversation is pinned; the conversation's is lit.
  await expect(pinToggle(pin(first, support))).toHaveAttribute('aria-pressed', 'false')
  await expect(pinToggle(inPin(first, a))).toHaveAttribute('aria-pressed', 'true')

  // Pinning the folder from its pin shows everything in it; a row there shows only because of the folder.
  await pinToggle(pin(first, support)).click()
  await expect(pinToggle(pin(first, support))).toHaveAttribute('aria-pressed', 'true')
  await expect(inPin(first, b)).toBeVisible()
  await expect(pinToggle(inPin(first, b))).toHaveAttribute('aria-pressed', 'false')
  // Unpinning the conversation from its menu leaves the folder.
  await first.pickFromMenu(inPin(first, a), 'Unpin conversation')
  await expect(inPin(first, a)).toBeVisible()
  await expect(pinToggle(inPin(first, a))).toHaveAttribute('aria-pressed', 'false')
  // Pinning a row from its pin keeps it after the folder is unpinned from the menu.
  await pinToggle(inPin(first, a)).click()
  await expect(pinToggle(inPin(first, a))).toHaveAttribute('aria-pressed', 'true')
  await first.pickFromMenu(pin(first, support), 'Unpin folder')
  await expect(inPin(first, a)).toBeVisible()
  await expect(inPin(first, b)).toHaveCount(0)
  await pinToggle(inPin(first, a)).click()
  await expect(pin(first, support)).toHaveCount(0)

  // The header's pin switch pins the shown sesh, and its Active row's menu can unpin it.
  await first.activeEntry(c).click()
  const headerPin = first.page.locator('[data-pin-conversation]')
  await expect(headerPin).toHaveAttribute('aria-pressed', 'false')
  await headerPin.click()
  await expect(headerPin).toHaveAttribute('aria-pressed', 'true')
  await expect(inPin(first, c)).toBeVisible()
  await first.pickFromMenu(first.activeEntry(c), 'Unpin conversation')
  await expect(headerPin).toHaveAttribute('aria-pressed', 'false')
  await expect(inPin(first, c)).toHaveCount(0)

  await first.pickFromMenu(first.seshEntry(b), 'Pin conversation')
  await expect(inPin(first, b)).toBeVisible()
  await first.quit()

  const sesh = await launchSesh(dirs)
  try {
    await expect(inPin(sesh, b)).toBeVisible()
    await expect(inPin(sesh, a)).toHaveCount(0)
    // Unpinning the last conversation of a folder that is not pinned takes the folder out of Pinned.
    await sesh.pickFromMenu(inPin(sesh, b), 'Unpin conversation')
    await expect(pin(sesh, support)).toHaveCount(0)
  } finally {
    await sesh.kill()
  }
})
