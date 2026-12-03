import type { SeshNotification } from '../../../shared/notifications'
import type { OpenSesh } from '../../../shared/sesh'
import { ask, launch, openEntry, quietly, showSesh } from '../actions'
import { shownOpenSesh, useAppStore, type AppState } from '../store'

/** The sesh the notifications are narrowed to: the shown one while "This sesh only" is on, otherwise none. */
export function notificationsSesh(state: Pick<AppState, 'settings' | 'seshes' | 'shownSeshId'>): OpenSesh | undefined {
  if (!state.settings?.notificationsThisSeshOnly) return undefined
  return shownOpenSesh(state)
}

/** Goes to a notification's sesh as the session list would: shows it when open, opens it again when not. */
export function goToNotification(notification: SeshNotification): void {
  const { seshes, listEntries, closeDialog } = useAppStore.getState()
  quietly('mark the notification read', window.sesh.notifications.markRead(notification.id))
  closeDialog()
  const { seshId } = notification
  if (seshes.some(({ sesh }) => sesh.id === seshId)) {
    showSesh(seshId, { focus: true })
    return
  }
  const entry = listEntries.find((candidate) => candidate.kind === 'sesh' && candidate.seshId === seshId)
  if (entry) void openEntry(entry)
  else void launch(() => window.sesh.seshes.reopen(seshId, false), 'open')
}

export function markNotificationDone(id: string): void {
  void ask(() => window.sesh.notifications.markDone(id))
}

/** Marks every notification done, or only the given sesh's. */
export function markAllNotificationsDone(seshId: string | undefined): void {
  void ask(() => window.sesh.notifications.markAllDone(seshId))
}

/** Removes the done notifications, or only the given sesh's. */
export function clearDoneNotifications(seshId: string | undefined): void {
  void ask(() => window.sesh.notifications.clearDone(seshId))
}

/** Turns a sesh's desktop notifications off or back on. */
export function setSeshMuted(seshId: string, muted: boolean): void {
  void ask(() => window.sesh.seshes.setMuted(seshId, muted))
}

/** Chooses whether the PC stays awake while a sesh works. */
export function setSeshKeepAwake(seshId: string, keepAwake: boolean): void {
  void ask(() => window.sesh.seshes.setKeepAwake(seshId, keepAwake))
}

/** Turns quiet mode on or off, leaving the panel open. */
export function setQuietNotifications(quiet: boolean): void {
  void ask(() => window.sesh.settings.update({ quietNotifications: quiet }))
}

/** Narrows the Notifications panel and its count to the shown sesh, or shows every sesh's again. */
export function setNotificationsThisSeshOnly(on: boolean): void {
  void ask(() => window.sesh.settings.update({ notificationsThisSeshOnly: on }))
}
