import { folderKey, folderName } from '../../../shared/folders'
import { ask, launch, newSeshIn, pickFolderOnce } from '../actions'
import type { ConversationPin } from './list-view'
import { useAppStore } from '../store'

/**
 * User actions on pinned folders and conversations. They read and change the app store directly, like those in
 * `actions.ts`.
 */

/**
 * Starts a new sesh in a pinned folder, even when one is open there already. When the folder cannot be found, offers to
 * unpin it instead of the general problem.
 */
export async function startFromPin(folder: string): Promise<void> {
  useAppStore.getState().closeDialog()
  await launch(
    () => window.sesh.seshes.start(folder),
    'start',
    (problem) => (problem.kind === 'folder-unavailable' ? { kind: 'missing-pin', folder } : undefined),
  )
}

/** Pins a folder at the end of the list. A folder pinned already is pointed out instead. */
export async function pinFolder(folder: string): Promise<void> {
  const result = await ask(() => window.sesh.pins.add(folder))
  if (result?.outcome === 'already-pinned') {
    useAppStore
      .getState()
      .highlightInList({ key: folderKey(folder), message: `${folderName(folder)} is already pinned` })
  }
}

/** Pins a conversation under its folder. */
function pinConversation(conversationId: string, folder: string): void {
  void ask(() => window.sesh.pins.addConversation(conversationId, folder))
}

/** Removes a conversation's pin. */
export function unpinConversation(conversationId: string): void {
  void ask(() => window.sesh.pins.removeConversation(conversationId))
}

/** The tooltip of a pin control while there is nothing to pin. */
export const NOTHING_TO_PIN_TEXT = 'Nothing to pin yet: this sesh has no conversation'

/** Pins the conversation of a sesh or conversation that is not pinned, under `folder`, and unpins one that is. */
export function toggleConversationPin(pin: ConversationPin, folder: string): void {
  if (pin.pinned) unpinConversation(pin.id)
  else if (pin.id !== undefined) pinConversation(pin.id, folder)
}

/** Opens a folder in the file manager, and says so when it cannot. */
export async function openFolder(folder: string): Promise<void> {
  const problem = await ask(() => window.sesh.openFolder(folder))
  if (problem) useAppStore.getState().addNotices([`sesh could not open ${folder}: ${problem}`])
}

/** Lets the user pick a folder and pins it, without starting a sesh. */
export async function pickAndPin(): Promise<void> {
  const folder = await pickFolderOnce(() => window.sesh.pins.pickFolder())
  if (folder !== null) await pinFolder(folder)
}

/** Lets the user pick a folder, pins it and starts a sesh there. */
export async function pickPinAndStart(): Promise<void> {
  const folder = await pickFolderOnce(() => window.sesh.seshes.pickFolder())
  if (folder === null) return
  await pinFolder(folder)
  await newSeshIn(folder)
}

/** The name button of the pin whose folder has `key` (see `folderKey`), once drawn. */
export function pinButton(key: string): HTMLElement | undefined {
  const buttons = document.querySelectorAll<HTMLElement>('button[data-pin]')
  return [...buttons].find((button) => folderKey(button.dataset.pin ?? '') === key)
}

/** Removes the pin only. The folder and its seshes stay as they are. */
export async function unpinFolder(folder: string): Promise<void> {
  useAppStore.getState().closeDialog()
  await ask(() => window.sesh.pins.remove(folder))
}

export async function movePin(folder: string, toIndex: number): Promise<void> {
  await ask(() => window.sesh.pins.move(folder, toIndex))
}
