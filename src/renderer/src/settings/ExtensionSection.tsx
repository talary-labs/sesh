import { CircleCheck, CircleSlash, Copy, FolderOpen, Globe } from 'lucide-react'
import { useEffect, useState } from 'react'
import { BROWSERS, type BrowserId } from '../../../shared/browsers'
import type { ExtensionStatus } from '../../../shared/extension'
import { ask } from '../actions'
import { fileManagerName } from '../file-manager'
import { useAppStore } from '../store'
import { Button } from '../components/Button'
import styles from './SettingsDialog.module.css'

/** sesh's browser extension in Settings: what it does, whether it is connected, and how to install it. */
export function ExtensionSection() {
  const [status, setStatus] = useState<ExtensionStatus | null>(null)
  useEffect(() => {
    void window.sesh.extension.status().then(setStatus, () => setStatus(null))
    return window.sesh.extension.onChanged(setStatus)
  }, [])

  const openFolder = async (): Promise<void> => {
    const problem = await ask(() => window.sesh.extension.openFolder())
    if (problem) useAppStore.getState().addNotices([`The extension's folder could not be opened: ${problem}`])
  }
  const installed = useAppStore((state) => state.installedBrowsers)
  const rows = extensionBrowsers(installed ?? [], status?.connected ?? [])

  return (
    <div className={styles.field}>
      <span className={styles.label}>Browser extension</span>
      <ExtensionStatusRows browsers={rows} status={status} />
      {status?.problem && (
        <span className={styles.warning} role="status" data-extension-problem>
          sesh cannot reach the extension: {status.problem}.
        </span>
      )}
      <span className={styles.help}>
        sesh&apos;s extension for Edge, Chrome and Chromium, on Windows and Linux, keeps each sesh&apos;s pages in a
        browser tab group named after the sesh, in its colour. A sesh&apos;s tab bar lists exactly the tabs in its
        groups: drag a tab into a group to add it to that sesh, or out to take it away, or right-click a web page and
        choose Move to sesh. Showing a sesh collapses the other seshes&apos; groups. After the browser restarts, each
        sesh&apos;s groups come back with the pages they were on. It sends sesh each tab&apos;s address and title, never
        what a page contains. Without it, each web window shows as one tab.
      </span>
      <ol className={`${styles.help} ${styles.steps}`}>
        <li>
          Open <kbd>edge://extensions</kbd> in Edge, or <kbd>chrome://extensions</kbd> in Chrome.
        </li>
        <li>Turn on Developer mode, and keep it on: with it off, the browser turns the extension off.</li>
        <li>Choose Load unpacked and pick the folder below. sesh connects within a few seconds.</li>
      </ol>
      {status && (
        <code className={styles.path} data-extension-folder>
          {status.folder}
        </code>
      )}
      <div className={styles.buttons}>
        <Button
          icon={FolderOpen}
          label="Open folder"
          tooltip={`Open the extension's folder in ${fileManagerName(window.sesh.platform)}`}
          disabled={!status}
          onClick={() => void openFolder()}
        />
        <Button
          icon={Copy}
          label="Copy path"
          tooltip="Copy the extension's folder path, to paste when the browser asks for it"
          disabled={!status}
          onClick={() => status && void ask(() => window.sesh.clipboard.writeText(status.folder))}
        />
      </div>
    </div>
  )
}

/** Whether the extension is connected in each browser, as one live region that reads out each change. */
export function ExtensionStatusRows({
  browsers,
  status,
}: {
  browsers: readonly BrowserId[]
  status: ExtensionStatus | null
}) {
  return (
    <div role="status" aria-label="Browser extension status">
      <ul className={styles.extensionRows}>
        {browsers.map((browser) => {
          const on = status?.connected.includes(browser) === true
          return (
            <li key={browser} className={styles.extensionRow} data-extension-browser={browser}>
              <Globe size={16} aria-hidden />
              <span className={styles.extensionBrowser}>{BROWSERS[browser].name}</span>
              <span className={on ? styles.badgeOn : styles.badgeOff} data-extension-badge>
                {on ? <CircleCheck size={13} aria-hidden /> : <CircleSlash size={13} aria-hidden />}
                {status === null ? 'Checking...' : on ? 'Connected' : 'Not connected'}
              </span>
              {status !== null && !on && (
                <span className={styles.help}>
                  Turn the extension on in <kbd>{browser}://extensions</kbd>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Edge and Chrome where installed, and any other browser the extension is connected in; Edge alone when none is. */
export function extensionBrowsers(installed: readonly BrowserId[], connected: readonly BrowserId[]): BrowserId[] {
  const rows = (['edge', 'chrome'] as const).filter((browser) => installed.includes(browser))
  const all = [...rows, ...connected.filter((browser) => !rows.includes(browser as 'edge' | 'chrome'))]
  return all.length > 0 ? all : ['edge']
}
