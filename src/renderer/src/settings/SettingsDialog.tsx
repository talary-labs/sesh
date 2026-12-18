import { Bookmark, Check, Settings as SettingsIcon, X } from 'lucide-react'
import { useEffect, useId, useState, type SyntheticEvent } from 'react'
import { BROWSERS, effectiveBrowser } from '../../../shared/browsers'
import {
  DEFAULT_SETTINGS,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  settingsChanges,
  type AgentOpenChoice,
  type CloseChoice,
  type Settings,
  type SettingsPatch,
  type WaitLimit,
} from '../../../shared/settings'
import type { ShellList } from '../../../shared/shells'
import { loadInstalledBrowsers } from '../actions'
import { useAppStore } from '../store'
import { Button } from '../components/Button'
import { Dialog } from '../components/Dialog'
import { BrowserSelect } from './BrowserSelect'
import { CheckboxSetting } from './CheckboxSetting'
import { ExtensionSection } from './ExtensionSection'
import { ChoiceSetting, type ChoiceOption } from './ChoiceSetting'
import { ShellSelect, shellName } from './ShellSelect'
import styles from './SettingsDialog.module.css'

const WAIT_OPTIONS: ChoiceOption<WaitLimit>[] = [
  { value: '30m', label: '30 minutes' },
  { value: '1h', label: '1 hour' },
  { value: '2h', label: '2 hours' },
  { value: '4h', label: '4 hours' },
  { value: '8h', label: '8 hours' },
  { value: '12h', label: '12 hours' },
]

const CLOSE_OPTIONS: ChoiceOption<CloseChoice>[] = [
  {
    value: 'ask',
    label: 'Ask each time',
    help: 'sesh asks whether to keep the seshes running or stop them, with an option to remember the answer.',
  },
  {
    value: 'keep',
    label: 'Keep them running',
    help: 'The seshes carry on in the background. The sesh icon by the clock shows them and can stop them.',
  },
  {
    value: 'stop',
    label: 'Stop them',
    help: 'Every sesh stops when sesh closes, and is resumed with its history when sesh starts again.',
  },
]

const AGENT_PAGES_OPTIONS: ChoiceOption<AgentOpenChoice>[] = [
  {
    value: 'always',
    label: 'Always open in sesh',
    help: 'Pages open by themselves as web windows of the sesh whose agent or tool opened them.',
  },
  {
    value: 'ask',
    label: 'Ask first',
    help: 'The sesh shows each page the agent wants to open, and it opens only when you choose Open in sesh.',
  },
  {
    value: 'never',
    label: 'Never open in sesh',
    help: 'Pages open in your browser the normal way, outside sesh, and belong to no sesh.',
  },
]

const AGENT_MARKDOWN_OPTIONS: ChoiceOption<AgentOpenChoice>[] = [
  {
    value: 'always',
    label: 'Always open in sesh',
    help: 'Files open by themselves as Markdown tabs of the sesh, shown formatted and kept up to date.',
  },
  {
    value: 'ask',
    label: 'Ask first',
    help: 'The sesh shows which file the agent wants to open, and you open or dismiss it.',
  },
  {
    value: 'never',
    label: 'Never open in sesh',
    help: 'Files open in the program your computer uses for Markdown files, outside sesh.',
  },
]

const AGENT_THIS_PAGE_OPTIONS: ChoiceOption<AgentOpenChoice>[] = [
  {
    value: 'always',
    label: 'Always tell the agent',
    help: 'The agent is told the title and address of the page you look at in its sesh whenever it asks.',
  },
  {
    value: 'ask',
    label: 'Ask first',
    help: 'The sesh shows which page the agent would be told, and it is told only when you choose Tell the agent.',
  },
  {
    value: 'never',
    label: 'Never tell the agent',
    help: 'The agent is told your settings do not allow it, and asks you for the address instead.',
  },
]

const FONT_SUGGESTIONS = [DEFAULT_SETTINGS.fontFamily, 'Cascadia Code', 'Consolas', 'JetBrains Mono', 'Fira Code']

interface SettingsDialogProps {
  settings: Settings
  /** Called with only the settings the user changed. */
  onSave: (changes: SettingsPatch) => void
  onClose: () => void
  /** Closes Settings without saving and opens the Bookmarks window. */
  onManageBookmarks: () => void
}

/** Every setting, with help for each. Saved settings apply to every open sesh at once. */
export function SettingsDialog({ settings, onSave, onClose, onManageBookmarks }: SettingsDialogProps) {
  /** The settings as the dialog opened, to tell what the user changed from what changed elsewhere meanwhile. */
  const [opened] = useState(settings)
  const [draft, setDraft] = useState(settings)
  // Kept as typed, so the field can be cleared and retyped. The form's own checks block saving an invalid size.
  const [fontSizeText, setFontSizeText] = useState(String(settings.fontSize))
  const ids = {
    font: useId(),
    fonts: useId(),
    size: useId(),
    agent: useId(),
    shell: useId(),
    browser: useId(),
    agentPages: useId(),
    whenClosing: useId(),
    longestWait: useId(),
    agentMarkdown: useId(),
    agentThisPage: useId(),
  }
  const [shells, setShells] = useState<ShellList | null>(null)
  const browsers = useAppStore((state) => state.installedBrowsers)
  const browserMissing = browsers !== null && !browsers.includes(draft.webBrowser)
  const fallback = browsers && effectiveBrowser(draft.webBrowser, browsers)

  useEffect(() => {
    void window.sesh.terminals.shells().then(setShells, () => setShells(null))
    loadInstalledBrowsers()
  }, [])

  const submit = (event: SyntheticEvent): void => {
    event.preventDefault()
    onSave(settingsChanges(opened, { ...draft, fontSize: Number(fontSizeText) }))
  }

  return (
    <Dialog
      title="Settings"
      icon={SettingsIcon}
      onClose={onClose}
      actions={
        <>
          <Button icon={X} label="Cancel" tooltip="Close without saving (Esc)" onClick={onClose} />
          <Button
            icon={Check}
            label="Save"
            tooltip="Save and apply to every open sesh (Enter)"
            variant="primary"
            type="submit"
            form="settings-form"
          />
        </>
      }
    >
      <form id="settings-form" onSubmit={submit}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.font}>
            Terminal font
          </label>
          <input
            id={ids.font}
            className={styles.input}
            list={ids.fonts}
            value={draft.fontFamily}
            onChange={(event) => setDraft({ ...draft, fontFamily: event.target.value })}
          />
          <datalist id={ids.fonts}>
            {FONT_SUGGESTIONS.map((font) => (
              <option key={font} value={font} />
            ))}
          </datalist>
          <span className={styles.help}>
            Any installed monospaced font. List several, separated by commas, and the first one installed is used.
          </span>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.size}>
            Text size
          </label>
          <input
            id={ids.size}
            className={styles.input}
            type="number"
            min={FONT_SIZE_MIN}
            max={FONT_SIZE_MAX}
            required
            value={fontSizeText}
            onChange={(event) => setFontSizeText(event.target.value)}
          />
          <span className={styles.help}>
            From {FONT_SIZE_MIN} to {FONT_SIZE_MAX}. You can also zoom with <kbd>Ctrl+=</kbd> and <kbd>Ctrl+-</kbd>, or{' '}
            <kbd>Ctrl</kbd> and the mouse wheel.
          </span>
        </div>

        <div
          className={styles.preview}
          style={{ fontFamily: draft.fontFamily, fontSize: Number(fontSizeText) || settings.fontSize }}
        >
          {'> Preview: 0O 1lI {} => ✓ ─┼─'}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.agent}>
            Claude Code program
          </label>
          <input
            id={ids.agent}
            className={styles.input}
            placeholder="Found automatically"
            value={draft.agentPath}
            onChange={(event) => setDraft({ ...draft, agentPath: event.target.value })}
          />
          <span className={styles.help}>
            Leave empty to find claude on your PATH and in the usual install folders. Set the full path only if sesh
            cannot find it. Used for new seshes.
          </span>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.shell}>
            Default shell for new terminals
          </label>
          <ShellSelect
            id={ids.shell}
            shells={shells}
            value={draft.defaultShell}
            onChange={(defaultShell) => setDraft({ ...draft, defaultShell })}
          />
          <span className={styles.help}>
            The shell <kbd>Ctrl+Shift+`</kbd> opens in a sesh&apos;s folder, marked default in the + menu of the tab
            bar. That menu opens any other shell once.
          </span>
          {shells?.missingChoice && draft.defaultShell === settings.defaultShell && (
            <span className={styles.warning} role="status">
              {shells.missingChoice} was not found on this computer. New terminals use{' '}
              {shellName(shells, shells.defaultId)} until it is back or you choose another.
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor={ids.browser}>
            Browser for web pages
          </label>
          <BrowserSelect
            id={ids.browser}
            browsers={browsers}
            missing={browserMissing}
            value={draft.webBrowser}
            onChange={(webBrowser) => setDraft({ ...draft, webBrowser })}
          />
          <span className={styles.help}>
            Where sesh opens a sesh&apos;s web pages, in your normal browser with its logins. Only browsers installed on
            this computer are listed. Windows already open stay in their browser. The agent can still open one page in
            another installed browser.
          </span>
          {browserMissing && (
            <span className={styles.warning} role="status">
              {BROWSERS[draft.webBrowser].name} is not installed on this computer.{' '}
              {fallback
                ? `Pages open in ${BROWSERS[fallback].name} until it is back or you choose another.`
                : 'No supported browser is installed, so web pages cannot open.'}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <CheckboxSetting
            label="Minimise other seshes' web windows when switching"
            checked={draft.stepBackOtherWebWindows}
            onChange={(stepBackOtherWebWindows) => setDraft({ ...draft, stepBackOtherWebWindows })}
          >
            When on, switching to a sesh minimises the web windows of every other sesh, so only the shown sesh&apos;s
            stay in view. When off, they stay where they are. The shown sesh&apos;s web windows come forward either way.
          </CheckboxSetting>
        </div>

        <div className={styles.field}>
          <CheckboxSetting
            label="Bring back open seshes when sesh starts"
            checked={draft.restoreOnStart}
            onChange={(restoreOnStart) => setDraft({ ...draft, restoreOnStart })}
          >
            When on, the seshes open when sesh last closed, crashed or the computer restarted open again, with their
            conversations resumed, their terminal and Markdown tabs, floating windows and web windows. When off, sesh
            starts empty and those seshes wait in the session list. Seshes still running always come back, as closing
            sesh does not stop them.
          </CheckboxSetting>
        </div>

        <div className={styles.field}>
          <CheckboxSetting
            label="Group the Active section by folder"
            checked={draft.groupActiveByFolder}
            onChange={(groupActiveByFolder) => setDraft({ ...draft, groupActiveByFolder })}
          >
            When on, the open seshes at the top of the session list are grouped by folder, like the folders below them,
            and each folder can be collapsed. When off, they are one list, most recent first. The button beside the
            Active title switches it too.
          </CheckboxSetting>
        </div>

        <div className={styles.field}>
          <CheckboxSetting
            label="Group the Conversations panel by folder"
            checked={draft.groupConversationsByFolder}
            onChange={(groupConversationsByFolder) => setDraft({ ...draft, groupConversationsByFolder })}
          >
            When on, every sesh and conversation in the Conversations panel is listed under its folder, and each folder
            can be collapsed. When off, they are one list, newest first, each naming its folder. The button beside the
            Conversations title switches it too.
          </CheckboxSetting>
        </div>

        <div className={styles.field}>
          <CheckboxSetting
            label="Keep the PC awake while seshes work"
            checked={draft.keepAwake}
            onChange={(keepAwake) => setDraft({ ...draft, keepAwake })}
          >
            When on, the PC does not go to sleep while any open sesh works: while Claude works on a turn, and while its
            helper agents or background commands run, and while it waits for something outside this PC that the agent
            said it waits for. A question waiting for you does not count. On a PC with Modern Standby (most recent
            laptops) the screen stays on while seshes work, as Windows would otherwise go to standby once the screen
            turns off. On other PCs the screen can still turn off. Closing a laptop lid does what Windows is set to do.
            It holds while the sesh window is closed. When off, the cup beside a sesh's name keeps the PC awake for that
            sesh only.
          </CheckboxSetting>
        </div>

        <ChoiceSetting
          id={ids.longestWait}
          label="Longest wait the agent may declare"
          help="When the agent ends its turn to wait for something outside this PC, such as a CI run, it tells sesh how long it will wait. sesh shows the wait with the sesh's background work, and a sesh chosen to keep the PC awake keeps it awake until the wait ends. A longer wait is cut to this, so a forgotten one cannot keep the PC awake for long."
          tooltip="The longest time one wait the agent declares counts as work"
          options={WAIT_OPTIONS}
          value={draft.longestWait}
          onChange={(longestWait) => setDraft({ ...draft, longestWait })}
        />

        <ChoiceSetting
          id={ids.whenClosing}
          label="When sesh closes with seshes running"
          help="What closing the sesh window does while any sesh's conversation or terminals run. With nothing running, sesh just closes."
          options={CLOSE_OPTIONS}
          value={draft.whenClosingWithSeshes}
          onChange={(whenClosingWithSeshes) => setDraft({ ...draft, whenClosingWithSeshes })}
        />

        <ChoiceSetting
          id={ids.agentPages}
          label="Pages the agent opens"
          help="What happens when the agent in a sesh, or a tool started from it, opens a web page."
          options={AGENT_PAGES_OPTIONS}
          value={draft.agentPages}
          onChange={(agentPages) => setDraft({ ...draft, agentPages })}
        />

        <ChoiceSetting
          id={ids.agentMarkdown}
          label="Markdown files the agent opens"
          help="What happens when the agent in a sesh, or a tool started from it, opens a Markdown file, such as a plan it wrote."
          options={AGENT_MARKDOWN_OPTIONS}
          value={draft.agentMarkdown}
          onChange={(agentMarkdown) => setDraft({ ...draft, agentMarkdown })}
        />

        <ExtensionSection />

        <ChoiceSetting
          id={ids.agentThisPage}
          label="Tell the agent which page you are looking at"
          help="When you say 'this ticket' or 'this page', the agent can ask sesh which page you are looking at in its sesh. sesh tells it the page's title and address only; the agent reads the page itself with the Claude browser extension."
          options={AGENT_THIS_PAGE_OPTIONS}
          value={draft.agentThisPage}
          onChange={(agentThisPage) => setDraft({ ...draft, agentThisPage })}
        />

        <div className={styles.field}>
          <span className={styles.label}>Bookmarks</span>
          <span className={styles.help}>
            Named pages, some with blanks such as a ticket number, that open in a sesh. Your bookmarks are kept in
            bookmarks.json in sesh&apos;s data folder, so you can back them up or sync them.
          </span>
          <CheckboxSetting
            label="Suggest bookmarks"
            checked={draft.suggestBookmarks}
            onChange={(suggestBookmarks) => setDraft({ ...draft, suggestBookmarks })}
          >
            When you open three pages of the same kind in a day, such as three tickets, sesh offers to save them as one
            smart address. The agent never saves bookmarks.
          </CheckboxSetting>
          <CheckboxSetting
            label="Show pages from the browser's history"
            checked={draft.pagesFromHistory}
            onChange={(pagesFromHistory) => setDraft({ ...draft, pagesFromHistory })}
          >
            The Bookmarks panel also lists the pages you visit often in the browser sesh opens pages in. sesh reads that
            browser&apos;s history on this computer only, never changes it and never sends it anywhere. Addresses that
            look as if they hold a secret are not shown.
          </CheckboxSetting>
          <CheckboxSetting
            label="Let the agent see the browser's history"
            checked={draft.agentSeesHistory && draft.pagesFromHistory}
            disabled={!draft.pagesFromHistory}
            onChange={(agentSeesHistory) => setDraft({ ...draft, agentSeesHistory })}
          >
            When on, sesh gives the agent in a sesh the same visited pages when it asks, by name and address, to find a
            page for you. What the agent reads goes to its provider like the rest of the conversation. When off, sesh
            does not give the agent the history. This is not a lock: the agent runs as you on this computer, so sesh
            cannot stop it from reading the browser&apos;s own files.
          </CheckboxSetting>
          <div>
            <Button
              icon={Bookmark}
              label="Manage bookmarks..."
              tooltip="Close Settings without saving, and open the Bookmarks window"
              onClick={onManageBookmarks}
            />
          </div>
        </div>
      </form>
    </Dialog>
  )
}
