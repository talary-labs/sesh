import type { Sesh } from './sesh'
import { seshLabel } from './sesh-names'

/**
 * A tab of a sesh is its conversation, one of its terminals or one of its Markdown files. A tab id is the sesh id for
 * the conversation, `<seshId>/t<number>` for a terminal and `<seshId>/m<number>` for a Markdown file, so a sesh id
 * also names its conversation's tab.
 */

/** One of a sesh's terminals. */
export interface TerminalTab {
  id: string
  /** Counts up from 1 within the sesh while it is open; never reused. */
  number: number
  /** The name of the shell it runs, such as "Git Bash". */
  shell: string
  /** When it opened, in milliseconds since 1970; kept across restarts, so the tab bar keeps its order. */
  openedAt: number
}

/** One of a sesh's Markdown files, shown formatted. */
export interface MarkdownTab {
  id: string
  /** Counts up from 1 within the sesh while it is open; never reused. */
  number: number
  /** The file's full path. */
  path: string
  /** The file's name, such as "plan.md". */
  name: string
  /** When it opened, in milliseconds since 1970; kept across restarts, so the tab bar keeps its order. */
  openedAt: number
}

/** A tab other than the conversation, with the name it shows. */
export interface NamedTab {
  id: string
  label: string
}

/** The name of the conversation's tab. */
export const CONVERSATION_TAB_LABEL = 'Claude'

export function terminalTabId(seshId: string, number: number): string {
  return `${seshId}/t${number}`
}

/** The number of one of the sesh's terminal tabs, from its id; undefined for any other tab. */
export function terminalNumberOf(seshId: string, tabId: string): number | undefined {
  const match = /^(.+)\/t(\d+)$/.exec(tabId)
  return match?.[1] === seshId ? Number(match[2]) : undefined
}

export function markdownTabId(seshId: string, number: number): string {
  return `${seshId}/m${number}`
}

/** The sesh a tab belongs to. */
export function seshIdOfTab(tabId: string): string {
  return tabId.split('/')[0] ?? tabId
}

export function isConversationTab(tabId: string): boolean {
  return !tabId.includes('/')
}

export function isMarkdownTab(tabId: string): boolean {
  return /\/m\d+$/.test(tabId)
}

export function terminalLabel(tab: Pick<TerminalTab, 'number'>): string {
  return `Terminal ${tab.number}`
}

/** A sesh's tabs besides its conversation, with their labels: its terminals, then its Markdown files. */
export function namedTabs(open: { terminals: TerminalTab[]; markdown: MarkdownTab[] }): NamedTab[] {
  return [
    ...open.terminals.map((tab) => ({ id: tab.id, label: terminalLabel(tab) })),
    ...open.markdown.map((tab) => ({ id: tab.id, label: tab.name })),
  ]
}

/** A tab's window title: the sesh's label for the conversation, "<tab label> · <sesh label>" for another tab. */
export function tabWindowTitle(sesh: Pick<Sesh, 'title' | 'folder'>, tab?: Pick<NamedTab, 'label'>): string {
  return tab ? `${tab.label} · ${seshLabel(sesh)}` : seshLabel(sesh)
}
