import { useEffect } from 'react'
import {
  focusListSearch,
  newSesh,
  openMarkdownFile,
  openTerminal,
  requestClose,
  showNeighbourSesh,
  showNeighbourTab,
  shownTabId,
  toggleFloating,
  toggleList,
  toggleListCollapsed,
  zoom,
} from '../actions'
import { showNeighbourPane, toggleFloatingSplit, toggleMaximised } from '../split/split-actions'
import { shortcutFor, type ShortcutAction } from '../shortcuts'
import { useAppStore } from '../store'

function runShortcut(action: ShortcutAction): void {
  const { shownSeshId, openDialog } = useAppStore.getState()
  const actions: Record<ShortcutAction, () => void> = {
    'new-sesh': () => void newSesh(),
    'close-sesh': () => shownSeshId && void requestClose(shownSeshId),
    'next-sesh': () => showNeighbourSesh(1),
    'previous-sesh': () => showNeighbourSesh(-1),
    'new-terminal': () => shownSeshId && openTerminal(shownSeshId),
    'new-markdown': () => shownSeshId && openMarkdownFile(shownSeshId),
    notifications: () => openDialog({ kind: 'notifications' }),
    'next-tab': () => showNeighbourTab(1),
    'previous-tab': () => showNeighbourTab(-1),
    'next-pane': () => showNeighbourPane(1),
    'previous-pane': () => showNeighbourPane(-1),
    'maximise-pane': toggleMaximised,
    'float-split': toggleFloatingSplit,
    'float-sesh': () => {
      const tabId = shownTabId()
      if (tabId) toggleFloating(tabId)
    },
    'search-list': focusListSearch,
    'toggle-list': toggleList,
    'toggle-list-collapsed': toggleListCollapsed,
    'open-web-page': () => shownSeshId && openDialog({ kind: 'bookmark-search', seshId: shownSeshId }),
    pages: () => openDialog({ kind: 'pages' }),
    'zoom-in': () => zoom(1),
    'zoom-out': () => zoom(-1),
    'zoom-reset': () => zoom(0),
    settings: () => openDialog({ kind: 'settings' }),
    help: () => openDialog({ kind: 'help' }),
  }
  actions[action]()
}

/**
 * sesh's keyboard shortcuts, handled in the capture phase before the terminal sees the key. They never clash with the
 * agent's keys. While a dialog is open, keys belong to the dialog.
 */
export function useAppShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      const { dialog, notices } = useAppStore.getState()
      if (dialog || notices.length > 0) return
      const action = shortcutFor(event)
      if (!action) return
      event.preventDefault()
      event.stopPropagation()
      runShortcut(action)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])
}
