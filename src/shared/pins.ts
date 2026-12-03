/** A folder in Pinned: one the user pinned, to start seshes in with one click, or one holding a pinned conversation. */
export interface Pin {
  /** The folder as the user picked it. Compared with others by `folderKey`. */
  folder: string
  /** The folder could not be found at the last check: deleted, moved, or on a drive that is not connected. */
  missing: boolean
  /** The conversations pinned in this folder, by conversation id; missing when none is. */
  conversationIds?: string[]
  /** Set when only conversations of the folder are pinned, not the folder itself, so Pinned shows only those. */
  onlyConversations?: true
}

/** A conversation the user pinned, kept under its folder in Pinned. */
export interface ConversationPin {
  conversationId: string
  /** The folder the conversation belongs to, which Pinned shows it under. */
  folder: string
}

/** What came of pinning a folder. A folder already pinned keeps its one pin, in its place. */
export type AddPinResult = { outcome: 'pinned' } | { outcome: 'already-pinned' }
