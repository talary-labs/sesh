/** What a paste or a drop puts into a terminal: text pasted as one block, keys typed as they are, or nothing. */
export type TerminalPaste = { kind: 'text'; text: string } | { kind: 'keys'; keys: string } | { kind: 'nothing' }

const ALT_V = '\x1bv'
const CTRL_V = '\x16'

/** Control characters could end a pasted block early or press Enter, so a path holding one is never typed. */
function hasControlCharacter(path: string): boolean {
  return Array.from(path).some((char) => {
    const code = char.charCodeAt(0)
    return code < 0x20 || code === 0x7f
  })
}

/** The keys Claude Code reads as "paste the image on the clipboard": Alt+V on Windows, Ctrl+V elsewhere. */
export function imagePasteKeys(platform: string): string {
  return platform === 'win32' ? ALT_V : CTRL_V
}

/** Characters no common shell (cmd, PowerShell, bash) treats specially within a word. */
const PLAIN = /^[\p{L}\p{N}_\-.:\\/+@~]+$/u
/** What acts inside double quotes: $ and ` (PowerShell, bash), ! (bash), and the quotes PowerShell ends them on. */
const ACTIVE_IN_DOUBLE_QUOTES = /["“”„$`!]/u
/** What acts in cmd, which reads single quotes as plain text, and the quotes PowerShell ends single quotes on. */
const ACTIVE_IN_SINGLE_QUOTES = /['‘’‚‛&|<>^]/u

/**
 * A path as one word that pressing Enter in cmd, PowerShell or bash cannot turn into a command, or null when no
 * quoting is safe in all three. Double quotes leave cmd's %NAME% expanding, which names a variable but runs nothing.
 */
export function quotePath(path: string): string | null {
  if (PLAIN.test(path)) return path
  if (!ACTIVE_IN_DOUBLE_QUOTES.test(path)) return `"${path}"`
  if (!ACTIVE_IN_SINGLE_QUOTES.test(path)) return `'${path}'`
  return null
}

/** Paths separated by spaces, each quoted by quotePath; a path no quoting makes safe is left out. */
export function quotePaths(paths: readonly string[]): string {
  return usablePaths(paths)
    .map(quotePath)
    .filter((path) => path !== null)
    .join(' ')
}

/** What a paste does: text wins over copied files, and copied files over an image, which the agent pastes itself. */
export function clipboardPaste(text: string, paths: readonly string[], platform: string): TerminalPaste {
  if (text !== '') return { kind: 'text', text }
  const quoted = quotePaths(paths)
  if (quoted !== '') return { kind: 'text', text: quoted }
  return { kind: 'keys', keys: imagePasteKeys(platform) }
}

/** What a drop does: dropped files paste their paths, and dropped text pastes as text. */
export function dropPaste(text: string, paths: readonly string[]): TerminalPaste {
  const quoted = quotePaths(paths)
  if (quoted !== '') return { kind: 'text', text: quoted }
  if (text !== '') return { kind: 'text', text }
  return { kind: 'nothing' }
}

/** Files that are not on disk, such as an image copied from a web page, have no path. */
function usablePaths(paths: readonly string[]): string[] {
  return paths.filter((path) => path !== '' && !hasControlCharacter(path))
}
