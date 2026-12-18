import type { AgentRequest } from '../../../shared/agent-requests'
import type { OpenSesh } from '../../../shared/sesh'
import { seshLabel } from '../../../shared/sesh-names'
import type { Settings } from '../../../shared/settings'
import type { Bookmark } from '../../../shared/bookmarks/types'
import type { WebWindow } from '../../../shared/web'
import { isMarkdownTab, namedTabs } from '../../../shared/tabs'
import { shortcutKey } from '../shortcuts'
import type { BookmarkSuggestion } from '../../../shared/bookmarks/suggestions'
import { AgentRequestsBar } from './AgentRequestsBar'
import { BookmarkSuggestionBar } from '../bookmarks/BookmarkSuggestionBar'
import { EndedNote } from './EndedNote'
import { retryRestore, showSesh } from '../actions'
import { PaneHeader } from '../split/PaneHeader'
import { rectStyle } from '../split/pane-rects'
import type { PanePlace } from '../split/SplitLayout'
import splitStyles from '../split/Split.module.css'
import { FloatingNotice } from '../floating/FloatingNotice'
import { MarkdownView } from '../markdown/MarkdownView'
import { RestoredNote, isRestoredStatus } from './RestoredNote'
import { SeshTabs } from '../tabs/SeshTabs'
import styles from './SeshView.module.css'
import { TerminalView } from '../terminal/TerminalView'

interface SeshViewProps {
  openSesh: OpenSesh
  shown: boolean
  /** Set when the sesh shows as a pane of a split: where the pane is, and whether it has the keyboard. */
  pane?: PanePlace | undefined
  /** The shown sesh takes the keyboard, unless a dialog has it. */
  takesKeyboard: boolean
  /** The tabs that float in a window of their own. The main window says so in their place. */
  floatingTabIds: string[]
  settings: Settings
  /** The web windows this sesh owns, shown as tabs. */
  webWindows: WebWindow[]
  /** The owner's bookmarks, for the pinned ones in the tab bar's menu. */
  bookmarks: Bookmark[]
  /** Pages and Markdown files the agent or a tool asked to open in this sesh, waiting for the user. */
  agentRequests: AgentRequest[]
  /** sesh's offer to save pages opened often in this sesh as a bookmark, if any. */
  suggestion: BookmarkSuggestion | undefined
  onClose: () => void
}

/**
 * One sesh: its tab bar, what the agent asked to open, its tabs, and a note once the conversation has ended. Every tab
 * stays mounted, so its screen is kept.
 */
export function SeshView({
  openSesh,
  shown,
  pane,
  takesKeyboard,
  floatingTabIds,
  settings,
  webWindows,
  bookmarks,
  agentRequests,
  suggestion,
  onClose,
}: SeshViewProps) {
  const { sesh, status, shownTabId } = openSesh
  const tabIds = [sesh.id, ...namedTabs(openSesh).map(({ id }) => id)]
  const takePaneKeyboard = (): void => showSesh(sesh.id, { focus: false })
  return (
    <section
      className={`${styles.view} ${shown ? '' : styles.hidden} ${pane ? splitStyles.pane : ''}`}
      style={pane ? rectStyle(pane.rect) : undefined}
      aria-label={seshLabel(sesh)}
      data-sesh-id={sesh.id}
      data-pane={pane ? (pane.hasKeyboard ? 'keyboard' : 'other') : undefined}
      // A click or the keyboard arriving in a pane makes it the pane with the keyboard.
      onPointerDownCapture={pane && !pane.hasKeyboard ? takePaneKeyboard : undefined}
      onFocusCapture={pane && !pane.hasKeyboard ? takePaneKeyboard : undefined}
    >
      {pane && <PaneHeader openSesh={openSesh} hasKeyboard={pane.hasKeyboard} maximised={pane.maximised} />}
      <SeshTabs openSesh={openSesh} floatingTabIds={floatingTabIds} webWindows={webWindows} bookmarks={bookmarks} />
      {agentRequests.length > 0 && <AgentRequestsBar requests={agentRequests} shownTabId={shownTabId} />}
      {suggestion && <BookmarkSuggestionBar suggestion={suggestion} seshFolder={sesh.folder} shownTabId={shownTabId} />}
      <div className={styles.body}>
        <div className={styles.tabs}>
          {tabIds.map((tabId) => (
            <div
              key={tabId}
              className={`${styles.pane} ${tabId === shownTabId ? '' : styles.hidden}`}
              data-tab-id={tabId}
              role="tabpanel"
            >
              {tabId === sesh.id && isRestoredStatus(status) ? (
                <RestoredNote
                  seshId={sesh.id}
                  status={status}
                  closeTooltip={`Close this sesh (${shortcutKey('close-sesh')})`}
                  onRetry={() => retryRestore(sesh.id)}
                  onClose={onClose}
                />
              ) : floatingTabIds.includes(tabId) ? (
                <FloatingNotice tabId={tabId} />
              ) : isMarkdownTab(tabId) ? (
                <MarkdownView tabId={tabId} focused={takesKeyboard && tabId === shownTabId} />
              ) : (
                <TerminalView
                  // A conversation started again is a new process, so its view attaches afresh.
                  key={tabId === sesh.id ? (openSesh.conversationRun ?? 0) : undefined}
                  tabId={tabId}
                  focused={takesKeyboard && tabId === shownTabId}
                  fontFamily={settings.fontFamily}
                  fontSize={settings.fontSize}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      {status.state === 'ended' && !isRestoredStatus(status) && (
        <EndedNote
          seshId={sesh.id}
          status={status}
          closeTooltip={`Close this sesh (${shortcutKey('close-sesh')})`}
          onClose={onClose}
        />
      )}
    </section>
  )
}
