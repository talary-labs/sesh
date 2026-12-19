import {
  _electron as electron,
  test as base,
  expect,
  type ElectronApplication,
  type Locator,
  type Page,
} from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import type { ShownToast } from '../src/shared/ipc'
import type { Sesh } from '../src/shared/sesh'
import type { Workspace } from '../src/main/restore/workspace'
import { open as openHost } from '../src/main/host/host-connection'
import { fileManagerName } from '../src/renderer/src/file-manager'
import { localPipePath, readHostInfo, type HostInfo } from '../src/main/host/host-files'
import { FrameReader, frame, type ExtensionWindow, type GroupColour } from '../src/main/web/extension/protocol'
import { parseTerminalList, type HostTerminalInfo, type TrayItem } from '../src/main/host/protocol'
import { gitBash } from '../src/main/test/git-bash'

const ROOT = path.resolve(__dirname, '..')

/** The release notes of this repo, which stand in for the ones on the web in every test. */
export const RELEASE_NOTES_DIR = path.join(ROOT, 'docs', 'release-notes')
export const FAKE_AGENT = path.join(
  ROOT,
  'e2e',
  'fake-agent',
  process.platform === 'win32' ? 'claude.cmd' : 'claude.mjs',
)

/** Folders one test works in. Nothing outside them is touched, least of all the real user data or ~/.claude. */
export interface TestDirs {
  root: string
  userData: string
  claudeHome: string
  work: string
  agentLog: string
  /** Where the fake Edge keeps its windows, so they outlive sesh as the real Edge's do. */
  fakeEdge: string
  /** Stands in for the browser's user data folder, so tests never read the real favourites. */
  browserData: string
}

export interface AgentLogEntry {
  conversationId: string
  type: 'line' | 'paste' | 'image-paste' | 'interrupt' | 'escape' | 'resize' | 'context'
  text?: string
  /** For an image-paste: which key reached the agent, alt+v or ctrl+v. */
  keys?: string
  cols?: number
}

const ESC = String.fromCharCode(27)
const CURSOR_FORWARD = new RegExp(`${ESC}\\[(\\d*)C`, 'g')
const ESCAPE_SEQUENCE = new RegExp(`${ESC}\\[[0-9;?]*[A-Za-z]`, 'g')

/** A value quoted for a CSS attribute selector, so Windows paths keep their backslashes. */
export function cssString(value: string): string {
  return `"${value.replace(/["\\]/g, '\\$&')}"`
}

/** The text as a regular expression source that matches it literally. */
export function literal(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Whether a page's address is the floating window of a tab: its `float` parameter is exactly the tab id. */
export function isFloatingUrl(url: string, tabId: string): boolean {
  try {
    return new URL(url).searchParams.get('float') === tabId
  } catch {
    return false
  }
}

/** Terminal output as plain text: escape sequences removed, cursor-forward moves turned back into spaces. */
function plainText(data: string): string {
  return data
    .replace(CURSOR_FORWARD, (_match: string, count: string) => ' '.repeat(Number(count || 1)))
    .replace(ESCAPE_SEQUENCE, '')
    .replace(/\r/g, '')
}

/** A shell or the agent's command can take a few seconds to start, more with a user profile. */
export const START_MS = 30_000

/** What sesh was launched with, so a restart launches it the same way. */
interface LaunchOptions {
  claudePath: string
  extraEnv: Record<string, string>
}

/** A folder group under Conversations or Hidden, not under Pinned or Active. */
const FOLDER_GROUP = 'section:is([data-section="folders"], [data-section="hidden"])'

/**
 * Resolves once every process of sesh has ended: Playwright's close event on Windows; on Linux, where the host keeps
 * that event waiting, the end of sesh's process group.
 */
async function endOf(app: ElectronApplication): Promise<void> {
  if (process.platform === 'win32') return new Promise((resolve) => app.once('close', () => resolve()))
  const child = app.process()
  await new Promise<void>((resolve) => child.once('exit', () => resolve()))
  const group = child.pid
  const giveUpAt = Date.now() + 5000
  while (group !== undefined && isRunning(-group) && Date.now() < giveUpAt) {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

export class SeshApp {
  private ended = false
  private readonly end: Promise<void>

  constructor(
    readonly app: ElectronApplication,
    readonly page: Page,
    readonly dirs: TestDirs,
    private readonly launchOptions: LaunchOptions = { claudePath: FAKE_AGENT, extraEnv: {} },
  ) {
    this.end = endOf(app).then(() => void (this.ended = true))
  }

  /** Resolves once sesh has ended, so it can be started again on its data folder. */
  whenEnded(): Promise<void> {
    return this.end
  }

  /**
   * Ends sesh and starts it again on the same folders: `quit` leaves the seshes running in the host, `reboot` quits and
   * then stops the host as a restart of the computer would, and `kill` ends sesh and its host at once.
   */
  async restart(how: 'quit' | 'reboot' | 'kill' = 'quit'): Promise<SeshApp> {
    await (how === 'kill' ? this.kill() : this.quit())
    if (how === 'reboot') killHost(this.dirs)
    return launchSesh(this.dirs, this.launchOptions.claudePath, this.launchOptions.extraEnv)
  }

  /** Runs a bash command line in a sesh's agent, from its conversation tab, and waits for it to end. */
  async agentRuns(seshId: string, command: string): Promise<string> {
    await this.tabRow().getByRole('tab', { name: 'Claude' }).click()
    const before = (await this.screenText(seshId)).length
    await this.command(`/run ${command}`)
    // A screen snapshot is cheap, so it is read every 100 ms rather than backing off to a second.
    await expect
      .poll(async () => (await this.screenText(seshId)).slice(before), { timeout: START_MS, intervals: [100] })
      .toMatch(/exit \d+/)
    return (await this.screenText(seshId)).slice(before)
  }

  /** The note that takes the place of a sesh's conversation when it was not restored or stopped with its host. */
  restoredNote(seshId: string) {
    return this.page.locator(`section[data-sesh-id="${seshId}"] [data-testid="restored-note"]`)
  }

  /** A sesh's web pages, as tabs in its tab bar, whether the sesh is shown or not. */
  webTabs(seshId: string) {
    return this.page.locator(`section[data-sesh-id="${seshId}"] [data-tab-kind="web"]`)
  }

  /** The labels of a sesh's web tabs: each page's title, or its address until it has one. */
  webTitles(seshId: string) {
    return this.webTabs(seshId).locator('[data-tab-label]')
  }

  /** The "+" menu at the end of the shown sesh's tab bar, opened. */
  async openTabMenu() {
    await this.page
      .locator('section[data-sesh-id]:visible')
      .getByRole('button', { name: /^Open a new tab/ })
      .click()
    const menu = this.page.getByRole('menu', { name: 'Open a new tab' })
    await expect(menu).toBeVisible()
    return menu
  }

  /** Opens a terminal with the default shell in the shown sesh, from the tab bar's "+" menu. */
  async newTerminal(): Promise<void> {
    const menu = await this.openTabMenu()
    await menu.getByRole('menuitem').filter({ hasText: 'default' }).click()
  }

  /** The box that opens a web address or bookmark in the shown sesh, opened from the tab bar's "+" menu. */
  async openPageBox() {
    const menu = await this.openTabMenu()
    await menu.getByRole('menuitem', { name: /^Web page or bookmark/ }).click()
    return this.pageBox()
  }

  /** The dialog that opens a web address or bookmark, once open. */
  pageBox() {
    return this.page.getByRole('dialog', { name: 'Open a web page or bookmark' })
  }

  /** Shows a sesh, types an address into its page box and opens it with Enter. */
  async openPage(seshId: string, address: string): Promise<void> {
    if ((await this.activeEntry(seshId).getAttribute('aria-selected')) !== 'true') {
      await this.activeEntry(seshId).click()
    }
    const dialog = await this.openPageBox()
    const box = dialog.getByRole('textbox', { name: 'Web address or bookmark' })
    await box.fill(address)
    await box.press('Enter')
  }

  /** Makes the folder picker answer with `folder`, or cancel when it is null. */
  async answerFolderPicker(folder: string | null): Promise<void> {
    await this.app.evaluate(({ dialog }, answer) => {
      const counted = globalThis as { folderPickerAnswers?: number }
      counted.folderPickerAnswers = 0
      dialog.showOpenDialog = () => {
        counted.folderPickerAnswers = (counted.folderPickerAnswers ?? 0) + 1
        return Promise.resolve(
          answer === null ? { canceled: true, filePaths: [] } : { canceled: false, filePaths: [answer] },
        )
      }
    }, folder)
  }

  /** How often the folder picker answered since `answerFolderPicker`. */
  folderPickerAnswers(): Promise<number> {
    return this.app.evaluate(() => (globalThis as { folderPickerAnswers?: number }).folderPickerAnswers ?? 0)
  }

  /** Starts a sesh in `folder` through the New sesh button and returns its id once its Active entry is shown. */
  async startSesh(folder: string): Promise<string> {
    const before = await this.activeIds()
    await this.answerFolderPicker(folder)
    await this.page.getByRole('button', { name: 'New sesh', exact: true }).click()
    await expect(this.activeEntries()).toHaveCount(before.length + 1)
    const seshId = (await this.activeIds()).find((id) => !before.includes(id))
    if (!seshId) throw new Error('new Active entry has no sesh id')
    await expect(this.activeEntry(seshId)).toHaveAttribute('aria-selected', 'true')
    await this.waitForScreen(seshId, '> ')
    return seshId
  }

  /** The open seshes' ids, in the Active section's order. */
  activeIds(): Promise<string[]> {
    return this.activeEntries().evaluateAll((entries) =>
      entries.map((entry) => entry.getAttribute('data-sesh-id') ?? ''),
    )
  }

  /** The open seshes' entries in the Active section, in its order. */
  activeEntries() {
    return this.page.getByRole('tablist', { name: 'Open seshes' }).getByRole('tab')
  }

  activeEntry(seshId: string) {
    return this.page.getByRole('tablist', { name: 'Open seshes' }).locator(`[role="tab"][data-sesh-id="${seshId}"]`)
  }

  /** The Active section, heading and empty state included. */
  activeSection() {
    return this.page.locator('section[aria-labelledby="active-seshes-heading"]')
  }

  /** The bar along the top, naming the shown sesh. */
  header() {
    return this.page.getByRole('banner', { name: 'Shown sesh' })
  }

  /** The Do not disturb control for all seshes, or the shown sesh's own: its button, its drop-down and its state. */
  doNotDisturb(scope: 'all' | 'sesh') {
    const control = this.header().locator(`[data-do-not-disturb="${scope}"]`)
    return {
      control,
      button: control.getByRole('button', { name: /^Do not disturb / }),
      /** Opens the drop-down and picks one of its items, such as "30 minutes" or "Turn off". */
      choose: async (item: string): Promise<void> => {
        await control.getByRole('button', { name: /^Choose how long/ }).click()
        await control.getByRole('menu').getByText(item, { exact: true }).click()
      },
    }
  }

  headerCloseButton() {
    return this.header().getByRole('button', { name: /^Close this sesh/ })
  }

  /** The float button on a tab of the shown sesh, pressed while the tab floats. */
  tabFloatButton(tabId: string) {
    return this.tabRow().locator(`[data-float-tab="${tabId}"]`)
  }

  /** The float button on the shown sesh's shown tab. */
  shownTabFloatButton() {
    return this.tabRow().locator('[data-tab-id]:has([role="tab"][aria-selected="true"]) [data-float-tab]')
  }

  closeButton(seshId: string) {
    return this.activeEntry(seshId)
      .locator('..')
      .getByRole('button', { name: /Close this sesh/ })
  }

  /** The conversation's terminal of a sesh in the main window. */
  terminal(seshId: string) {
    return this.tabTerminal(seshId)
  }

  /** A tab's terminal in the main window. A tab id is a sesh id for its conversation. */
  tabTerminal(tabId: string) {
    return this.page.locator(`[role="tabpanel"][data-tab-id="${tabId}"] [data-testid="terminal"]`)
  }

  /** A tab's pane in the main window: its terminal, or the notice that it floats. */
  tabPane(tabId: string) {
    return this.page.locator(`[role="tabpanel"][data-tab-id="${tabId}"]`)
  }

  /** The tab row of the shown sesh. */
  tabRow() {
    return this.page.locator('section[data-sesh-id]:visible').getByRole('tablist', { name: 'Tabs of this sesh' })
  }

  /** A chip of the shown sesh's tab bar, by its key: `terminal`, `markdown`, `window:<id>` or `site:<host>`. */
  tabChip(key: string) {
    return this.tabRow().locator(`[data-tab-chip="${key}"]`)
  }

  /** The shown sesh's button holding the tabs that do not fit in its tab bar. */
  moreTabs() {
    return this.tabRow().locator('[data-tab-more]')
  }

  /** Sets the width of sesh's main window, keeping its height. */
  async setWindowWidth(width: number): Promise<void> {
    await this.app.evaluate(({ BrowserWindow }, wanted) => {
      const main = BrowserWindow.getAllWindows().find((w) => !w.webContents.getURL().includes('float='))
      const [, height] = main?.getSize() ?? [0, 0]
      main?.setSize(wanted, height ?? 0)
    }, width)
  }

  /** The Active entry's button that floats a sesh's terminal, or docks it back while it floats. */
  floatButton(seshId: string) {
    return this.activeEntry(seshId)
      .locator('..')
      .getByRole('button', { name: /^(Float|Dock) this sesh/ })
  }

  /** The page of a tab's floating window, once it is open. A tab id is a sesh id for its conversation. */
  async floatingPage(tabId: string): Promise<Page> {
    const find = (): Page | undefined => this.app.windows().find((page) => isFloatingUrl(page.url(), tabId))
    await expect.poll(() => find() !== undefined, LOOK_OFTEN).toBe(true)
    const page = find()
    if (!page) throw new Error(`no floating window for ${tabId}`)
    await page.waitForSelector('[data-testid="terminal"]')
    return page
  }

  /** The state of a tab's floating window as the main process sees and saves it, or null when it has none. */
  floatingWindow(tabId: string) {
    return this.app.evaluate(({ BrowserWindow }, id) => {
      const floats = (url: string): boolean => new URL(url).searchParams.get('float') === id
      // A window that is closing can still be listed after its page is gone.
      const window = BrowserWindow.getAllWindows().find(
        (w) => !w.isDestroyed() && !w.webContents.isDestroyed() && floats(w.webContents.getURL()),
      )
      if (!window) return null
      return { title: window.getTitle(), bounds: window.getNormalBounds(), minimized: window.isMinimized() }
    }, tabId)
  }

  /** Closes sesh's main window, as its close button does. */
  async closeMainWindow(): Promise<void> {
    await this.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()
        .find((w) => !w.webContents.getURL().includes('float='))
        ?.close(),
    )
  }

  /**
   * Says that sesh's windows have the keyboard, for a test of what sesh does while the user looks at a sesh. The
   * window of a test running beside this one can take the real keyboard at any moment.
   */
  async hasKeyboard(): Promise<void> {
    await this.app.evaluate(({ BrowserWindow }) => {
      BrowserWindow.prototype.isFocused = () => true
    })
  }

  /** Types into the shown sesh's terminal, as the user would. */
  async type(text: string): Promise<void> {
    await this.page.keyboard.type(text)
  }

  async enter(line: string): Promise<void> {
    await this.type(line)
    await this.page.keyboard.press('Enter')
  }

  /** Gives the fake agent one of its own commands in one piece, as typing a long line key by key takes a second. */
  private async command(line: string): Promise<void> {
    await this.page.keyboard.insertText(line)
    await this.page.keyboard.press('Enter')
  }

  /** Right-clicks `target` and picks `item` from its menu, which then closes. */
  async pickFromMenu(target: Locator, item: string): Promise<void> {
    await target.click({ button: 'right' })
    await this.page.getByRole('menu').getByRole('menuitem', { name: item, exact: true }).click()
    await expect(this.page.getByRole('menu')).toHaveCount(0)
  }

  /** The system clipboard's text. */
  clipboardText(): Promise<string> {
    return this.app.evaluate(({ clipboard }) => clipboard.readText())
  }

  /** The bar in a sesh listing the pages and files its agent wants to open. */
  agentRequestBar(seshId: string) {
    return this.page.locator(`section[data-sesh-id="${seshId}"]`).getByRole('list', {
      name: 'Pages and files the agent wants to open',
    })
  }

  /** The addresses of a sesh's web windows. */
  async webAddresses(seshId: string): Promise<string[]> {
    const windows = await this.page.evaluate(() => window.sesh.web.list())
    return windows.filter((window) => window.seshId === seshId).map(({ address }) => address)
  }

  /**
   * A tab's screen and scrollback as plain text, as the main process keeps it for any window that shows it. A tab id
   * is a sesh id for its conversation.
   */
  async screenText(tabId: string): Promise<string> {
    const snapshot = await this.page.evaluate((id) => window.sesh.terminal.snapshot(id), tabId)
    return plainText(snapshot.data)
  }

  /** Runs the agent's hooks for an event from the shown sesh's conversation, as Claude Code does during a turn. */
  async hook(seshId: string, event: string, fields?: object): Promise<void> {
    const before = (await this.screenText(seshId)).length
    await this.command(`/hook ${event}${fields ? ` ${JSON.stringify(fields)}` : ''}`)
    // The agent's own line, not the echo of the typed command, which comes before the hooks have run.
    await expect
      .poll(async () => (await this.screenText(seshId)).slice(before), LOOK_OFTEN)
      .toMatch(new RegExp(`(^|\n)hook ${event}`))
  }

  async waitForScreen(tabId: string, text: string, timeout?: number): Promise<void> {
    await expect.poll(() => this.screenText(tabId), { ...LOOK_OFTEN, ...(timeout ? { timeout } : {}) }).toContain(text)
  }

  agentLog(): AgentLogEntry[] {
    if (!existsSync(this.dirs.agentLog)) return []
    return readFileSync(this.dirs.agentLog, 'utf8')
      .split('\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line) as AgentLogEntry)
  }

  seshRecords(): Sesh[] {
    const file = path.join(this.dirs.userData, 'seshes.json')
    if (!existsSync(file)) return []
    return (JSON.parse(readFileSync(file, 'utf8')) as { seshes: Sesh[] }).seshes
  }

  record(seshId: string): Sesh | undefined {
    return this.seshRecords().find((sesh) => sesh.id === seshId)
  }

  /** The session list on the left. */
  list() {
    return this.page.getByRole('complementary', { name: 'Session list' })
  }

  /** The search at the top of the list, over every panel. */
  search() {
    return this.list().getByRole('searchbox', { name: 'Search the list' })
  }

  /** A folder's group under Conversations or Hidden; its pin and its Active group are `pinGroup` and `activeGroup`. */
  group(folder: string) {
    return this.list().locator(`${FOLDER_GROUP}[data-folder=${cssString(folder)}]`)
  }

  /** The folders of the groups under Conversations and Hidden, top to bottom. */
  groupNames() {
    return this.list()
      .locator(FOLDER_GROUP)
      .evaluateAll((groups) => groups.map((g) => g.dataset.folder))
  }

  /** A pinned folder's group under Pinned. */
  pinGroup(folder: string) {
    return this.list().locator(`section[data-section="pinned"][data-folder=${cssString(folder)}]`)
  }

  /** A folder's group in the Active section, when it is grouped by folder. */
  activeGroup(folder: string) {
    return this.activeSection().locator(`section[data-section="active"][data-folder=${cssString(folder)}]`)
  }

  /** A sesh's entry in its folder group under Conversations or Hidden. */
  seshEntry(seshId: string) {
    return this.list().locator(`${FOLDER_GROUP} button[data-sesh-id="${seshId}"]`)
  }

  /** The entry of a conversation that no sesh holds. */
  conversationEntry(conversationId: string) {
    return this.list().locator(`button[data-conversation-id="${conversationId}"]`)
  }

  /** Clicks a button that closes sesh, and waits until it has closed. */
  async clickToQuit(button: Locator): Promise<void> {
    const closed = this.whenEnded()
    // The window can close before the click reports back; its end is what counts.
    button.click().catch(() => undefined)
    await closed
  }

  /** Quits without the running-conversations question, as after confirming it. */
  async quit(): Promise<void> {
    const closed = this.whenEnded()
    // The window can close before the evaluation reports back; its end is what counts.
    this.page.evaluate(() => void window.sesh.app.quit()).catch(() => undefined)
    await closed
  }

  /**
   * Ends sesh, its host and every process they started at once, as a crash of everything would; nothing is saved.
   * Quitting waits seconds for the terminals to close. With `host` false the host is left running.
   */
  async kill({ host = true }: { host?: boolean } = {}): Promise<void> {
    if (this.ended) {
      // The host outlives sesh by design, so it is ended on its own, also after sesh quit.
      if (host) killHost(this.dirs)
      return
    }
    const pid = this.app.process().pid
    const closed = this.whenEnded()
    if (process.platform === 'win32') {
      // Ends the agents and shells in sesh's terminals too, so none outlive the test or hold its folders open.
      if (pid !== undefined) spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' })
    } else if (pid !== undefined) {
      // Playwright starts sesh as the leader of its own process group: this ends sesh and its Chromium processes. The host
      // and anything else started detached are in groups of their own.
      process.kill(-pid, 'SIGKILL')
    }
    await closed
    if (host) killHost(this.dirs)
  }
}

export interface FixtureMessage {
  text: string
  /** How long ago it was sent. */
  agoMs: number
}

export interface FixtureConversation {
  id: string
  /** The folder it ran in. */
  cwd: string
  messages?: FixtureMessage[]
  title?: string
  /** Records the agent writes that are not messages the user typed, such as a slash command. */
  extraRecords?: object[]
}

/** Where the agent keeps a conversation's transcript: `<claude home>/projects/<folder key>/<id>.jsonl`. */
export function transcriptFile(dirs: TestDirs, cwd: string, id: string): string {
  return path.join(dirs.claudeHome, 'projects', cwd.replace(/[^a-zA-Z0-9]/g, '-'), `${id}.jsonl`)
}

/** Writes a transcript as Claude Code would for a conversation started outside sesh. */
export function writeConversation(dirs: TestDirs, conversation: FixtureConversation): string {
  const file = transcriptFile(dirs, conversation.cwd, conversation.id)
  mkdirSync(path.dirname(file), { recursive: true })
  const base = { sessionId: conversation.id, cwd: conversation.cwd, isSidechain: false }
  const records: object[] = (conversation.messages ?? []).flatMap(({ text, agoMs }) => {
    const timestamp = new Date(Date.now() - agoMs).toISOString()
    return [
      { ...base, type: 'user', timestamp, message: { role: 'user', content: text } },
      {
        ...base,
        type: 'assistant',
        timestamp,
        message: { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
      },
    ]
  })
  records.push(...(conversation.extraRecords ?? []))
  if (conversation.title) records.push({ type: 'ai-title', aiTitle: conversation.title, sessionId: conversation.id })
  writeFileSync(file, records.map((record) => JSON.stringify(record) + '\n').join(''))
  return file
}

/** Adds a message to a conversation's transcript, as the agent does while it runs. */
export function appendMessage(file: string, cwd: string, text: string): void {
  const timestamp = new Date().toISOString()
  appendFileSync(
    file,
    JSON.stringify({ type: 'user', cwd, timestamp, message: { role: 'user', content: text } }) + '\n',
  )
}

/** What the sesh host of a test's user data folder says about itself, while one runs. */
export function hostInfo(dirs: TestDirs): HostInfo | undefined {
  return readHostInfo(dirs.userData)
}

/** Whether a process runs, or with a negative id any process of that group. */
export function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

/** Ends the sesh host of a test's user data folder, and everything it runs, at once. */
export function killHost(dirs: TestDirs): void {
  const pid = hostInfo(dirs)?.pid
  if (pid === undefined || !isRunning(pid)) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' })
  else process.kill(pid, 'SIGKILL')
}

/** Ends the host once it can no longer start again: after every app of the test, newest first, has ended. */
async function endTest(dirs: TestDirs): Promise<void> {
  for (const sesh of launched.splice(0).reverse()) await sesh.kill({ host: false })
  const pid = hostInfo(dirs)?.pid
  killHost(dirs)
  // A killed process can hold the test's files for a moment after taskkill returns.
  if (pid !== undefined) await expect.poll(() => isRunning(pid), { ...LOOK_OFTEN, timeout: 5000 }).toBe(false)
}

/** The terminals the sesh host runs, asked as an app would. */
export async function hostTerminals(dirs: TestDirs): Promise<HostTerminalInfo[]> {
  const host = await openHost(dirs.userData)
  if (!host) return []
  try {
    return parseTerminalList(await host.request({ t: 'list' })) ?? []
  } finally {
    host.leave()
  }
}

/** The host's tray, as its test stand-in keeps it: shown or not, its tooltip and its menu. */
export interface FakeTray {
  shown: boolean
  tooltip?: string
  dot?: boolean
  entries?: { kind: string; label?: string; seshId?: string }[]
}

export function fakeTray(dirs: TestDirs): FakeTray | undefined {
  const file = path.join(dirs.userData, 'host', 'fake-tray.json')
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as FakeTray) : undefined
}

/** Whether the host holds off sleep now, as its test stand-in writes it. */
export function hostKeepsAwake(dirs: TestDirs): boolean {
  const file = path.join(dirs.userData, 'host', 'fake-keep-awake.json')
  return existsSync(file) && (JSON.parse(readFileSync(file, 'utf8')) as { awake: boolean }).awake
}

/** The desktop notifications the host gave while sesh was closed. */
export function hostToasts(dirs: TestDirs): { seshId: string; title: string; body: string }[] {
  const file = path.join(dirs.userData, 'host', 'fake-toasts.jsonl')
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as { seshId: string; title: string; body: string })
}

/** Chooses an item of the host's tray menu, as a click would. */
export async function chooseTrayItem(dirs: TestDirs, item: TrayItem, seshId?: string): Promise<void> {
  const host = await openHost(dirs.userData)
  if (!host) throw new Error('no sesh host')
  host.send({ t: 'tray', item, ...(seshId !== undefined ? { seshId } : {}) })
  host.leave()
}

export function makeTestDirs(): TestDirs {
  const root = mkdtempSync(path.join(tmpdir(), 'sesh-e2e-'))
  const dirs = {
    root,
    userData: path.join(root, 'user-data'),
    claudeHome: path.join(root, 'claude-home'),
    work: path.join(root, 'work'),
    agentLog: path.join(root, 'agent-log.jsonl'),
    fakeEdge: path.join(root, 'fake-edge.json'),
    browserData: path.join(root, 'browser-data'),
  }
  mkdirSync(dirs.work)
  // As on a PC where the agent has run before, so sesh watches these folders from its start.
  for (const kept of AGENT_FOLDERS) mkdirSync(path.join(dirs.claudeHome, kept), { recursive: true })
  return dirs
}

/** Where the agent keeps its transcripts and the names of its running conversations, in its home. */
const AGENT_FOLDERS = ['projects', 'sessions']

/** Leaves the agent's home as it is before the agent first runs, for a sesh app started after this. */
export function agentNeverRan(dirs: TestDirs): void {
  for (const kept of AGENT_FOLDERS) rmSync(path.join(dirs.claudeHome, kept), { recursive: true })
}

/** A folder under the test's work folder, created on the way. */
export function folder(dirs: TestDirs, ...parts: string[]): string {
  const dir = path.join(dirs.work, ...parts)
  mkdirSync(dir, { recursive: true })
  return dir
}

/** What sesh last saved of what is open, or undefined before its first save. */
export function workspace(dirs: TestDirs): Workspace | undefined {
  const file = path.join(dirs.userData, 'workspace.json')
  if (!existsSync(file)) return undefined
  return (JSON.parse(readFileSync(file, 'utf8')) as { workspace: Workspace }).workspace
}

/** Waits until what is open has been saved as `check` expects, as it is a moment after each change. */
export async function saved(dirs: TestDirs, check: (saved: Workspace) => boolean): Promise<void> {
  await expect
    .poll(
      () => {
        const current = workspace(dirs)
        return current !== undefined && check(current)
      },
      { intervals: [100] },
    )
    .toBe(true)
}

/** The in-memory browsers' windows file, top of the stacking order first. */
export interface FakeBrowserFile {
  nextHandle: string
  windows: {
    handle: string
    pid: number
    browser?: string
    title: string
    tabs: string[]
    minimised: boolean
    bounds: { x: number; y: number; width: number; height: number }
  }[]
}

/**
 * Stands in for sesh's browser extension and its native host: connects to the sesh under test the way the host does,
 * keeps windows, tabs and tab groups as a browser would, does what sesh asks (opening a new window through the fake
 * Edge, so sesh finds it), reports after each change, and keeps every request sesh sends.
 */
export class FakeExtension {
  readonly received: Record<string, unknown>[] = []
  windows: ExtensionWindow[] = []
  /** The open seshes as sesh last listed them for Move to sesh, by name. */
  menu: string[] = []
  private nextId = 1

  private constructor(
    private readonly socket: Socket,
    private readonly sesh?: SeshApp,
  ) {
    const reader = new FrameReader()
    socket.on('data', (chunk: Buffer) => {
      for (const message of reader.push(chunk) as Record<string, unknown>[]) {
        this.received.push(message)
        void this.act(message)
      }
    })
  }

  /**
   * Connects as the extension in Edge, once sesh listens for it. With `sesh`, it can open windows sesh asks for.
   * `instance` names the browser run: another one stands for the browser started again. `version` is the message
   * version the extension speaks: 1 is one from before pages could open in the background.
   */
  static async connect(dirs: TestDirs, sesh?: SeshApp, instance = 'e2eedge01', version = 2): Promise<FakeExtension> {
    const pipe = localPipePath('sesh-tabs', dirs.userData)
    let socket: Socket | undefined
    await expect
      .poll(
        () =>
          new Promise<boolean>((resolve) => {
            const attempt = connect(pipe, () => {
              socket = attempt
              resolve(true)
            })
            attempt.once('error', () => resolve(false))
          }),
        { intervals: [100] },
      )
      .toBe(true)
    const extension = new FakeExtension(socket as Socket, sesh)
    extension.send({ type: 'hello', version, browser: 'edge', instance })
    return extension
  }

  /** The requests of one kind sesh sent. */
  requests(type: string): Record<string, unknown>[] {
    return this.received.filter((message) => message.type === type)
  }

  /** The user opens a tab on `site` in a window, in no group unless `groupId` is given. */
  addTab(windowId: number, site: string, groupId = -1): number {
    const tabId = this.nextId++
    this.window(windowId).tabs.push({ id: tabId, title: site, url: `https://${site}/`, active: false, groupId })
    this.report()
    return tabId
  }

  /** The user drags a tab into a group, or out of every group with -1. */
  moveTab(tabId: number, groupId: number): void {
    const tab = this.windows.flatMap(({ tabs }) => tabs).find(({ id }) => id === tabId)
    if (tab) tab.groupId = groupId
    this.report()
  }

  /** The user opens a browser window of their own with a tab on `site`; returns the window's id. */
  addWindow(site: string): number {
    const windowId = this.nextId++
    this.windows.push({ id: windowId, focused: false, tabs: [], groups: [] })
    this.addTab(windowId, site)
    return windowId
  }

  /** The user follows a link in a tab to another page. */
  navigate(tabId: number, url: string, title: string): void {
    const tab = this.windows.flatMap(({ tabs }) => tabs).find(({ id }) => id === tabId)
    if (tab) Object.assign(tab, { url, title })
    this.report()
  }

  /** The user makes a group of their own around a new tab on `site` in a window; returns the group's id. */
  addGroup(windowId: number, title: string, site: string): number {
    const groupId = this.nextId++
    this.window(windowId).groups.push({ id: groupId, title, color: 'grey', collapsed: false })
    this.addTab(windowId, site, groupId)
    return groupId
  }

  /** A group by its title, wherever it is. */
  group(title: string): ExtensionWindow['groups'][number] | undefined {
    return this.windows.flatMap(({ groups }) => groups).find((group) => group.title === title)
  }

  /** The user right-clicks a tab's page and picks Move to sesh, then the sesh. */
  pickMoveToSesh(tabId: number, seshId: string): void {
    this.send({ type: 'move-tab', tabId, seshId })
  }

  /** Reports every window with its tabs and groups, as the extension does after each change. */
  report(): void {
    this.send({ type: 'tabs', windows: this.windows })
  }

  close(): void {
    this.socket.destroy()
  }

  private window(windowId: number): ExtensionWindow {
    const window = this.windows.find(({ id }) => id === windowId)
    if (!window) throw new Error(`no window ${windowId}`)
    return window
  }

  private async act(message: Record<string, unknown>): Promise<void> {
    if (message.type === 'sync') this.report()
    else if (message.type === 'open') await this.open(message)
    else if (message.type === 'close-tab') {
      for (const window of this.windows) window.tabs = window.tabs.filter(({ id }) => id !== message.tabId)
      this.windows = this.windows.filter(({ tabs }) => tabs.length > 0)
      this.report()
    } else if (message.type === 'show-tab') {
      const holding = this.windows.find(({ tabs }) => tabs.some(({ id }) => id === message.tabId))
      for (const tab of holding?.tabs ?? []) tab.active = tab.id === message.tabId
      this.report()
    } else if (message.type === 'update-group') {
      const group = this.windows.flatMap(({ groups }) => groups).find(({ id }) => id === message.groupId)
      if (group) Object.assign(group, { title: message.title, color: message.color })
      this.report()
    } else if (message.type === 'collapse-group') {
      const group = this.windows.flatMap(({ groups }) => groups).find(({ id }) => id === message.groupId)
      if (group) group.collapsed = message.collapsed === true
      this.report()
    } else if (message.type === 'group-tab') this.groupTab(message)
    else if (message.type === 'restore-group') await this.restoreGroup(message)
    else if (message.type === 'seshes') {
      this.menu = (message.seshes as { name: string }[]).map(({ name }) => name)
    }
  }

  /** Brings a group back in a new window through the fake Edge, a fresh tab on each address, as the extension does. */
  private async restoreGroup(message: Record<string, unknown>): Promise<void> {
    const urls = message.urls as string[]
    const look = message.group as { title: string; color: GroupColour }
    const windowId = this.nextId++
    const groupId = this.nextId++
    await this.sesh?.page.evaluate((name) => window.sesh.web.testOpenWindow(name), new URL(urls[0] ?? '').hostname)
    this.windows.push({
      id: windowId,
      focused: false,
      tabs: urls.map((url, index) => ({
        id: this.nextId++,
        title: new URL(url).hostname,
        url,
        active: index === 0,
        groupId,
      })),
      groups: [{ id: groupId, title: look.title, color: look.color, collapsed: false }],
    })
    this.send({ type: 'restored', requestId: message.requestId, windowId, groupId })
    this.report()
  }

  /** Puts a tab in a group of its window, or in a new group there, as the extension does. */
  private groupTab(message: Record<string, unknown>): void {
    const window = this.windows.find(({ tabs }) => tabs.some(({ id }) => id === message.tabId))
    const tab = window?.tabs.find(({ id }) => id === message.tabId)
    let groupId = typeof message.groupId === 'number' ? message.groupId : undefined
    if (groupId === undefined && window) {
      const look = message.group as { title: string; color: GroupColour }
      groupId = this.nextId++
      window.groups.push({ id: groupId, title: look.title, color: look.color, collapsed: false })
    }
    if (!tab || !window?.groups.some(({ id }) => id === groupId)) {
      this.send({ type: 'group-failed', requestId: message.requestId })
      return
    }
    tab.groupId = groupId ?? -1
    window.groups = window.groups.filter(({ id }) => window.tabs.some((other) => other.groupId === id))
    this.send({ type: 'grouped', requestId: message.requestId, groupId })
    this.report()
  }

  private async open(message: Record<string, unknown>): Promise<void> {
    const url = String(message.url)
    const site = new URL(url).hostname
    const tabId = this.nextId++
    let windowId: number
    let groupId: number
    if (typeof message.groupId === 'number') {
      groupId = message.groupId
      const window = this.windows.find(({ groups }) => groups.some(({ id }) => id === groupId))
      if (!window) {
        this.send({ type: 'open-failed', requestId: message.requestId })
        return
      }
      windowId = window.id
      const active = message.background !== true
      if (active) for (const tab of window.tabs) tab.active = false
      window.tabs.push({ id: tabId, title: site, url, active, groupId })
    } else {
      windowId = this.nextId++
      groupId = this.nextId++
      const look = message.group as { title: string; color: GroupColour }
      await this.sesh?.page.evaluate((name) => window.sesh.web.testOpenWindow(name), site)
      this.windows.push({
        id: windowId,
        focused: message.background !== true,
        tabs: [{ id: tabId, title: site, url, active: true, groupId }],
        groups: [{ id: groupId, title: look.title, color: look.color, collapsed: false }],
      })
    }
    this.send({ type: 'opened', requestId: message.requestId, windowId, tabId, groupId })
    this.report()
  }

  private send(message: unknown): void {
    this.socket.write(frame(message))
  }
}

export function fakeBrowserFile(dirs: TestDirs): FakeBrowserFile {
  return JSON.parse(readFileSync(dirs.fakeEdge, 'utf8')) as FakeBrowserFile
}

/** Writes the browser's favourites file for its default profile, as Edge and the other Chromium browsers keep it. */
export function writeFavourites(dirs: TestDirs, roots: object, browser = 'edge'): string {
  const file = path.join(dirs.browserData, browser, 'Default', 'Bookmarks')
  mkdirSync(path.dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ version: 1, roots }))
  return file
}

/** One made-up visit of a test's browser history. */
export interface MadeUpVisit {
  address: string
  title: string
  visits: number
  /** How many days ago it was last visited. */
  daysAgo: number
  typed?: number
  hidden?: boolean
}

/**
 * Writes the browser's history file for its default profile with made-up visits, as Edge and the other Chromium
 * browsers keep it. sesh itself writes it, as it has the database built in whatever runs the tests.
 */
export async function writeHistory(sesh: SeshApp, visits: readonly MadeUpVisit[], browser = 'edge'): Promise<void> {
  const profile = path.join(sesh.dirs.browserData, browser, 'Default')
  mkdirSync(profile, { recursive: true })
  await sesh.app.evaluate(
    (_electron, { file, rows }) => {
      const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
      const database = new DatabaseSync(file)
      try {
        database.exec(
          `DROP TABLE IF EXISTS urls;
           CREATE TABLE urls (id INTEGER PRIMARY KEY AUTOINCREMENT, url LONGVARCHAR, title LONGVARCHAR,
             visit_count INTEGER DEFAULT 0 NOT NULL, typed_count INTEGER DEFAULT 0 NOT NULL,
             last_visit_time INTEGER NOT NULL, hidden INTEGER DEFAULT 0 NOT NULL)`,
        )
        const insert = database.prepare(
          'INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?, ?, ?, ?, ?, ?)',
        )
        for (const row of rows) {
          // The browser counts microseconds from the year 1601.
          const visited = (BigInt(Date.now() - row.daysAgo * 86_400_000) + 11_644_473_600_000n) * 1000n
          insert.run(row.address, row.title, row.visits, row.typed ?? 0, visited, row.hidden ? 1 : 0)
        }
      } finally {
        database.close()
      }
    },
    { file: path.join(profile, 'History'), rows: [...visits] },
  )
}

/**
 * Keeps a packaged sesh drawing while its window is behind others. Playwright gives a development build these switches
 * through its own loader, which a packaged app does not run; without them a click can wait forever for a frame.
 */
const PACKAGED_SWITCHES = [
  '--disable-renderer-backgrounding',
  '--disable-backgrounding-occluded-windows',
  '--disable-background-timer-throttling',
]

export async function launchSesh(
  dirs: TestDirs,
  claudePath = FAKE_AGENT,
  extraEnv: Record<string, string> = {},
): Promise<SeshApp> {
  const env = Object.fromEntries(
    Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
  )
  const packaged = process.env.SESH_E2E_APP
  const app = await electron.launch({
    // SESH_E2E_APP names a packaged sesh to test as people install it, instead of the build in out/.
    ...(packaged
      ? { executablePath: packaged, args: PACKAGED_SWITCHES }
      : { args: [path.join(ROOT, 'out', 'main', 'index.js')] }),
    env: {
      ...env,
      SESH_USER_DATA: dirs.userData,
      SESH_CLAUDE_PATH: claudePath,
      CLAUDE_CONFIG_DIR: dirs.claudeHome,
      SESH_FAKE_AGENT_LOG: dirs.agentLog,
      SESH_PIN_CHECK_MS: '200',
      SESH_WORKSPACE_SAVE_MS: '200',
      // Edge in memory: the tests never open, move or minimise the real Edge's windows.
      SESH_FAKE_EDGE: '1',
      SESH_FAKE_EDGE_FILE: dirs.fakeEdge,
      // Desktop notifications in memory: Playwright cannot see real ones, and the owner should not.
      SESH_FAKE_NOTIFICATIONS: '1',
      // The host's tray in a file, and its memory read often.
      SESH_FAKE_TRAY: '1',
      // Whether the host holds off sleep, in a file, so the tests never keep the PC awake.
      SESH_FAKE_KEEP_AWAKE: '1',
      SESH_HOST_POLL_MS: '300',
      ...gitBashEnv(),
      ...ownScreenEnv(),
      // The release notes of this repo, read from disk: the tests never use the network.
      SESH_RELEASE_NOTES_DIR: RELEASE_NOTES_DIR,
      SESH_BROWSER_DATA: ['edge', 'chrome', 'brave', 'vivaldi', 'opera']
        .map((browser) => `${browser}=${path.join(dirs.browserData, browser)}`)
        .join(';'),
      ...extraEnv,
    },
  })
  const sesh = new SeshApp(app, await mainPage(app), dirs, { claudePath, extraEnv })
  launched.push(sesh)
  return sesh
}

/**
 * How often a wait on something cheap to read looks again. Playwright's default backs off to a second, which each
 * launch, sesh start and screen wait would often pay in full.
 */
export const LOOK_OFTEN = { intervals: [50] }

/** What sesh calls the system's file manager in its menus and tooltips on this system. */
export const FILE_MANAGER = fileManagerName(process.platform)

/**
 * The screen of this worker, where the run gives a list of them (`SESH_E2E_DISPLAYS`, on Linux): tests on one screen
 * share its pointer and keyboard, so each worker has its own.
 */
function ownScreenEnv(): Record<string, string> {
  const screens = (process.env.SESH_E2E_DISPLAYS ?? '').split(' ').filter(Boolean)
  const screen = screens[base.info().parallelIndex % Math.max(screens.length, 1)]
  return screen ? { DISPLAY: screen } : {}
}

/** Git Bash, found once per worker, so the fake agent need not look for it before every hook. */
let foundGitBash: string | undefined | null = null

/** Tells the fake agent where Git Bash is, when there is one to tell. */
function gitBashEnv(): Record<string, string> {
  if (foundGitBash === null) foundGitBash = process.platform === 'win32' ? gitBash() : undefined
  return foundGitBash === undefined ? {} : { CLAUDE_CODE_GIT_BASH_PATH: foundGitBash }
}

/** Every sesh app the running test launched, ended after it even when the test fails. */
const launched: SeshApp[] = []

/** sesh's main window, the one with the session list. Restored floating windows can open before it. */
async function mainPage(app: ElectronApplication): Promise<Page> {
  let stop = (): void => undefined
  try {
    return await new Promise<Page>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('no main window')), START_MS)
      // Asked inside each window, so the list is seen as soon as it is drawn.
      const look = (page: Page): void => {
        const hasList = page.waitForFunction(() => document.querySelector('aside') !== null, undefined, {
          polling: 20,
          timeout: START_MS,
        })
        // A window that closes first, or never shows the list, is not the main one.
        hasList.then(
          () => resolve(page),
          () => undefined,
        )
      }
      stop = () => {
        clearTimeout(timer)
        app.off('window', look)
      }
      app.on('window', look)
      for (const page of app.windows()) look(page)
    })
  } finally {
    stop()
  }
}

interface Fixtures {
  dirs: TestDirs
  sesh: SeshApp
}

/** Each test gets its own folders, removed afterwards, and a running sesh app, quit if the test left it open. */
export const test = base.extend<Fixtures>({
  // Playwright's fixture API passes an object as the first argument; this fixture needs nothing from it.
  // eslint-disable-next-line no-empty-pattern
  dirs: async ({}, use) => {
    const dirs = makeTestDirs()
    await use(dirs)
    // An app still running when its host ends starts another, which the test's end would miss.
    try {
      await endTest(dirs)
    } finally {
      // Files of a killed app can stay locked for a moment.
      rmSync(dirs.root, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 })
    }
  },
  // Ended with every other app of the test by `dirs`, which ends the host last.
  sesh: async ({ dirs }, use) => {
    await use(await launchSesh(dirs))
  },
})

export { expect }

/** The agent of a sesh ends its turn with `message`, as Claude Code's Stop hook reports it. */
export function finishTurn(sesh: SeshApp, seshId: string, message: string): void {
  const eventsFile = path.join(sesh.dirs.userData, 'seshes', seshId, 'conversation-events.jsonl')
  const stop = { hook_event_name: 'Stop', last_assistant_message: message }
  appendFileSync(
    eventsFile,
    JSON.stringify({ hook_event_name: 'UserPromptSubmit' }) + '\n' + JSON.stringify(stop) + '\n',
  )
}

/** The desktop notifications sesh gave, as its test stand-in keeps them. */
export function toasts(sesh: SeshApp): Promise<ShownToast[]> {
  return sesh.page.evaluate(() => window.sesh.notifications.testShown())
}

/** The fake browser windows' first title words, front to back. */
export function browserStacking(dirs: TestDirs): string[] {
  return fakeBrowserFile(dirs).windows.map(({ title }) => title.split(' ')[0] ?? '')
}

/** The keyboard input of a terminal on `page`: the one of `tabId`, or the only one shown. */
export function terminalInput(page: Page, tabId?: string) {
  const scope = tabId ? `[data-tab-id="${tabId}"] ` : ''
  return page.locator(`${scope}[data-testid="terminal"] .xterm-helper-textarea`)
}
