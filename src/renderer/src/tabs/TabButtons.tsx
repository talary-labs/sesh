import {
  FileText,
  FolderOpen,
  Globe,
  MessageSquare,
  SquareArrowOutUpRight,
  SquareTerminal,
  X,
  type LucideIcon,
} from 'lucide-react'
import { BROWSERS } from '../../../shared/browsers'
import {
  bringWebWindowForward,
  closeBrowserTab,
  closeMarkdown,
  closeWebWindow,
  requestCloseTerminal,
  showBrowserTab,
  showMarkdownInFolder,
  showTab,
  toggleFloating,
} from '../actions'
import { shortcutKey } from '../shortcuts'
import type { TabItem } from './tab-list'
import { Button } from '../components/Button'
import { fileManagerName } from '../file-manager'

type ClosableTab = Exclude<TabItem, { kind: 'conversation' }>

export const TAB_ICONS: Record<TabItem['kind'], LucideIcon> = {
  conversation: MessageSquare,
  terminal: SquareTerminal,
  markdown: FileText,
  web: Globe,
}

/** The data attributes a tab carries wherever it is listed, so tests and tools find it the same way. */
export function tabData(tab: TabItem): Record<`data-${string}`, string | boolean | number | undefined> {
  return {
    'data-tab-id': tab.id,
    'data-tab-kind': tab.kind,
    'data-web-window-id': tab.kind === 'web' ? tab.window.id : undefined,
    'data-browser': tab.kind === 'web' ? tab.window.browser : undefined,
    'data-browser-tab-id': tab.kind === 'web' ? tab.browserTab?.id : undefined,
    'data-browser-tab-selected': tab.kind === 'web' ? tab.browserTab?.selected : undefined,
  }
}

/** Whether a tab floats in its own window; a web page never does. */
export function isFloating(tab: TabItem, floatingTabIds: readonly string[]): boolean {
  return tab.kind !== 'web' && floatingTabIds.includes(tab.id)
}

/** A tab's own buttons: show a file in its folder, float unless it is a web page, and close unless it is the conversation. */
export function TabActions({
  tab,
  floating,
  noScreen,
  className,
  inMenu = false,
}: SmallButtonProps & { tab: TabItem; floating: boolean; noScreen: boolean }) {
  return (
    <>
      {tab.kind === 'markdown' && <ShowInFolderButton tab={tab} className={className} inMenu={inMenu} />}
      {tab.kind !== 'web' && (
        <FloatButton tab={tab} floating={floating} noScreen={noScreen} className={className} inMenu={inMenu} />
      )}
      {tab.kind !== 'conversation' && <CloseButton tab={tab} className={className} inMenu={inMenu} />}
    </>
  )
}

/** Shows a tab: a web page's browser tab or window comes forward, as it shows outside sesh. */
export function openTab(tab: TabItem): void {
  if (tab.kind !== 'web') void showTab(tab.id)
  else if (tab.browserTab) showBrowserTab(tab.window.id, tab.browserTab.id)
  else bringWebWindowForward(tab.window.id)
}

interface SmallButtonProps {
  className: string | undefined
  /** In a menu's row, where it is a menu item the arrow keys reach instead of Tab. */
  inMenu?: boolean
}

function FloatButton({
  tab,
  floating,
  noScreen,
  className,
  inMenu = false,
}: SmallButtonProps & { tab: TabItem; floating: boolean; noScreen: boolean }) {
  const name = tab.kind === 'conversation' ? 'the conversation' : tab.label
  const keys = `${shortcutKey('float-sesh')} on the shown tab`
  return (
    <Button
      className={className}
      icon={SquareArrowOutUpRight}
      data-float-tab={tab.id}
      {...(inMenu
        ? { role: 'menuitemcheckbox', 'aria-checked': floating, tabIndex: -1 }
        : { 'aria-pressed': floating })}
      tooltip={
        floating
          ? `Dock ${name} back into this window (${keys})`
          : noScreen
            ? 'Nothing runs in this conversation, so there is nothing to float'
            : `Float ${name} in its own window (${keys})`
      }
      disabled={noScreen && !floating}
      onClick={() => toggleFloating(tab.id)}
    />
  )
}

function ShowInFolderButton({
  tab,
  className,
  inMenu = false,
}: SmallButtonProps & { tab: Extract<TabItem, { kind: 'markdown' }> }) {
  return (
    <Button
      className={className}
      {...(inMenu ? { role: 'menuitem', tabIndex: -1 } : {})}
      icon={FolderOpen}
      data-show-in-folder={tab.id}
      tooltip={`Show in ${fileManagerName(window.sesh.platform)}: ${tab.path}`}
      onClick={() => void showMarkdownInFolder(tab.id, tab.label)}
    />
  )
}

function CloseButton({ tab, className, inMenu = false }: SmallButtonProps & { tab: ClosableTab }) {
  const { tooltip, run } = closeAction(tab)
  return (
    <Button
      className={className}
      {...(inMenu ? { role: 'menuitem', tabIndex: -1 } : {})}
      icon={X}
      data-close-tab={tab.id}
      tooltip={tooltip}
      onClick={run}
    />
  )
}

function closeAction(tab: ClosableTab): { tooltip: string; run: () => void } {
  switch (tab.kind) {
    case 'terminal':
      return {
        tooltip: `Close ${tab.label}. Asks first while a command runs in it`,
        run: () => void requestCloseTerminal(tab.id),
      }
    case 'markdown':
      return { tooltip: `Close ${tab.label}. The file stays as it is`, run: () => closeMarkdown(tab.id) }
    case 'web': {
      const browser = BROWSERS[tab.window.browser].name
      const { browserTab } = tab
      return browserTab
        ? {
            tooltip: `Close this ${browser} tab: ${tab.label}. Its window closes with its last tab`,
            run: () => closeBrowserTab(tab.window.id, browserTab.id),
          }
        : {
            tooltip: `Close this page's tab: closes the ${browser} tab showing ${tab.label}, and its window when no other tab is in it`,
            run: () => void closeWebWindow(tab.window.id),
          }
    }
  }
}
