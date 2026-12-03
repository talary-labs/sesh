import type { SeshApi } from '../../shared/ipc'

declare global {
  interface Window {
    /** The typed bridge to the main process, set up by the preload script. */
    sesh: SeshApi
  }
}
