import { Notification, app, nativeImage, shell } from 'electron'
import path from 'node:path'
import { samePath } from '../../shared/folders'
import type { ShownToast } from '../../shared/ipc'
import type { Toast, Toaster } from './notifier'

/**
 * sesh's application identity on Windows. Toasts show under it, and only when a Start menu shortcut to sesh carries
 * the same id.
 */
export const APP_USER_MODEL_ID = 'sesh.app'

/** The most notifications kept for their click, which can come from the Action Center long after they closed. */
const MOST_KEPT = 50

/** Desktop notifications through the system's notification centre. */
export class ElectronToasts implements Toaster {
  /** Notifications that may still be clicked; without a reference their click handler can be collected away. */
  private readonly shown = new Set<Notification>()

  constructor(private readonly iconFile: string) {}

  show(toast: Toast, onClick: () => void): void {
    if (!Notification.isSupported()) return
    const notification = new Notification({
      title: toast.title,
      body: toast.body,
      icon: nativeImage.createFromPath(this.iconFile),
    })
    const forget = (): void => {
      this.shown.delete(notification)
    }
    notification.on('click', () => {
      forget()
      onClick()
    })
    notification.on('failed', (_event, error) => {
      forget()
      console.warn('A desktop notification could not be shown:', error)
    })
    this.shown.add(notification)
    if (this.shown.size > MOST_KEPT) this.shown.delete(this.shown.values().next().value as Notification)
    notification.show()
  }
}

/** Toasts kept in memory instead of shown, for the end-to-end tests (`SESH_FAKE_NOTIFICATIONS=1`). */
export class FakeToasts implements Toaster {
  private readonly toasts: { toast: Toast; onClick: () => void }[] = []

  show(toast: Toast, onClick: () => void): void {
    this.toasts.push({ toast: { ...toast }, onClick })
  }

  list(): ShownToast[] {
    return this.toasts.map(({ toast }, index) => ({ ...toast, index }))
  }

  /** The user clicks the toast at `index`. Returns false when there is none. */
  click(index: number): boolean {
    const toast = this.toasts[index]
    toast?.onClick()
    return toast !== undefined
  }
}

/**
 * Gives the owner's Start menu shortcut to sesh the id toasts need, when it starts this Electron and lacks the id.
 * Windows reads it when the shortcut starts sesh. Touches no other shortcut and creates none.
 */
export function ensureShortcutAppId(): void {
  const shortcut = path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'sesh.lnk')
  try {
    const link = shell.readShortcutLink(shortcut)
    if (!samePath(link.target, process.execPath) || link.appUserModelId === APP_USER_MODEL_ID) return
    if (!shell.writeShortcutLink(shortcut, 'update', { ...link, appUserModelId: APP_USER_MODEL_ID })) {
      console.warn(`The shortcut ${shortcut} could not be given sesh's application id.`)
    }
  } catch {
    // No such shortcut: toasts may not show until the owner makes one (see docs/handoff-windows.md).
  }
}
