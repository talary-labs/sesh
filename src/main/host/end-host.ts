export interface HostEnd {
  /** Whether the host runs as an Electron app, with a tray, and not in Node mode. */
  appMode: boolean
  /** Ends the process with no shutdown work at all. */
  terminate: () => void
  /** Electron's own exit. */
  exitApp: () => void
  exit: () => never
}

/**
 * Ends the host's process. As an app it is ended at once: Electron's exit does not end it cleanly after the host ran
 * terminals. On Windows it fails, and Windows keeps the process and its folder for about 5 s to report it; on Linux
 * the process was seen to stay.
 */
export function endHost({ appMode, terminate, exitApp, exit }: HostEnd): never {
  if (appMode) {
    terminate()
    exitApp()
  }
  return exit()
}
