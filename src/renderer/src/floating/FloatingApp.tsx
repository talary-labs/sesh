import { SquareArrowDownLeft } from 'lucide-react'
import { isConversationTab, seshIdOfTab, terminalLabel } from '../../../shared/tabs'
import { MarkdownView } from '../markdown/MarkdownView'
import { dock, quietly } from '../actions'
import { Button } from '../components/Button'
import { EndedNote } from '../sesh/EndedNote'
import { SeshNames } from '../sesh/SeshNames'
import { TerminalView } from '../terminal/TerminalView'
import { shortcutKey } from '../shortcuts'
import styles from './FloatingApp.module.css'
import { useFloatingSesh } from './useFloatingSesh'
import { useFloatingShortcuts } from './useFloatingShortcuts'

/** A floating window: one tab (a terminal, or a Markdown file), which takes the keyboard, and a way back. */
export function FloatingApp({ tabId }: { tabId: string }) {
  const seshId = seshIdOfTab(tabId)
  const { openSesh, settings } = useFloatingSesh(seshId)
  useFloatingShortcuts(tabId)
  if (!openSesh || !settings) return null
  const { sesh, status, terminals, markdown } = openSesh
  const conversation = isConversationTab(tabId)
  const terminal = terminals.find(({ id }) => id === tabId)
  const file = markdown.find(({ id }) => id === tabId)
  // A tab that has closed is gone; its window closes with it.
  if (!conversation && !terminal && !file) return null

  return (
    <div className={styles.window} data-sesh-id={seshId} data-tab-id={tabId}>
      <header className={styles.bar}>
        {terminal && (
          <span className={styles.tab} title={`${terminalLabel(terminal)} runs ${terminal.shell}`}>
            {terminalLabel(terminal)}
          </span>
        )}
        {file && (
          <span className={styles.tab} title={file.path}>
            {file.name}
          </span>
        )}
        <SeshNames sesh={sesh} classes={styles} title={sesh.folder} />
        <Button
          icon={SquareArrowDownLeft}
          label="Dock back"
          tooltip={`Put this ${file ? 'file' : 'terminal'} back into sesh's main window (${shortcutKey('float-sesh')}, or close this window)`}
          onClick={() => dock(tabId)}
        />
      </header>
      {file ? (
        <MarkdownView tabId={tabId} focused />
      ) : (
        <TerminalView
          key={conversation ? (openSesh.conversationRun ?? 0) : undefined}
          tabId={tabId}
          focused
          fontFamily={settings.fontFamily}
          fontSize={settings.fontSize}
        />
      )}
      {conversation && status.state === 'ended' && (
        <EndedNote
          seshId={seshId}
          status={status}
          closeTooltip="Close this sesh and its window. The conversation is kept"
          onClose={() => quietly('close the sesh', window.sesh.seshes.close(seshId))}
        />
      )}
    </div>
  )
}
