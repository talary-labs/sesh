import type { OpenSesh } from '../../../shared/sesh'
import { CONVERSATION_TAB_LABEL, terminalLabel } from '../../../shared/tabs'
import type { BrowserTab, WebWindow } from '../../../shared/web'

/** One tab of a sesh's tab bar. */
export type TabItem =
  | { kind: 'conversation'; id: string; label: string }
  | { kind: 'terminal'; id: string; label: string; shell: string }
  | { kind: 'markdown'; id: string; label: string; path: string }
  | { kind: 'web'; id: string; label: string; window: WebWindow; browserTab?: BrowserTab }

/** The tab id of a web window: not a tab the main process knows, as the page shows in its own browser window. */
export function webTabId(window: Pick<WebWindow, 'id' | 'seshId'>): string {
  return `${window.seshId}/w${window.id}`
}

/** The tab id of one browser tab of a web window, while sesh's browser extension reports the window's tabs. */
export function browserTabId(window: Pick<WebWindow, 'id' | 'seshId'>, tab: Pick<BrowserTab, 'id'>): string {
  return `${webTabId(window)}/${tab.id}`
}

/** Whether a tab shows inside sesh, so it can be shown, floated and docked; a web page always shows outside. */
export function showsInSesh(tab: TabItem): boolean {
  return tab.kind !== 'web'
}

/**
 * A sesh's tabs as the tab bar shows them: its conversation first, then its terminals, Markdown files and web pages in
 * the order they opened. Tabs that opened at the same moment keep that kind order.
 */
export function seshTabs(open: Pick<OpenSesh, 'sesh' | 'terminals' | 'markdown'>, webWindows: WebWindow[]): TabItem[] {
  const others: { tab: TabItem; openedAt: number }[] = [
    ...open.terminals.map(({ id, shell, openedAt, ...tab }) => ({
      tab: { kind: 'terminal' as const, id, label: terminalLabel(tab), shell },
      openedAt,
    })),
    ...open.markdown.map(({ id, name, path, openedAt }) => ({
      tab: { kind: 'markdown' as const, id, label: name, path },
      openedAt,
    })),
    ...webWindows
      .filter(({ seshId }) => seshId === open.sesh.id)
      .flatMap((window) =>
        // A window the extension reports shows its sesh's group tabs, none once all moved out; any other is one tab.
        window.tabs
          ? window.tabs.map((browserTab) => ({
              tab: {
                kind: 'web' as const,
                id: browserTabId(window, browserTab),
                label: browserTab.title || browserTab.address,
                window,
                browserTab,
              },
              openedAt: window.openedAt,
            }))
          : [
              {
                tab: { kind: 'web' as const, id: webTabId(window), label: window.title ?? window.address, window },
                openedAt: window.openedAt,
              },
            ],
      ),
  ]
  // Array sort is stable, so ties keep the kind order above.
  others.sort((a, b) => a.openedAt - b.openedAt)
  return [{ kind: 'conversation', id: open.sesh.id, label: CONVERSATION_TAB_LABEL }, ...others.map(({ tab }) => tab)]
}
