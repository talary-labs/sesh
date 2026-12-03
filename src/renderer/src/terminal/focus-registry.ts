/** How to give each tab shown in this window the keyboard, by tab id. */
const tabs = new Map<string, () => void>()

/** Registers a tab shown in this window, a terminal or a Markdown file. Returns how to remove it again. */
export function registerTabFocus(tabId: string, focus: () => void): () => void {
  tabs.set(tabId, focus)
  return () => {
    if (tabs.get(tabId) === focus) tabs.delete(tabId)
  }
}

/** Gives the tab the keyboard, if this window shows it. */
export function focusTab(tabId: string): void {
  tabs.get(tabId)?.()
}
