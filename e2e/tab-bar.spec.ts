import { expect, folder, test } from './harness'

test('a sesh with only its conversation shows the tab bar, with the head bar holding mute and close', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  const conversation = sesh.tabRow().locator(`[data-tab-id="${seshId}"]`)
  await expect(conversation.locator('[data-float-tab]')).toHaveAttribute('aria-pressed', 'false')
  // The conversation closes only with its sesh.
  await expect(conversation.locator('[data-close-tab]')).toHaveCount(0)

  await expect(sesh.header().getByRole('button', { name: /^Mute this sesh/ })).toHaveText('')
  await expect(sesh.headerCloseButton()).toHaveText('')
  await expect(sesh.headerCloseButton()).toHaveAttribute('title', /\(Ctrl\+Shift\+W\)$/)
  await expect(sesh.header().getByRole('button', { name: /^Float/ })).toHaveCount(0)
  await expect(sesh.header().getByRole('button', { name: 'Terminal', exact: true })).toHaveCount(0)

  const menu = await sesh.openTabMenu()
  await expect(menu.getByRole('menuitem', { name: /^New terminal with / }).first()).toBeVisible()
  await expect(menu.getByRole('menuitem', { name: /^Markdown file/ })).toHaveAttribute('title', /Ctrl\+Shift\+M/)
  await expect(menu.getByRole('menuitem', { name: /^Web page or bookmark/ })).toHaveAttribute('title', /Ctrl\+Shift\+O/)
  await sesh.page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
})

test('web tabs come last in the order opened, are skipped by the tab keys, and pages can be saved as bookmarks', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.openPage(seshId, 'notion.so')
  await sesh.newTerminal()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'notion.so', 'Terminal 1'])
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')

  await sesh.page.keyboard.press('Control+Alt+PageDown')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Claude' })).toHaveAttribute('aria-selected', 'true')
  await sesh.page.keyboard.press('Control+Alt+PageDown')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')

  const dialog = await sesh.openPageBox()
  const page = dialog.locator('[data-sesh-page="https://notion.so/"]')
  await expect(page).toContainText('notion.so')
  await page.getByRole('button', { name: 'Save notion.so as a bookmark' }).click()
  const form = sesh.page.getByRole('dialog', { name: 'Add a bookmark' })
  await expect(form.getByLabel('Address')).toHaveValue('https://notion.so/')
})

test('three terminals fold into a chip with the shown one beside it, reached by keyboard and closed from its menu', async ({
  sesh,
  dirs,
}) => {
  await sesh.startSesh(folder(dirs, 'support'))
  await sesh.newTerminal()
  await sesh.newTerminal()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1', 'Terminal 2'])
  await sesh.newTerminal()
  const chip = sesh.tabChip('terminal')
  await expect(chip).toHaveText('Terminals (3)')
  await expect(chip).toHaveAttribute('title', /^3 terminals\. Click to list them/)
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 3'])

  // The tab keys still reach every terminal; a folded one shows beside its chip.
  await sesh.page.keyboard.press('Control+Alt+PageDown')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  await sesh.page.keyboard.press('Control+Alt+PageDown')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1'])

  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).focus()
  await sesh.page.keyboard.press('ArrowRight')
  await expect(chip).toBeFocused()
  await sesh.page.keyboard.press('Enter')
  const menu = sesh.page.getByRole('menu', { name: 'Terminals, 3 tabs' })
  await expect(menu.locator('[data-row-main]')).toHaveText(['Terminal 1', 'Terminal 2', 'Terminal 3'])
  await expect(menu.locator('[data-row-main]').first()).toBeFocused()
  await sesh.page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(chip).toBeFocused()

  await chip.click()
  await menu.locator('[data-tab-row]').filter({ hasText: 'Terminal 2' }).locator('[data-close-tab]').click()
  await expect(chip).toHaveCount(0)
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1', 'Terminal 3'])
  // The menu went away with the focus in it, so the shown tab takes it.
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toBeFocused()
})

test('pages in their own windows fold by site, and tabs that do not fit go into the more menu, which finds one by name', async ({
  sesh,
  dirs,
}) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  for (const address of ['notion.so/a', 'notion.so/b', 'github.com', 'notion.so/c'])
    await sesh.openPage(seshId, address)
  const site = sesh.tabChip('site:notion.so')
  await expect(site).toHaveText('notion.so (3)')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'github.com'])
  await site.click()
  await expect(sesh.page.getByRole('menu', { name: 'notion.so, 3 tabs' }).locator('[data-row-main]')).toHaveCount(3)
  await sesh.page.keyboard.press('Escape')

  await sesh.newTerminal()
  await sesh.newTerminal()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'github.com', 'Terminal 1', 'Terminal 2'])
  await expect(sesh.moreTabs()).toHaveCount(0)

  // Narrowed so the bar holds the conversation and the shown tab, and no more.
  const barWidth = await sesh.tabRow().evaluate((bar) => bar.clientWidth)
  const windowWidth = await sesh.page.evaluate(() => window.outerWidth)
  await sesh.setWindowWidth(windowWidth - barWidth + 340)
  await expect(sesh.moreTabs()).toHaveText('5 more')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 2'])
  expect(await sesh.tabRow().evaluate((bar) => bar.scrollWidth <= bar.clientWidth)).toBe(true)

  await sesh.moreTabs().click()
  const menu = sesh.page.getByRole('menu', { name: 'Tabs that do not fit in the bar' })
  await expect(menu.locator('[data-row-main]')).toHaveText([
    'notion.so',
    'notion.so',
    'notion.so',
    'github.com',
    'Terminal 1',
  ])
  await sesh.page.getByRole('searchbox', { name: 'Find a tab by name' }).fill('term')
  await expect(menu.locator('[data-row-main]')).toHaveText(['Terminal 1'])
  await sesh.page.keyboard.press('ArrowDown')
  await sesh.page.keyboard.press('Enter')
  await expect(sesh.tabRow().getByRole('tab', { name: 'Terminal 1' })).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude', 'Terminal 1'])

  await sesh.setWindowWidth(windowWidth)
  await expect(sesh.moreTabs()).toHaveCount(0)
})
