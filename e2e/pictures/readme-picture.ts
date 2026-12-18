import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { userInfo } from 'node:os'
import path from 'node:path'
import { expect, launchSesh, test, writeConversation, type SeshApp, type TestDirs } from '../harness'

// Makes the README's picture of the main window, with made-up work only. Run it in Windows Sandbox and copy the result
// to docs/images:
//   npm run test:e2e:sandbox -- --config e2e/pictures/playwright.config.ts
//   copy sandbox-results\test-results\readme-picture.ts-the-main-window\main-window.png docs\images\

const DIM = '\x1b[90m'
const GREEN = '\x1b[32m'
const RED = '\x1b[31m'
const CYAN = '\x1b[36m'
const BOLD = '\x1b[1m'
const OFF = '\x1b[0m'

const step = (text: string): string => `${CYAN}●${OFF} ${BOLD}${text}${OFF}`
const says = (text: string): string => `${CYAN}●${OFF} ${text}`
const added = (text: string): string => `    ${GREEN}+ ${text}${OFF}`
const removed = (text: string): string => `    ${RED}- ${text}${OFF}`
const passed = (text: string): string => `    ${GREEN}✓${OFF} ${text}`

/** The conversation of the shown sesh: a task part way through. */
const CONVERSATION = [
  '',
  `${DIM}>${OFF} Add rate limiting to the orders endpoint: 60 requests a minute for each API key`,
  '',
  says('I will read how the orders routes are set up first.'),
  '',
  step('Read src/routes/orders.ts'),
  step('Read src/middleware/auth.ts'),
  '',
  says('Every orders route already goes through the auth middleware, so the limiter fits right after it.'),
  '',
  step('Write src/middleware/rate-limit.ts'),
  added('export function rateLimit({ perMinute }: Options): Middleware {'),
  added('  const hits = new Map<string, number[]>()'),
  added('  return (request, response, next) => {'),
  added('    const recent = lastMinute(hits.get(request.apiKey))'),
  added("    if (recent.length >= perMinute) return response.status(429).send('Too many requests')"),
  `    ${DIM}... 9 more lines${OFF}`,
  '',
  step('Edit src/routes/orders.ts'),
  removed('router.use(auth)'),
  added('router.use(auth, rateLimit({ perMinute: 60 }))'),
  '',
  step('Run npm test -- rate-limit'),
  passed('allows 60 requests in a minute'),
  passed('answers 429 to request 61'),
  passed('counts each API key on its own'),
  `    ${DIM}3 passed in 1.2 s${OFF}`,
  '',
  says('The tests pass. Next I will write up the limit in docs/rate-limits.md.'),
  '',
  step('Edit docs/rate-limits.md'),
  `    ${DIM}working...${OFF}`,
].join('\n')

const RATE_LIMITS = `# Rate limits

Each API key may send **60 requests a minute** to the orders endpoint. A request over the limit gets \`429\`.

| Endpoint       | Limit        |
| -------------- | ------------ |
| \`GET /orders\`  | 60 a minute  |
| \`POST /orders\` | 60 a minute  |

- [x] Limiter and tests
- [ ] Say so in the API guide
`

/** What a sesh's agent reports through its hooks, as Claude Code does during a turn. */
function agentReports(sesh: SeshApp, seshId: string, ...events: object[]): void {
  const file = path.join(sesh.dirs.userData, 'seshes', seshId, 'conversation-events.jsonl')
  appendFileSync(file, events.map((event) => JSON.stringify(event) + '\n').join(''))
}

/** Starts a sesh with the title its agent would give it. */
async function titledSesh(sesh: SeshApp, folder: string, title: string): Promise<string> {
  const seshId = await sesh.startSesh(folder)
  await sesh.enter(`/title ${title}`)
  await expect(sesh.activeEntry(seshId)).toContainText(title)
  return seshId
}

const DAY_MS = 24 * 60 * 60 * 1000

/** A conversation from an earlier day, so the list shows more than what is open. */
function earlierConversation(dirs: TestDirs, id: string, cwd: string, title: string, daysAgo: number): void {
  mkdirSync(cwd, { recursive: true })
  writeConversation(dirs, { id, cwd, title, messages: [{ text: title, agoMs: daysAgo * DAY_MS }] })
}

test('the main window', async ({ dirs }) => {
  // It makes folders under C:\dev, which only the sandbox may get.
  test.skip(userInfo().username !== 'WDAGUtilityAccount', 'runs in Windows Sandbox only')

  const shopApi = 'C:\\dev\\shop-api'
  const docsSite = 'C:\\dev\\docs-site'
  const mobileApp = 'C:\\dev\\mobile-app'
  earlierConversation(dirs, '0a6f3c1e-58d2-4b7a-9c41-1f2e3d4c5b6a', shopApi, 'Export orders as CSV', 1)
  earlierConversation(dirs, '1b7a4d2f-69e3-4c8b-8d52-2a3f4e5d6c7b', docsSite, 'Search box for the docs', 3)
  earlierConversation(dirs, '2c8b5e3a-7af4-4d9c-9e63-3b4a5f6e7d8c', mobileApp, 'Speed up the cold start', 6)
  const sesh = await launchSesh(dirs)

  await sesh.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.setContentSize(1400, 860))
  await expect.poll(() => sesh.page.evaluate(() => window.innerWidth)).toBe(1400)

  const flaky = await titledSesh(sesh, shopApi, 'Fix flaky checkout test')
  const guide = await titledSesh(sesh, docsSite, 'Getting started guide')
  const links = await titledSesh(sesh, docsSite, 'Check site links')
  await titledSesh(sesh, mobileApp, 'Dark mode settings')
  const shown = await titledSesh(sesh, shopApi, 'Rate limit orders')

  mkdirSync(path.join(shopApi, 'docs'), { recursive: true })
  const rateLimits = path.join(shopApi, 'docs', 'rate-limits.md')
  writeFileSync(rateLimits, RATE_LIMITS)
  await sesh.answerFolderPicker(rateLimits)
  await (await sesh.openTabMenu()).getByRole('menuitem', { name: /^Markdown file/ }).click()
  await expect(sesh.tabRow().locator('[data-tab-kind="markdown"]')).toHaveCount(1)
  await sesh.openPage(shown, 'http://localhost:3000/orders')
  await expect(sesh.webTabs(shown)).toHaveCount(1)
  await sesh.newTerminal()
  await expect(sesh.tabRow().getByRole('tab')).toHaveCount(4)

  await sesh.tabRow().getByRole('tab', { name: 'Claude' }).click()
  await sesh.terminal(shown).click()
  const screen = path.join(dirs.root, 'conversation.txt')
  writeFileSync(screen, CONVERSATION)
  await sesh.enter(`/screen ${screen}`)
  await sesh.waitForScreen(shown, 'working...')

  agentReports(sesh, shown, { hook_event_name: 'UserPromptSubmit' })
  agentReports(
    sesh,
    flaky,
    { hook_event_name: 'UserPromptSubmit' },
    { hook_event_name: 'Stop', last_assistant_message: 'The checkout test passes 50 runs in a row now.' },
  )
  agentReports(
    sesh,
    guide,
    { hook_event_name: 'UserPromptSubmit' },
    { hook_event_name: 'PreToolUse', tool_name: 'AskUserQuestion' },
  )
  agentReports(
    sesh,
    links,
    { hook_event_name: 'UserPromptSubmit' },
    {
      hook_event_name: 'Stop',
      background_tasks: [
        { id: 'a1', type: 'subagent', status: 'running', description: 'Check the guide pages' },
        { id: 'a2', type: 'subagent', status: 'running', description: 'Check the API pages' },
      ],
    },
  )
  await expect(sesh.activeEntry(shown)).toHaveAttribute('data-activity', 'working')
  await expect(sesh.activeEntry(flaky)).toHaveAttribute('data-activity', 'done')
  await expect(sesh.activeEntry(guide)).toHaveAttribute('data-activity', 'question')

  // A finished turn shows as done until the user looks at it; only then does its background work show.
  await expect(sesh.activeEntry(links)).toHaveAttribute('data-activity', 'done')
  await sesh.activeEntry(links).click()
  await expect(sesh.activeEntry(links)).toHaveAttribute('data-activity', 'background')
  await sesh.activeEntry(shown).click()
  await expect(sesh.terminal(shown)).toBeVisible()

  // Off every control, so no tooltip or hover colour is in the picture.
  await sesh.page.mouse.move(900, 600)
  await sesh.page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  await sesh.page.screenshot({ path: test.info().outputPath('main-window.png') })
})
