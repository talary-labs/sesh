export interface HostEnd {
  /** Whether the host runs as an Electron app, with a tray, and not in Node mode. */
  appMode: boolean
  platform: NodeJS.Platform
  /** Ends the process with no shutdown work at all. */
  terminate: () => void
  /** Electron's own exit. */
  exitApp: () => void
  exit: () => never
}

/**
 * Ends the host's process. As an app on Windows it is ended at once: Electron's exit fails there while a terminal the
 * host ran is still open, and Windows then keeps the process, and its folder, for about 5 s to report the failure.
 */
export function endHost({ appMode, platform, terminate, exitApp, exit }: HostEnd): never {
  if (appMode && platform === 'win32') terminate()
  if (appMode) exitApp()
  return exit()
}
