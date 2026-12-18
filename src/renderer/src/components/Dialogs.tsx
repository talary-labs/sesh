import { History, RotateCw, X } from 'lucide-react'
import { closeSesh, closeTerminal, newSesh, openEntry, saveSettings } from '../actions'
import { unpinFolder } from '../list/pin-actions'
import { shownOpenSesh, useAppStore } from '../store'
import { BookmarkForm } from '../bookmarks/BookmarkForm'
import { BookmarkSearch } from '../bookmarks/BookmarkSearch'
import { BookmarksDialog } from '../bookmarks/BookmarksDialog'
import { PagesPanel } from '../pages/PagesPanel'
import { CloseSeshDialog } from '../sesh/CloseSeshDialog'
import { ConfirmDialog } from './ConfirmDialog'
import { HelpDialog } from './HelpDialog'
import { WhatsNewDialog } from '../whats-new/WhatsNewDialog'
import { MissingPinDialog } from '../list/MissingPinDialog'
import { NoticeDialog } from './NoticeDialog'
import { DoNotDisturbEndedDialog } from '../notifications/DoNotDisturbEndedDialog'
import { NotificationsPanel } from '../notifications/NotificationsPanel'
import { ProblemDialog } from './ProblemDialog'
import { SettingsDialog } from '../settings/SettingsDialog'

/** Whichever dialog is open. Notices from the main process come first. */
export function Dialogs() {
  const {
    dialog,
    settings,
    notices,
    notifications,
    arrivedIds,
    clearArrived,
    openDialog,
    closeDialog,
    dismissNotice,
    seshes,
    shownSeshId,
    hasWhatsNew,
  } = useAppStore()
  const shown = shownOpenSesh({ seshes, shownSeshId })?.sesh
  const shownFolder = shown?.folder
  const notice = notices[0]
  if (notice !== undefined) return <NoticeDialog key={notice} message={notice} onClose={dismissNotice} />

  switch (dialog?.kind) {
    case undefined: {
      // Shown once no other dialog is open, so it never takes the place of one the user works in.
      const arrived = notifications.filter(({ id }) => arrivedIds.includes(id))
      if (arrived.length === 0) return null
      return (
        <DoNotDisturbEndedDialog
          arrived={arrived}
          onClose={clearArrived}
          onShowAll={() => {
            clearArrived()
            openDialog({ kind: 'notifications' })
          }}
        />
      )
    }
    case 'settings':
      return settings ? (
        <SettingsDialog
          settings={settings}
          onSave={(next) => void saveSettings(next)}
          onClose={closeDialog}
          onManageBookmarks={() => openDialog({ kind: 'bookmarks' })}
        />
      ) : null
    case 'help':
      return (
        <HelpDialog
          hasWhatsNew={hasWhatsNew}
          onWhatsNew={() => openDialog({ kind: 'whats-new' })}
          onClose={closeDialog}
        />
      )
    case 'whats-new':
      return <WhatsNewDialog onClose={closeDialog} />
    case 'notifications':
      return (
        <NotificationsPanel
          notifications={notifications}
          thisSeshOnly={settings?.notificationsThisSeshOnly ?? false}
          shown={shown}
          onClose={closeDialog}
        />
      )
    case 'bookmark-search':
      return (
        <BookmarkSearch
          seshId={dialog.seshId}
          {...(dialog.start ? { start: dialog.start } : {})}
          onClose={closeDialog}
        />
      )
    case 'pages':
      return <PagesPanel seshId={shown?.id ?? null} seshFolder={shownFolder} onClose={closeDialog} />
    case 'bookmarks':
      return <BookmarksDialog {...(shownFolder ? { seshFolder: shownFolder } : {})} onClose={closeDialog} />
    case 'bookmark-form': {
      const done = (): void => (dialog.back ? openDialog({ kind: dialog.back }) : closeDialog())
      return (
        <BookmarkForm
          key={JSON.stringify(dialog.draft)}
          draft={dialog.draft}
          {...(dialog.seshFolder ? { seshFolder: dialog.seshFolder } : {})}
          onSaved={done}
          onClose={done}
        />
      )
    }
    case 'problem':
      return (
        <ProblemDialog
          problem={dialog.problem}
          action={dialog.action}
          onClose={closeDialog}
          onOpenSettings={() => openDialog({ kind: 'settings' })}
          onChooseFolder={() => void newSesh()}
        />
      )
    case 'missing-pin':
      return (
        <MissingPinDialog
          folder={dialog.folder}
          onUnpin={() => void unpinFolder(dialog.folder)}
          onClose={closeDialog}
        />
      )
    case 'confirm-in-use':
      return (
        <ConfirmDialog
          title="This conversation is in use elsewhere"
          confirmLabel="Open anyway"
          confirmIcon={History}
          confirmTooltip="Open the conversation in sesh as well"
          onConfirm={() => void openEntry(dialog.entry, true)}
          onCancel={closeDialog}
        >
          <p>Claude Code is running this conversation outside sesh, for example in a plain terminal.</p>
          <p>
            Opening it here as well means two copies write to the same conversation. Quit the other one first if you
            can.
          </p>
        </ConfirmDialog>
      )
    case 'confirm-close':
      return (
        <ConfirmDialog
          title="Close this sesh?"
          confirmLabel="Close sesh"
          confirmIcon={X}
          confirmTooltip="Stop what runs in it and close the sesh with its terminals"
          onConfirm={() => closeSesh(dialog.seshId)}
          onCancel={closeDialog}
        >
          <p>{closeSeshQuestion(dialog.conversationRunning, dialog.busyTerminals)} Closing the sesh stops it.</p>
          <p>The conversation is saved. You can resume it from the session list. Its terminals are not brought back.</p>
        </ConfirmDialog>
      )
    case 'confirm-close-terminal':
      return (
        <ConfirmDialog
          title={`Close ${dialog.label}?`}
          confirmLabel="Close terminal"
          confirmIcon={X}
          confirmTooltip="Stop the command and close the terminal"
          onConfirm={() => closeTerminal(dialog.tabId)}
          onCancel={closeDialog}
        >
          <p>A command may still be running in {dialog.label}. Closing the terminal stops it.</p>
        </ConfirmDialog>
      )
    case 'close-sesh':
      return (
        <CloseSeshDialog
          question={dialog.question}
          onAnswer={(answer, remember) => {
            closeDialog()
            void window.sesh.app.answerClose(answer, remember)
          }}
          onCancel={closeDialog}
        />
      )
    case 'update-waiting':
      return (
        <ConfirmDialog
          title="An update for the sesh host is waiting"
          confirmLabel="Restart sesh host"
          confirmIcon={RotateCw}
          confirmTooltip="Stop every sesh, start the new sesh host and resume each sesh with its history"
          onConfirm={() => {
            closeDialog()
            void window.sesh.app.restartHost()
          }}
          onCancel={closeDialog}
        >
          <p>
            sesh was updated while seshes ran, so they still run in the older sesh host. Restarting it stops every sesh
            and resumes each with its history; whatever an agent is doing now is cut off.
          </p>
          <p>You can also do it later from the sesh icon by the clock.</p>
        </ConfirmDialog>
      )
  }
}

/** What still runs in a sesh, for the question before closing it. */
function closeSeshQuestion(conversationRunning: boolean, busyTerminals: number): string {
  const terminals = busyTerminals === 1 ? 'a terminal' : `${busyTerminals} terminals`
  if (conversationRunning && busyTerminals > 0) {
    return `Claude Code is still running in this sesh, and a command may still be running in ${terminals}.`
  }
  if (conversationRunning) return 'Claude Code is still running in this sesh.'
  return `A command may still be running in ${terminals} of this sesh.`
}
