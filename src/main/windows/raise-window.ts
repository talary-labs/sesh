/** The part of a window needed to bring it forward. */
export interface RaisableWindow {
  isMinimized(): boolean
  restore(): void
  focus(): void
  showInactive(): void
  moveTop(): void
}

/** A window whose system handle can be read. */
export interface NativeWindow {
  getNativeWindowHandle(): Buffer
}

/**
 * Brings a window in front of other windows, restoring it if minimised. With `takeKeyboard` it also becomes the
 * active window; without, the window the user is typing in keeps the keyboard where the system allows it.
 */
export function raiseWindow(window: RaisableWindow, takeKeyboard: boolean): void {
  if (takeKeyboard) {
    if (window.isMinimized()) window.restore()
    window.focus()
  } else {
    if (window.isMinimized()) window.showInactive()
    // Showing without activating restores a minimised window on Windows but not on Linux, where it has to be restored
    // the usual way, which may make it active.
    if (window.isMinimized()) window.restore()
    window.moveTop()
  }
}

/** The window's handle as the system knows it, where it fits in 64 bits (Windows); undefined elsewhere. */
export function nativeHandle(window: NativeWindow): bigint | undefined {
  const handle = window.getNativeWindowHandle()
  return handle.length >= 8 ? handle.readBigUInt64LE(0) : undefined
}
