import { expect, folder, test } from './harness'

test('the search narrows Active grouped by folder, also in a collapsed group, and a hidden list narrows nothing but keeps the search', async ({
  sesh,
  dirs,
}) => {
  const refund = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.enter('/title Ticket 4821 refund')
  const notes = await sesh.startSesh(folder(dirs, 'vault'))
  await sesh
    .activeSection()
    .getByRole('button', { name: /^Group by folder is off/ })
    .click()

  // A match shows even inside an Active group the user collapsed.
  await sesh.activeGroup(folder(dirs, 'support')).locator('button[aria-expanded]').click()
  await expect(sesh.activeEntry(refund)).toHaveCount(0)
  await sesh.search().fill('refund')
  await expect(sesh.activeEntries()).toHaveCount(1)
  await expect(sesh.activeEntry(refund)).toBeVisible()
  await expect(sesh.activeSection().locator('section[data-section="active"]')).toHaveCount(1)

  await sesh.page.keyboard.press('Control+Shift+B')
  await expect(sesh.search()).toHaveCount(0)
  // Nothing is narrowed: the sesh that does not match is back, and the collapsed group is collapsed again.
  await expect(sesh.activeEntry(notes)).toBeVisible()
  await expect(sesh.activeEntry(refund)).toHaveCount(0)

  await sesh.page.keyboard.press('Control+Shift+F')
  await expect(sesh.search()).toBeFocused()
  await expect(sesh.search()).toHaveValue('refund')
  await expect(sesh.activeEntries()).toHaveCount(1)
})
