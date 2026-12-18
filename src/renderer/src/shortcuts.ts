import { isCtrl, type KeyInput } from './key-input'

export type ShortcutAction =
  | 'new-sesh'
  | 'close-sesh'
  | 'next-sesh'
  | 'previous-sesh'
  | 'float-sesh'
  | 'new-terminal'
  | 'new-markdown'
  | 'notifications'
  | 'next-tab'
  | 'previous-tab'
  | 'next-pane'
  | 'previous-pane'
  | 'maximise-pane'
  | 'float-split'
  | 'search-list'
  | 'toggle-list'
  | 'toggle-list-collapsed'
  | 'open-web-page'
  | 'pages'
  | 'zoom-in'
  | 'zoom-out'
  | 'zoom-reset'
  | 'settings'
  | 'help'

interface Shortcut {
  action: ShortcutAction
  /** The keys as shown to the user. The first is the main one. */
  keys: string[]
  description: string
  matches: (event: KeyInput) => boolean
}

const ctrl = (event: KeyInput): boolean => isCtrl(event) && !event.shiftKey
const ctrlShift = (event: KeyInput): boolean => isCtrl(event) && event.shiftKey
const ctrlAlt = (event: KeyInput): boolean => event.ctrlKey && event.altKey && !event.shiftKey && !event.metaKey

/**
 * sesh's own shortcuts. They avoid keys the agent uses in the terminal, such as Ctrl+T, Ctrl+R, Ctrl+O, Ctrl+W and
 * Ctrl+_ (Ctrl+Shift+-), which is why closing and starting seshes need Shift. Letters, digits and punctuation match by
 * key position (`code`), so they work the same on every keyboard layout.
 */
export const SHORTCUTS: Shortcut[] = [
  {
    action: 'new-sesh',
    keys: ['Ctrl+Shift+T'],
    description: 'Start a new sesh in a folder',
    matches: (e) => ctrlShift(e) && e.code === 'KeyT',
  },
  {
    action: 'close-sesh',
    keys: ['Ctrl+Shift+W'],
    description: 'Close the shown sesh',
    matches: (e) => ctrlShift(e) && e.code === 'KeyW',
  },
  {
    action: 'next-sesh',
    keys: ['Ctrl+Tab', 'Ctrl+PageDown'],
    description: 'Show the next sesh in the Active section',
    matches: (e) => (ctrl(e) && e.key === 'Tab') || (ctrl(e) && e.key === 'PageDown'),
  },
  {
    action: 'previous-sesh',
    keys: ['Ctrl+Shift+Tab', 'Ctrl+PageUp'],
    description: 'Show the previous sesh in the Active section',
    matches: (e) => (ctrlShift(e) && e.key === 'Tab') || (ctrl(e) && e.key === 'PageUp'),
  },
  {
    action: 'new-terminal',
    keys: ['Ctrl+Shift+`'],
    description: "Open a new terminal in the shown sesh's folder, as a tab of the sesh",
    matches: (e) => ctrlShift(e) && e.code === 'Backquote',
  },
  {
    action: 'new-markdown',
    keys: ['Ctrl+Shift+M'],
    description: 'Open a Markdown file in the shown sesh, shown formatted as a tab',
    matches: (e) => ctrlShift(e) && e.code === 'KeyM',
  },
  {
    action: 'notifications',
    keys: ['Ctrl+Shift+N'],
    description: 'Show the notifications: when seshes finished, asked or stopped',
    matches: (e) => ctrlShift(e) && e.code === 'KeyN',
  },
  {
    action: 'next-tab',
    keys: ['Ctrl+Alt+PageDown'],
    description: "Show the shown sesh's next tab. Web pages are skipped, as they show in their own window",
    matches: (e) => ctrlAlt(e) && e.key === 'PageDown',
  },
  {
    action: 'previous-tab',
    keys: ['Ctrl+Alt+PageUp'],
    description: "Show the shown sesh's previous tab. Web pages are skipped, as they show in their own window",
    matches: (e) => ctrlAlt(e) && e.key === 'PageUp',
  },
  {
    action: 'next-pane',
    keys: ['Ctrl+Alt+Right'],
    description: 'In a split, give the keyboard to the next pane',
    matches: (e) => ctrlAlt(e) && e.key === 'ArrowRight',
  },
  {
    action: 'previous-pane',
    keys: ['Ctrl+Alt+Left'],
    description: 'In a split, give the keyboard to the previous pane',
    matches: (e) => ctrlAlt(e) && e.key === 'ArrowLeft',
  },
  {
    action: 'maximise-pane',
    keys: ['Ctrl+Alt+Up'],
    description: 'In a split, maximise the pane with the keyboard, or show all panes again',
    matches: (e) => ctrlAlt(e) && e.key === 'ArrowUp',
  },
  {
    action: 'float-split',
    keys: ['Ctrl+Alt+Down'],
    description: 'Float the shown split in a window of its own, or dock it back from that window',
    matches: (e) => ctrlAlt(e) && e.key === 'ArrowDown',
  },
  {
    action: 'float-sesh',
    keys: ['Ctrl+Shift+D'],
    description: 'Float the shown tab in its own window, or dock it back. Web pages always have their own window',
    matches: (e) => ctrlShift(e) && e.code === 'KeyD',
  },
  {
    action: 'search-list',
    keys: ['Ctrl+Shift+F'],
    description: 'Search the whole list, every panel, by title, first message or folder',
    matches: (e) => ctrlShift(e) && e.code === 'KeyF',
  },
  {
    action: 'open-web-page',
    keys: ['Ctrl+Shift+O', 'Ctrl+Shift+K'],
    description:
      'Open a web page or bookmark in the shown sesh: type a web address, or search bookmarks and browser favourites',
    matches: (e) => ctrlShift(e) && (e.code === 'KeyO' || e.code === 'KeyK'),
  },
  {
    action: 'pages',
    keys: ['Ctrl+Shift+P'],
    description: 'Open Bookmarks: your bookmarks, favourites and the pages you visit, by site, with a search',
    matches: (e) => ctrlShift(e) && e.code === 'KeyP',
  },
  {
    action: 'toggle-list',
    keys: ['Ctrl+Shift+B'],
    description: 'Show or hide the pinned folders, the search and the folder groups',
    matches: (e) => ctrlShift(e) && e.code === 'KeyB',
  },
  {
    action: 'toggle-list-collapsed',
    keys: ['Ctrl+Shift+L'],
    description: 'Collapse the whole session list to a strip, or expand it again',
    matches: (e) => ctrlShift(e) && e.code === 'KeyL',
  },
  {
    action: 'zoom-in',
    keys: ['Ctrl+=', 'Ctrl+wheel up'],
    description: 'Make the text bigger',
    // Shift is allowed: on many layouts "+" needs it.
    matches: (e) => isCtrl(e) && (e.code === 'Equal' || e.code === 'NumpadAdd'),
  },
  {
    action: 'zoom-out',
    keys: ['Ctrl+-', 'Ctrl+wheel down'],
    description: 'Make the text smaller',
    // Not with Shift: Ctrl+Shift+- is Ctrl+_, which the agent uses.
    matches: (e) => (ctrl(e) && e.code === 'Minus') || (isCtrl(e) && e.code === 'NumpadSubtract'),
  },
  {
    action: 'zoom-reset',
    keys: ['Ctrl+0'],
    description: 'Reset the text size',
    matches: (e) => isCtrl(e) && (e.code === 'Digit0' || e.code === 'Numpad0'),
  },
  {
    action: 'settings',
    keys: ['Ctrl+,'],
    description: 'Open settings',
    matches: (e) => ctrl(e) && e.code === 'Comma',
  },
  {
    action: 'help',
    keys: ['F1'],
    description: 'Show help and keyboard shortcuts',
    matches: (e) => e.key === 'F1' && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey,
  },
]

export function shortcutFor(event: KeyInput): ShortcutAction | undefined {
  return SHORTCUTS.find((shortcut) => shortcut.matches(event))?.action
}

/** The main key of a shortcut, for tooltips. */
export function shortcutKey(action: ShortcutAction): string {
  return SHORTCUTS.find((shortcut) => shortcut.action === action)?.keys[0] ?? ''
}

/** A key that works in one place, with what it does, for the help dialog. */
export interface KeyHelp {
  keys: string
  description: string
}

/** Keys handled inside a terminal, for the help dialog. */
export const TERMINAL_KEYS: KeyHelp[] = [
  { keys: 'Ctrl+C', description: 'Copy the selected text. With nothing selected, interrupts the agent' },
  {
    keys: 'Ctrl+V',
    description:
      'Paste text, copied files as their paths, or else an image for Claude. Several lines arrive as one pasted block',
  },
  { keys: 'Ctrl+Shift+C / Ctrl+Shift+V', description: 'Copy and paste, as in other terminals' },
  { keys: 'Right-click', description: 'Copy and paste menu' },
  { keys: 'Drop files', description: 'Drag files onto a terminal to paste their paths' },
  { keys: 'Ctrl+click', description: 'Open a web link with the pages of its sesh' },
  { keys: 'Esc, Tab, arrows, Shift+Enter', description: 'Go to the agent, as in any terminal' },
]

/** Keys on a focused pin in the session list, for the help dialog. */
export const PIN_KEYS: KeyHelp[] = [
  { keys: 'Alt+Up', description: 'Move the pin up' },
  { keys: 'Alt+Down', description: 'Move the pin down' },
  { keys: 'Delete', description: 'Unpin the folder. Its seshes stay in the list' },
]

/** Keys on a focused entry or folder in the session list, for the help dialog. */
export const LIST_MENU_KEYS: KeyHelp[] = [
  {
    keys: 'Menu key or Shift+F10',
    description: 'Open the menu to pin, hide, unhide, start a sesh or open the folder. Right-click opens it too',
  },
  { keys: 'Up / Down, Enter', description: 'Pick an item in the menu' },
  { keys: 'Esc', description: 'Close the menu' },
]
