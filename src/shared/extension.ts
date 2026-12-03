import type { BrowserId } from './browsers'

/** What Settings says about sesh's browser extension. */
export interface ExtensionStatus {
  /** The browsers the extension is connected in now. */
  connected: BrowserId[]
  /** The extension's folder, to load unpacked. */
  folder: string
  /** Why the extension cannot reach sesh on this computer, when it cannot. */
  problem?: string
}
