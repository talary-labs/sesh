import { useShallow } from 'zustand/react/shallow'
import { notificationsFor, unreadCount } from '../../shared/notifications'
import { notificationsSesh, setSeshKeepAwake } from './notifications/notification-actions'
import styles from './App.module.css'
import { newSesh, requestClose } from './actions'
import { Dialogs } from './components/Dialogs'
import { EmptyState } from './components/EmptyState'
import { SeshHeader } from './sesh/SeshHeader'
import { Sidebar } from './list/Sidebar'
import { useAppShortcuts } from './hooks/useAppShortcuts'
import { useMainProcessSync } from './hooks/useMainProcessSync'
import { SeshPanes } from './split/SeshPanes'
import { shownOpenSesh, useAppStore } from './store'

export function App() {
  useMainProcessSync()
  useAppShortcuts()
  // Only what the app shell shows: list updates and other changes do not draw every sesh again.
  const { seshes, shownSeshId, floatingTabIds, settings, doNotDisturb, unread, unreadThisSeshOnly, openDialog } =
    useAppStore(
      useShallow((state) => {
        const narrowedTo = notificationsSesh(state)
        return {
          seshes: state.seshes,
          shownSeshId: state.shownSeshId,
          floatingTabIds: state.floatingTabIds,
          settings: state.settings,
          doNotDisturb: state.doNotDisturb,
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
          onPages={() => openDialog({ kind: 'pages' })}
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
          <SeshPanes />
        </main>
      </div>
      <Dialogs />
    </div>
  )
}
