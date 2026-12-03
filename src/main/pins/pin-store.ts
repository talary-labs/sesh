import { join } from 'node:path'
import { folderKey } from '../../shared/folders'
import type { ConversationPin } from '../../shared/pins'
import { isRecord } from '../persistence/json-file'
import type { ReportProblem } from '../app/notices'
import { VersionedStore } from '../persistence/versioned-store'
import { addPin, movePin, removePin } from './pin-list'

/**
 * The pinned folders in the user's order, and the pinned conversations in the order they were pinned, persisted as JSON
 * in the app's user data folder (so they belong to this machine). Kept apart from the settings, so the settings dialog
 * never overwrites a pin made while it was open. Each change returns whether anything changed.
 */
export class PinStore {
  private readonly store: VersionedStore<string[]>
  private readonly conversationStore: VersionedStore<ConversationPin[]>

  constructor(userDataDir: string, report: ReportProblem) {
    this.store = new VersionedStore(
      {
        path: join(userDataDir, 'pinned-folders.json'),
        what: 'Your pinned folders',
        version: 1,
        field: 'folders',
        parse: parseFolders,
        initial: () => [],
      },
      report,
    )
    this.conversationStore = new VersionedStore(
      {
        path: join(userDataDir, 'pinned-conversations.json'),
        what: 'Your pinned conversations',
        version: 1,
        field: 'conversations',
        parse: parseConversations,
        initial: () => [],
      },
      report,
    )
  }

  folders(): string[] {
    return [...this.store.value]
  }

  /** Pins a folder at the end. Changes nothing when it is pinned already. */
  add(folder: string): boolean {
    return this.store.set(addPin(this.store.value, folder))
  }

  remove(folder: string): boolean {
    return this.store.set(removePin(this.store.value, folder))
  }

  move(folder: string, toIndex: number): boolean {
    return this.store.set(movePin(this.store.value, folder, toIndex))
  }

  conversations(): ConversationPin[] {
    return this.conversationStore.value.map((pin) => ({ ...pin }))
  }

  /** Pins a conversation under its folder. Changes nothing when it is pinned already. */
  addConversation(pin: ConversationPin): boolean {
    const pins = this.conversationStore.value
    if (pins.some(({ conversationId }) => conversationId === pin.conversationId)) return false
    return this.conversationStore.set([...pins, { ...pin }])
  }

  removeConversation(conversationId: string): boolean {
    const pins = this.conversationStore.value
    const kept = pins.filter((pin) => pin.conversationId !== conversationId)
    return kept.length !== pins.length && this.conversationStore.set(kept)
  }
}

/** Entries that are not pins of a conversation, or repeat a conversation already read, are left out. */
function parseConversations(saved: unknown): ConversationPin[] | undefined {
  if (!Array.isArray(saved)) return undefined
  const seen = new Set<string>()
  return saved.flatMap((pin): ConversationPin[] => {
    if (!isRecord(pin)) return []
    const { conversationId, folder } = pin
    if (typeof conversationId !== 'string' || conversationId === '' || seen.has(conversationId)) return []
    if (typeof folder !== 'string' || folder.trim() === '') return []
    seen.add(conversationId)
    return [{ conversationId, folder }]
  })
}

/** Entries that are not folders, or repeat a folder already read, are left out. */
function parseFolders(saved: unknown): string[] | undefined {
  if (!Array.isArray(saved)) return undefined
  const seen = new Set<string>()
  return saved.filter((folder): folder is string => {
    if (typeof folder !== 'string' || folder.trim() === '' || seen.has(folderKey(folder))) return false
    seen.add(folderKey(folder))
    return true
  })
}
