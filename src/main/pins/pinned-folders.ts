import { EventEmitter } from 'node:events'
import { stat } from 'node:fs/promises'
import { folderKey } from '../../shared/folders'
import type { AddPinResult, ConversationPin, Pin } from '../../shared/pins'
import type { PinStore } from './pin-store'

/** How often pinned folders are checked, so a missing one is marked, and one that is back unmarked, within seconds. */
const CHECK_EVERY_MS = 5_000
/** A folder whose check takes longer than this (a disconnected network drive) is marked missing until it answers. */
const SLOW_AFTER_MS = 10_000

export interface PinnedFoldersOptions {
  store: PinStore
  /** Whether a folder can be found. Must not throw. */
  isFolder?: (folder: string) => Promise<boolean>
  checkEveryMs?: number
  slowAfterMs?: number
}

/**
 * The pinned folders, each marked missing while its folder cannot be found; only the user removes a pin. Folders are
 * checked each on its own, so a drive that hangs delays only its own pins. Emits 'changed' with the pins on any change.
 */
export class PinnedFolders extends EventEmitter<{ changed: [Pin[]] }> {
  private readonly store: PinStore
  private readonly isFolder: (folder: string) => Promise<boolean>
  private readonly checkEveryMs: number
  private readonly slowAfterMs: number
  /** Folder keys of the pins whose folder could not be found. */
  private readonly missing = new Set<string>()
  /** Checks still running, by folder key. */
  private readonly checking = new Map<string, Promise<void>>()
  private timer?: NodeJS.Timeout

  constructor(options: PinnedFoldersOptions) {
    super()
    this.store = options.store
    this.isFolder = options.isFolder ?? isFolder
    this.checkEveryMs = options.checkEveryMs ?? CHECK_EVERY_MS
    this.slowAfterMs = options.slowAfterMs ?? SLOW_AFTER_MS
  }

  /**
   * The pinned folders in the user's order, each with the conversations pinned in it, then the folders that hold only
   * pinned conversations, in the order their first was pinned.
   */
  list(): Pin[] {
    const byFolder = new Map<string, string[]>()
    const conversationFolders: string[] = []
    for (const { conversationId, folder } of this.store.conversations()) {
      const key = folderKey(folder)
      if (!byFolder.has(key)) conversationFolders.push(folder)
      byFolder.set(key, [...(byFolder.get(key) ?? []), conversationId])
    }
    const pin = (folder: string, onlyConversations: boolean): Pin => {
      const conversationIds = byFolder.get(folderKey(folder))
      return {
        folder,
        missing: this.missing.has(folderKey(folder)),
        ...(conversationIds ? { conversationIds } : {}),
        ...(onlyConversations ? { onlyConversations: true as const } : {}),
      }
    }
    const pinnedKeys = new Set(this.store.folders().map(folderKey))
    return [
      ...this.store.folders().map((folder) => pin(folder, false)),
      ...conversationFolders.filter((folder) => !pinnedKeys.has(folderKey(folder))).map((folder) => pin(folder, true)),
    ]
  }

  /** Pins a conversation under its folder, and checks that folder at once. A pinned conversation keeps its one pin. */
  addConversation(conversation: ConversationPin): AddPinResult {
    if (!this.store.addConversation(conversation)) return { outcome: 'already-pinned' }
    this.emitChanged()
    void this.checkOne(conversation.folder)
    return { outcome: 'pinned' }
  }

  /** Removes a conversation's pin. Its folder stays in Pinned only while it or another conversation in it is pinned. */
  removeConversation(conversationId: string): void {
    const folder = this.store.conversations().find((pin) => pin.conversationId === conversationId)?.folder
    if (!this.store.removeConversation(conversationId)) return
    if (folder !== undefined && !this.list().some((pin) => folderKey(pin.folder) === folderKey(folder))) {
      this.missing.delete(folderKey(folder))
    }
    this.emitChanged()
  }

  /** Pins a folder at the end and checks it at once. A folder pinned already keeps its one pin, in its place. */
  add(folder: string): AddPinResult {
    if (!this.store.add(folder)) return { outcome: 'already-pinned' }
    this.emitChanged()
    void this.checkOne(folder)
    return { outcome: 'pinned' }
  }

  /** Removes the pin only. The folder and its seshes stay as they are. */
  remove(folder: string): void {
    if (!this.store.remove(folder)) return
    if (!this.list().some((pin) => folderKey(pin.folder) === folderKey(folder))) this.missing.delete(folderKey(folder))
    this.emitChanged()
  }

  move(folder: string, toIndex: number): void {
    if (this.store.move(folder, toIndex)) this.emitChanged()
  }

  /** Marks a pinned folder missing at once, such as when a sesh could not start in it. The next check may clear it. */
  markMissing(folder: string): void {
    this.setMissing(folderKey(folder), true)
  }

  /** Checks every pin now, then every few seconds until `stop`. */
  start(): void {
    void this.check()
    this.timer ??= setInterval(() => void this.check(), this.checkEveryMs)
  }

  stop(): void {
    clearInterval(this.timer)
    this.timer = undefined
  }

  /** Checks every pinned folder. Resolves once each has answered. */
  async check(): Promise<void> {
    await Promise.all(this.list().map(({ folder }) => this.checkOne(folder)))
  }

  /** Checks one folder, unless its last check is still running. */
  private checkOne(folder: string): Promise<void> {
    const key = folderKey(folder)
    const running = this.checking.get(key)
    if (running) return running
    const slow = setTimeout(() => this.setMissing(key, true), this.slowAfterMs)
    const check = this.isFolder(folder).then((found) => {
      clearTimeout(slow)
      this.checking.delete(key)
      this.setMissing(key, !found)
    })
    this.checking.set(key, check)
    return check
  }

  /** Changes a pin's missing mark, and says so when it changed. A folder no longer pinned is left alone. */
  private setMissing(key: string, missing: boolean): void {
    if (!this.list().some(({ folder }) => folderKey(folder) === key)) return
    if (this.missing.has(key) === missing) return
    if (missing) this.missing.add(key)
    else this.missing.delete(key)
    this.emitChanged()
  }

  private emitChanged(): void {
    this.emit('changed', this.list())
  }
}

async function isFolder(folder: string): Promise<boolean> {
  try {
    return (await stat(folder)).isDirectory()
  } catch {
    return false
  }
}
