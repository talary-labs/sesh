import { Menu, Tray, nativeImage, type MenuItemConstructorOptions, type NativeImage } from 'electron'
import type { TrayEntry, TrayLook } from './tray-model'
import { withDot, type TrayChoice, type TrayView } from './tray-view'

const ICON_SIZE = 16

/** The tray icon by the clock and its menu. */
export class ElectronTray implements TrayView {
  private tray?: Tray
  private readonly icon: NativeImage
  private readonly dotIcon: NativeImage
  private menuOpen = false
  /** A look to show once the open menu closes. */
  private waiting?: TrayLook

  /** `onClick` runs on a click on the icon itself, where the system tells it apart from opening the menu. */
  constructor(
    iconFile: string,
    private readonly onChoice: TrayChoice,
    private readonly onClick: () => void,
  ) {
    this.icon = nativeImage.createFromPath(iconFile).resize({ width: ICON_SIZE, height: ICON_SIZE })
    const size = this.icon.getSize()
    this.dotIcon = this.icon.isEmpty()
      ? this.icon
      : nativeImage.createFromBitmap(withDot(this.icon.toBitmap(), size.width, size.height), size)
  }

  show(look: TrayLook): void {
    if (!this.tray) {
      this.tray = new Tray(this.icon)
      this.tray.on('click', () => this.onClick())
    }
    this.tray.setImage(look.dot ? this.dotIcon : this.icon)
    this.tray.setToolTip(look.tooltip)
    // A menu replaced while open closes on some desktops, so a new one waits until the open one closes.
    if (this.menuOpen) {
      this.waiting = look
      return
    }
    const menu = Menu.buildFromTemplate(this.template(look.entries))
    menu.on('menu-will-show', () => (this.menuOpen = true))
    menu.on('menu-will-close', () => {
      this.menuOpen = false
      const waiting = this.waiting
      this.waiting = undefined
      if (waiting) this.show(waiting)
    })
    this.tray.setContextMenu(menu)
  }

  hide(): void {
    this.tray?.destroy()
    this.tray = undefined
  }

  private template(entries: TrayEntry[]): MenuItemConstructorOptions[] {
    return entries.map((entry): MenuItemConstructorOptions => {
      switch (entry.kind) {
        case 'header':
          return { label: entry.label, enabled: false }
        case 'separator':
          return { type: 'separator' }
        case 'item':
          return { label: entry.label, click: () => this.onChoice(entry.item, entry.seshId) }
        case 'submenu':
          return { label: entry.label, submenu: this.template(entry.entries) }
      }
    })
  }
}
