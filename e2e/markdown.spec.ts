import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Page } from '@playwright/test'
import type { Workspace } from '../src/main/restore/workspace'
import { FILE_MANAGER, expect, folder, isFloatingUrl, launchSesh, test, type SeshApp } from './harness'

/** A one-pixel PNG picture. */
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

const PLAN = `# The plan

Some *text* to read, and a [pull request](https://dev.example.com/pr/7).
See [the design](notes/design.md) and [the end](#next-steps).

| Step | Who |
| ---- | --- |
| One  | Ann |

- [x] Written
- [ ] Reviewed

<script>window.ran = true</script>

[run me](javascript:window.ran=true)

![beside](beside.png)

![outside](../outside/secret.png)

## Next steps

Done.
`

/** Makes the file picker answer with `file`, or cancel when it is null, and keep the options it was shown with. */
async function answerFilePicker(sesh: SeshApp, file: string | null): Promise<void> {
  await sesh.app.evaluate(({ dialog }, answer) => {
    const shown = globalThis as { pickerOptions?: unknown }
    dialog.showOpenDialog = (...args: unknown[]) => {
      shown.pickerOptions = args.at(-1)
      return Promise.resolve(
        answer === null ? { canceled: true, filePaths: [] } : { canceled: false, filePaths: [answer] },
      )
    }
  }, file)
}

function pickerOptions(sesh: SeshApp) {
  return sesh.app.evaluate(() => (globalThis as { pickerOptions?: { defaultPath?: string } }).pickerOptions)
}

/** The "+" menu's item that opens a Markdown file, with the menu opened. */
async function markdownItem(sesh: SeshApp) {
  const menu = await sesh.openTabMenu()
  return menu.getByRole('menuitem', { name: /^Markdown file/ })
}

function view(sesh: SeshApp | Page, tabId: string) {
  const page = 'page' in sesh ? sesh.page : sesh
  return page.locator(`[data-markdown-tab-id="${tabId}"]`)
}

/** A sesh in "support" holding plan.md, a picture beside it, and a picture in a folder outside the sesh. */
async function seshWithPlan(sesh: SeshApp, dirs: SeshApp['dirs']) {
  const work = folder(dirs, 'support')
  folder(dirs, 'support', 'notes')
  const outside = folder(dirs, 'outside')
  writeFileSync(path.join(work, 'plan.md'), PLAN)
  writeFileSync(path.join(work, 'notes', 'design.md'), '# Design\n')
  writeFileSync(path.join(work, 'beside.png'), PIXEL)
  writeFileSync(path.join(outside, 'secret.png'), PIXEL)
  const seshId = await sesh.startSesh(work)
  return { work, seshId, plan: path.join(work, 'plan.md') }
}

async function openFromMenu(sesh: SeshApp, file: string): Promise<void> {
  await answerFilePicker(sesh, file)
  await (await markdownItem(sesh)).click()
}

async function floatingMarkdownPage(sesh: SeshApp, tabId: string): Promise<Page> {
  const find = (): Page | undefined => sesh.app.windows().find((page) => isFloatingUrl(page.url(), tabId))
  await expect.poll(() => find() !== undefined).toBe(true)
  const page = find()
  if (!page) throw new Error(`no floating window for ${tabId}`)
  await page.waitForSelector(`[data-markdown-tab-id="${tabId}"]`)
  return page
}

test('the + menu opens a Markdown file from the sesh folder as a formatted tab, once', async ({ sesh, dirs }) => {
  const { work, seshId, plan } = await seshWithPlan(sesh, dirs)
  await expect(await markdownItem(sesh)).toHaveAttribute('title', /Ctrl\+Shift\+M/)
  await sesh.page.keyboard.press('Escape')

  await answerFilePicker(sesh, null)
  await (await markdownItem(sesh)).click()
  expect((await pickerOptions(sesh))?.defaultPath).toBe(work)
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])

  await openFromMenu(sesh, plan)
  const tabId = `${seshId}/m1`
  const tab = sesh.tabRow().getByRole('tab', { name: 'plan.md' })
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  await expect(tab).toHaveAttribute('title', new RegExp(plan.replace(/\\/g, '\\\\')))
  const shown = view(sesh, tabId)
  await expect(shown.getByRole('heading', { name: 'The plan' })).toBeVisible()
  await expect(shown.getByRole('table')).toContainText('Ann')
  await expect(shown.getByRole('checkbox')).toHaveCount(2)
  await expect(shown.getByRole('checkbox').first()).toBeChecked()

  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).click()
  await openFromMenu(sesh, plan)
  await expect(tab).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.tabRow().getByRole('tab')).toHaveCount(2)
})

test('a Markdown tab follows its file, says when it is gone, shows it in its folder, and closes without touching it', async ({
  sesh,
  dirs,
}) => {
  const { seshId, plan } = await seshWithPlan(sesh, dirs)
  await openFromMenu(sesh, plan)
  const shown = view(sesh, `${seshId}/m1`)
  await expect(shown).toContainText('Some text to read')

  const showInFolder = sesh.tabRow().locator(`[data-show-in-folder="${seshId}/m1"]`)
  await expect(showInFolder).toHaveAttribute('title', `Show in ${FILE_MANAGER}: ${plan}`)
  await showInFolder.click()
  await expect.poll(() => sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())).toEqual([plan])

  writeFileSync(plan, `${PLAN}\n## Added by the agent\n`)
  await expect(shown.getByRole('heading', { name: 'Added by the agent' })).toBeVisible()

  // Saved the way editors do: a new file renamed over the old one.
  writeFileSync(`${plan}.tmp`, '# Replaced\n')
  renameSync(`${plan}.tmp`, plan)
  await expect(shown.getByRole('heading', { name: 'Replaced' })).toBeVisible()

  rmSync(plan)
  await expect(shown).toContainText('The file cannot be found')
  await expect(shown).toContainText(plan)
  await showInFolder.click()
  const notice = sesh.page.getByRole('dialog', { name: 'sesh needs you to know' })
  await expect(notice).toContainText('sesh could not show plan.md: the file cannot be found')
  await notice.getByRole('button', { name: 'OK' }).click()
  writeFileSync(plan, '# Back again\n')
  await expect(shown.getByRole('heading', { name: 'Back again' })).toBeVisible()

  await sesh
    .tabRow()
    .getByRole('button', { name: /Close plan\.md/ })
    .click()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  expect(readFileSync(plan, 'utf8')).toBe('# Back again\n')
})

test('links open web pages and Markdown tabs, scripts stay text, and only nearby pictures show', async ({
  sesh,
  dirs,
}) => {
  const { seshId, plan } = await seshWithPlan(sesh, dirs)
  await openFromMenu(sesh, plan)
  const shown = view(sesh, `${seshId}/m1`)
  await expect(shown).toContainText('<script>window.ran = true</script>')

  // A script address is no link at all.
  await expect(shown.getByRole('link', { name: 'run me' })).toHaveCount(0)
  await shown.getByText('run me').click()
  await shown.getByRole('link', { name: 'pull request' }).click()
  await expect
    .poll(async () => (await sesh.page.evaluate(() => window.sesh.web.list())).map(({ address }) => address))
    .toEqual(['https://dev.example.com/pr/7'])
  expect(await sesh.page.evaluate(() => (window as { ran?: boolean }).ran)).toBeUndefined()

  const beside = shown.getByRole('img', { name: 'beside' })
  await expect.poll(() => beside.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1)
  await expect(shown.getByText('outside', { exact: true })).toHaveAttribute('title', /Picture not shown/)

  await shown.getByRole('link', { name: 'the design' }).click()
  await expect(sesh.tabRow().getByRole('tab', { name: 'design.md' })).toHaveAttribute('aria-selected', 'true')
})

test('a Markdown tab floats with its file and docks back', async ({ sesh, dirs }) => {
  const { seshId, plan } = await seshWithPlan(sesh, dirs)
  await openFromMenu(sesh, plan)
  const tabId = `${seshId}/m1`
  await sesh.tabFloatButton(tabId).click()
  const floating = await floatingMarkdownPage(sesh, tabId)
  expect((await sesh.floatingWindow(tabId))?.title).toBe('plan.md · support')
  await expect(sesh.tabPane(tabId)).toContainText('This Markdown file is in its own window')

  writeFileSync(plan, '# Changed while floating\n')
  await expect(view(floating, tabId).getByRole('heading', { name: 'Changed while floating' })).toBeVisible()

  await sesh.app.evaluate(({ BrowserWindow }, id) => {
    BrowserWindow.getAllWindows()
      .find((w) => new URL(w.webContents.getURL()).searchParams.get('float') === id)
      ?.close()
  }, tabId)
  await expect.poll(() => sesh.floatingWindow(tabId)).toBeNull()
  await expect(view(sesh, tabId).getByRole('heading', { name: 'Changed while floating' })).toBeVisible()
})

test('the agent opens a Markdown file in its own sesh with sesh-open, and is told so', async ({ sesh, dirs }) => {
  const other = await sesh.startSesh(folder(dirs, 'other'))
  const { work, seshId, plan } = await seshWithPlan(sesh, dirs)
  const output = await sesh.agentRuns(seshId, 'sesh-open plan.md')
  expect(output).toContain(`Opened ${plan} as a Markdown tab of this sesh.`)
  await expect(sesh.tabRow().getByRole('tab', { name: 'plan.md' })).toHaveAttribute('aria-selected', 'true')
  await expect(view(sesh, `${seshId}/m1`).getByRole('heading', { name: 'The plan' })).toBeVisible()
  expect(
    (await sesh.page.evaluate(() => window.sesh.seshes.list())).find((o) => o.sesh.id === other)?.markdown,
  ).toEqual([])

  const again = await sesh.agentRuns(seshId, `sesh-open --markdown '${plan}'`)
  expect(again).toContain('is already open in this sesh')
  await expect(sesh.tabRow().getByRole('tab', { name: 'plan.md' })).toHaveAttribute('aria-selected', 'true')
  await expect(sesh.tabRow().getByRole('tab')).toHaveCount(2)

  const missing = await sesh.agentRuns(seshId, 'sesh-open gone.md')
  expect(missing).toContain(`${path.join(work, 'gone.md')} was not found.`)
  expect(missing).toContain('exit 1')
  const notMarkdown = await sesh.agentRuns(seshId, 'sesh-open --markdown beside.png')
  expect(notMarkdown).toContain('Only Markdown files')
  await expect(sesh.tabRow().getByRole('tab')).toHaveCount(2)
})

test('the agent is told it can open Markdown files', async ({ sesh, dirs }) => {
  await sesh.startSesh(folder(dirs, 'support'))
  await expect
    .poll(() => sesh.agentLog().some(({ type, text }) => type === 'context' && text?.includes('sesh-open <file.md>')))
    .toBe(true)
})

test('with Ask first the sesh asks before opening a Markdown file, and Never opens it outside sesh', async ({
  sesh,
  dirs,
}) => {
  await sesh.page.evaluate(() => window.sesh.settings.update({ agentMarkdown: 'ask' }))
  const { seshId, plan } = await seshWithPlan(sesh, dirs)
  const output = await sesh.agentRuns(seshId, 'sesh-open plan.md')
  expect(output).toContain(`sesh asked the user whether to open ${plan}`)
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])
  const bar = sesh.page.locator(`section[data-sesh-id="${seshId}"]`).getByRole('list', {
    name: 'Pages and files the agent wants to open',
  })
  await expect(bar).toContainText('The agent wants to open the Markdown file plan.md')
  await bar.getByRole('button', { name: 'Dismiss' }).click()
  await expect(bar).toBeHidden()
  await expect(sesh.tabRow().getByRole('tab')).toHaveText(['Claude'])

  await sesh.agentRuns(seshId, 'sesh-open plan.md')
  await bar.getByRole('button', { name: 'Open in sesh' }).click()
  await expect(bar).toBeHidden()
  await expect(sesh.tabRow().getByRole('tab', { name: 'plan.md' })).toHaveAttribute('aria-selected', 'true')

  await sesh.page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = sesh.page.getByRole('dialog', { name: 'Settings' })
  await expect(dialog.getByLabel('Markdown files the agent opens')).toHaveValue('ask')
  await dialog.getByLabel('Markdown files the agent opens').selectOption({ label: 'Never open in sesh' })
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
  writeFileSync(path.join(path.dirname(plan), 'report.md'), '# Report\n')
  const outside = await sesh.agentRuns(seshId, 'sesh-open report.md')
  expect(outside).toContain('outside sesh')
  expect(await sesh.page.evaluate(() => window.sesh.agentRequests.testOpenedOutside())).toEqual([
    path.join(path.dirname(plan), 'report.md'),
  ])
  await expect(sesh.tabRow().getByRole('tab')).toHaveCount(2)

  await sesh.quit()
  const again = await launchSesh(dirs)
  try {
    expect((await again.page.evaluate(() => window.sesh.settings.get())).agentMarkdown).toBe('never')
  } finally {
    await again.kill()
  }
})

test('Markdown tabs come back after a restart, floating where they were, and a deleted file says so', async ({
  sesh,
  dirs,
}) => {
  test.setTimeout(90_000)
  const { work, seshId, plan } = await seshWithPlan(sesh, dirs)
  const notes = path.join(work, 'notes.md')
  writeFileSync(notes, '# Notes\n')
  const report = path.join(work, 'report.md')
  writeFileSync(report, '# Report\n')
  await openFromMenu(sesh, report)
  await sesh.tabFloatButton(`${seshId}/m1`).click()
  await floatingMarkdownPage(sesh, `${seshId}/m1`)
  await sesh.activeEntry(seshId).click()
  await openFromMenu(sesh, notes)
  await openFromMenu(sesh, plan)
  await expect
    .poll(() => {
      const file = path.join(dirs.userData, 'workspace.json')
      if (!existsSync(file)) return false
      const { workspace } = JSON.parse(readFileSync(file, 'utf8')) as { workspace: Workspace }
      const [saved] = workspace.seshes
      const floats = workspace.floating.some(({ tabId, floating }) => tabId === `${seshId}/m1` && floating)
      return floats && saved?.markdown.length === 3 && JSON.stringify(saved.shownTab) === '{"markdown":3}'
    })
    .toBe(true)

  await sesh.quit()
  rmSync(notes)
  const next = await launchSesh(dirs)
  try {
    await expect(next.activeEntry(seshId)).toBeVisible()
    await expect(next.tabRow().getByRole('tab', { name: 'plan.md' })).toHaveAttribute('aria-selected', 'true')
    await expect(view(next, `${seshId}/m3`).getByRole('heading', { name: 'The plan' })).toBeVisible()
    await floatingMarkdownPage(next, `${seshId}/m1`)
    // Three Markdown files fold into a chip, so notes.md is picked from its menu.
    await next.tabChip('markdown').click()
    await next.page
      .getByRole('menu', { name: 'Markdown, 3 tabs' })
      .locator('[data-row-main]', { hasText: 'notes.md' })
      .click()
    await expect(view(next, `${seshId}/m2`)).toContainText('The file cannot be found')
  } finally {
    await next.kill()
  }
})

test('closing a sesh closes its Markdown tabs and their windows, without asking about them', async ({ sesh, dirs }) => {
  const { seshId, plan } = await seshWithPlan(sesh, dirs)
  await sesh.agentRuns(seshId, 'true')
  await sesh.enter('/exit')
  await expect(sesh.page.locator(`section[data-sesh-id="${seshId}"]`)).toContainText(/ended/i)
  await openFromMenu(sesh, plan)
  await sesh.tabFloatButton(`${seshId}/m1`).click()
  await floatingMarkdownPage(sesh, `${seshId}/m1`)

  await sesh.closeButton(seshId).click()
  await expect(sesh.activeEntries()).toHaveCount(0)
  await expect(sesh.page.getByRole('dialog', { name: 'Close this sesh?' })).toHaveCount(0)
  await expect.poll(() => sesh.floatingWindow(`${seshId}/m1`)).toBeNull()
})

test('a change to the file keeps the reader’s place', async ({ sesh, dirs }) => {
  const { work, seshId } = await seshWithPlan(sesh, dirs)
  const long = path.join(work, 'long.md')
  const paragraphs = (last: string) =>
    Array.from({ length: 200 }, (_, index) => `## Part ${index}\n\nLine ${index} of a long file.\n`).join('\n') +
    `\n${last}\n`
  writeFileSync(long, paragraphs('The end.'))
  await openFromMenu(sesh, long)
  const shown = view(sesh, `${seshId}/m1`)
  await expect(shown.getByRole('heading', { name: 'Part 199' })).toBeAttached()
  const halfway = await shown.evaluate((element) => {
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2
    return element.scrollTop
  })
  expect(halfway).toBeGreaterThan(0)

  writeFileSync(long, paragraphs('The end, changed.'))
  await expect(shown).toContainText('The end, changed.')
  expect(await shown.evaluate((element) => element.scrollTop)).toBe(halfway)
})
