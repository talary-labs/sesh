import { expect, folder, launchSesh, test, writeConversation } from './harness'

const HOUR = 3_600_000

test('the Conversations panel shows one list with grouping off, each row naming its folder, kept after a restart', async ({
  dirs,
}) => {
  const support = folder(dirs, 'support')
  const vault = folder(dirs, 'vault')
  writeConversation(dirs, {
    id: 'refund',
    cwd: support,
    title: 'Refund 4821',
    messages: [{ text: 'x', agoMs: 2 * HOUR }],
  })
  writeConversation(dirs, { id: 'notes', cwd: vault, title: 'Meeting notes', messages: [{ text: 'x', agoMs: HOUR }] })
  writeConversation(dirs, {
    id: 'login',
    cwd: support,
    title: 'Login loop',
    messages: [{ text: 'x', agoMs: 3 * HOUR }],
  })
  let sesh = await launchSesh(dirs)
  try {
    const panel = sesh.list().getByRole('heading', { name: 'Conversations', exact: true })
    await expect(panel).toBeVisible()
    const toggle = sesh.list().getByRole('button', { name: /^Group by folder is on\. Click to show every sesh/ })
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => sesh.groupNames()).toEqual([vault, support])

    await toggle.click()
    const flat = sesh.list().locator('[data-flat-list]').first()
    await expect(flat.locator('li')).toHaveText([/Meeting notes.*vault/, /Refund 4821.*support/, /Login loop.*support/])
    await expect.poll(() => sesh.groupNames()).toEqual([])
    const off = sesh.list().getByRole('button', { name: /^Group by folder is off\. Click to group the seshes/ })
    await expect(off).toHaveAttribute('aria-pressed', 'false')

    sesh = await sesh.restart()
    await expect(sesh.list().locator('[data-flat-list]').first().locator('li')).toHaveCount(3)
    await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
    const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
    await expect(dialog.getByRole('checkbox', { name: 'Group the Conversations panel by folder' })).not.toBeChecked()
  } finally {
    await sesh.kill()
  }
})
