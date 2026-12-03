import { isCtrl, type KeyInput } from '../key-input'

/** What a key press means for the clipboard, or null when the terminal should handle it as usual. */
export type ClipboardKeyAction = 'copy' | 'paste' | 'ignore' | null

/**
 * Copy and paste the way Windows users expect: Ctrl+C copies when text is selected and otherwise reaches the agent as
 * an interrupt; Ctrl+V pastes; Ctrl+Shift+C and Ctrl+Shift+V always mean copy and paste.
 */
export function clipboardKeyAction(event: KeyInput, hasSelection: boolean): ClipboardKeyAction {
  if (!isCtrl(event)) return null
  if (isKey(event, 'KeyV', VK_V)) return 'paste'
  if (!isKey(event, 'KeyC', VK_C)) return null
  if (hasSelection) return 'copy'
  return event.shiftKey ? 'ignore' : null
}

const VK_C = 67
const VK_V = 86

/**
 * Keys sent by a tool, such as the Windows clipboard history (Win+V), can come with no code; their virtual key tells,
 * on any keyboard layout.
 */
function isKey(event: KeyInput, code: string, virtualKey: number): boolean {
  return event.code === code || (event.code === '' && event.keyCode === virtualKey)
}
