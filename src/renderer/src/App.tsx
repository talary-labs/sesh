import { useShallow } from 'zustand/react/shallow'
import { notificationsFor, unreadCount } from '../../shared/notifications'
import { notificationsSesh, setSeshKeepAwake } from './notifications/notification-actions'
import styles from './App.module.css'
import { newSesh, requestClose } from './actions'
import { Dialogs } from './components/Dialogs'
import { EmptyState } from './components/EmptyState'
import { SeshHeader } from './sesh/SeshHeader'
import { SeshView } from './sesh/SeshView'
import { Sidebar } from './list/Sidebar'
import { useAppShortcuts } from './hooks/useAppShortcuts'
import { useMainProcessSync } from './hooks/useMainProcessSync'
import { SplitLayout } from './split/SplitLayout'
import { shownOpenSesh, shownSplit, useAppStore } from './store'

export function App() {
  useMainProcessSync()
  useAppShortcuts()
  // Only what the app shell shows: list updates and other changes do not draw every sesh again.
  const {
    seshes,
    shownSeshId,
    split,
    floatingTabIds,
    settings,
    dialogOpen,
    doNotDisturb,
    webWindows,
    agentRequests,
    bookmarks,
    bookmarkSuggestions,
    unread,
    unreadThisSeshOnly,
    openDialog,
  } = useAppStore(
    useShallow((state) => {
      const narrowedTo = notificationsSesh(state)
      return {
        seshes: state.seshes,
        shownSeshId: state.shownSeshId,
        split: shownSplit(state),
        floatingTabIds: state.floatingTabIds,
        settings: state.settings,
        dialogOpen: state.dialog !== null || state.notices.length > 0 || state.arrivedIds.length > 0,
        doNotDisturb: state.doNotDisturb,
        webWindows: state.webWindows,
        agentRequests: state.agentRequests,
        bookmarks: state.bookmarks,
        bookmarkSuggestions: state.bookmarkSuggestions,
        unread: unreadCount(notificationsFor(state.notifications, narrowedTo?.sesh.id)),
        unreadThisSeshOnly: narrowedTo !== undefined,
        openDialog: state.openDialog,
      }
    }),
  )
  if (!settings) return null
  const shown = shownOpenSesh({ seshes, shownSeshId })

  return (
    <div className={styles.app}>
      <Sidebar />
      <div className={styles.workspace}>
        <SeshHeader
          shown={shown ?? null}
          floatingTabIds={floatingTabIds}
          onClose={(seshId) => void requestClose(seshId)}
          onNewSesh={() => void newSesh()}
          unreadNotifications={unread}
          unreadThisSeshOnly={unreadThisSeshOnly}
          onNotifications={() => openDialog({ kind: 'notifications' })}
          doNotDisturb={doNotDisturb}
          keepAwakeForAll={settings.keepAwake}
          onSetKeepAwake={setSeshKeepAwake}
          onSettings={() => openDialog({ kind: 'settings' })}
          onHelp={() => openDialog({ kind: 'help' })}
        />
        <main className={styles.main}>
          {seshes.length === 0 && <EmptyState onNewSesh={() => void newSesh()} />}
          <SplitLayout seshes={seshes} shownSeshId={shownSeshId} split={split}>
            {(openSesh, placement) => (
              <SeshView
                key={openSesh.sesh.id}
                openSesh={openSesh}
                shown={placement.shown}
                pane={placement.pane}
                takesKeyboard={openSesh.sesh.id === shownSeshId && !dialogOpen}
                floatingTabIds={floatingTabIds}
                settings={settings}
                webWindows={webWindows.filter(({ seshId }) => seshId === openSesh.sesh.id)}
                bookmarks={bookmarks}
                agentRequests={agentRequests.filter(({ seshId }) => seshId === openSesh.sesh.id)}
                suggestion={bookmarkSuggestions.find(({ seshId }) => seshId === openSesh.sesh.id)}
                onClose={() => void requestClose(openSesh.sesh.id)}
              />
            )}
          </SplitLayout>
        </main>
      </div>
      <Dialogs />
    </div>
  )
}
