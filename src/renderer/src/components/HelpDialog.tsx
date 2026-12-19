import { CircleHelp, Sparkles, X } from 'lucide-react'
import { fileManagerName } from '../file-manager'
import { LIST_MENU_KEYS, PIN_KEYS, SHORTCUTS, TERMINAL_KEYS, shortcutKey, type KeyHelp } from '../shortcuts'
import { Button } from './Button'
import { Dialog } from './Dialog'
import styles from './HelpDialog.module.css'

function Keys({ keys }: { keys: string[] }) {
  return (
    <>
      {keys.map((key, index) => (
        <span key={key}>
          {index > 0 && ' or '}
          <kbd>{key}</kbd>
        </span>
      ))}
    </>
  )
}

function KeyTable({ keys }: { keys: KeyHelp[] }) {
  return (
    <table className={styles.keys}>
      <tbody>
        {keys.map(({ keys: key, description }) => (
          <tr key={key}>
            <td>
              <kbd>{key}</kbd>
            </td>
            <td>{description}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface HelpDialogProps {
  /** Whether sesh was updated since the user last opened What's new. */
  hasWhatsNew: boolean
  onWhatsNew: () => void
  onClose: () => void
}

/** What a sesh is, and every keyboard shortcut. */
export function HelpDialog({ hasWhatsNew, onWhatsNew, onClose }: HelpDialogProps) {
  return (
    <Dialog
      title="Help and keyboard shortcuts"
      icon={CircleHelp}
      onClose={onClose}
      headerActions={
        <Button
          icon={Sparkles}
          label="What's new"
          className={hasWhatsNew ? styles.hasNew : undefined}
          data-whats-new-button={hasWhatsNew}
          tooltip={`What changed in sesh, release by release, shown in pictures${hasWhatsNew ? '. sesh was updated since you last looked' : ''}`}
          onClick={onWhatsNew}
        />
      }
      actions={<Button icon={X} label="Close" tooltip="Close help (Esc)" autoFocus onClick={onClose} />}
    >
      <p>
        A sesh is one task: a Claude Code conversation running in a folder you choose. Every sesh keeps running while
        you look at another. Closing a sesh ends its conversation but keeps it, so it can be opened again later.
      </p>
      <p>
        The open seshes are in the Active section at the top of the session list, most recent first: the sesh you or its
        agent last wrote in, or last started or reopened, is at the top. The order holds still while the pointer is over
        it. Click one to show it, or use <kbd>{shortcutKey('next-sesh')}</kbd> and{' '}
        <kbd>{shortcutKey('previous-sesh')}</kbd>. A green dot is a running conversation and a square one that has
        ended. The bar along the top names the shown sesh, with switches for Do not disturb, to keep the PC awake while
        it works and to pin its conversation, and a button to close it; New sesh, Do not disturb, Notifications,
        Settings and Help are at its right end. The Notifications panel lists when seshes finished, asked or stopped;
        the filter at its top, This sesh only, narrows the list and the unread count to the shown sesh, and Mark all
        done and Clear done then act on that sesh only.
      </p>
      <p>
        Do not disturb, the moon at the top right, is for a meeting or a shared screen. One click turns it on for all
        seshes for the time you chose last; the arrow beside it chooses 15 minutes up to a day, or until you turn it
        off. While it is on, sesh shows no desktop notifications, brings no window to the front by itself, and opens the
        pages and Markdown files the agent asks for in the background: a browser tab that is not selected, or a
        minimised window. Without sesh&apos;s browser extension a new page can show for a moment before sesh minimises
        it. A page that cannot open in the background waits as a question in its sesh. What you do yourself works as
        always. When it ends, by its timer or by a click, sesh lists what arrived meanwhile. The moon beside a
        sesh&apos;s name does the same for that sesh only.
      </p>
      <p>
        A split shows two to six open seshes together. Drag a sesh from the Active section onto the shown sesh and drop
        it on a marked zone: left, right or bottom. Dropped on a split, it goes before or after the pane you drop it on,
        or across the bottom. Right-click a sesh in Active and choose Show beside the shown sesh for the same without
        dragging. The Columns or Tiled button at the top switches the split between columns side by side and two rows; a
        split too wide for the window shows tiled. Drag the bar between two panes or two rows to resize them, or focus
        it and use the arrow keys; double-click it to make them equal. Drag a pane by its header onto another pane to
        swap them. The pane with the keyboard has its header filled with the sesh&apos;s colour, and the buttons at the
        top act on it: click a pane, or press <kbd>{shortcutKey('next-pane')}</kbd> and{' '}
        <kbd>{shortcutKey('previous-pane')}</kbd>, to move the keyboard. To work in one pane for a while, maximise it
        with the button on its header, a double-click on the header or <kbd>{shortcutKey('maximise-pane')}</kbd>: it
        fills the split, and the others stay in the split, hidden, until you choose Show all or press the key again. In
        Active the seshes of a split are joined by a line: drag a sesh onto them to add it, or out of them to take it
        out, as the button on its pane header does. A split can float in a window of its own, to put on another screen:
        choose Float split at the top, or press <kbd>{shortcutKey('float-split')}</kbd>. Several splits can float at
        once while this window shows another sesh. Everything works there as here, and a sesh dragged from Active can be
        dropped on that window. Dock back, the same key, or closing the window puts the split back here; its seshes keep
        running. Splits, and the places of their windows, come back after a restart.
      </p>
      <p>
        Below the Active section, the folder groups show every closed sesh and every other Claude Code conversation on
        this computer, grouped by the folder it runs in, newest first. A dashed circle is a closed sesh and a terminal
        icon a conversation started outside sesh. Click either to carry on where it left off. Hover over a folder for
        its full path and a button to start a new sesh there. The search box at the top of the list, or{' '}
        <kbd>{shortcutKey('search-list')}</kbd>, narrows every panel, Active, Pinned and Conversations with its Hidden
        part, and each panel's title counts its matches. Hide the pinned folders, the search and the folder groups with
        the button beside Active or <kbd>{shortcutKey('toggle-list')}</kbd>; the Active section stays. To give the sesh
        all the room, collapse the whole list to a strip with the button at the top right of the list or{' '}
        <kbd>{shortcutKey('toggle-list-collapsed')}</kbd>, and expand it again from the strip.
      </p>
      <p>
        A folder icon marks each folder group, and a folder with a branch mark one that is a git worktree. Right-click
        an entry or a folder, or press the menu key or Shift+F10 on it, to hide it, pin it or open its folder. Hidden
        entries and folders move to the Hidden section, whose title always sits at the bottom of Conversations with how
        many are hidden. Click the title to expand or collapse it; expanded, drag the bar above it to share the height
        with the folder groups. Hidden things stay hidden after a restart. The same menu there unhides them. The search
        covers the Hidden section too, and its count shows the hidden matches. A hidden sesh you open shows in the
        Active section while it is open.
      </p>
      <p>
        Active, Pinned and Conversations are panels. Drag the bar between two panels, or focus it and use the up and
        down arrow keys, to share their height. Drag a panel&apos;s title onto another panel to make them tabs, or a tab
        to the top or bottom edge of a panel to stack it there. Drop a title or tab on the left or right half of a tab
        to put it before or after that tab; a line shows where it lands. Right-click a title or tab for the same moves,
        with Move left and Move right for a tab, and Reset panel layout. The arrangement is kept after a restart.
      </p>
      <p>
        Pinned folders sit below the Active section unless you moved them. Each pin lists its folder&apos;s seshes, and
        its New sesh button starts a new one there. Pin a folder with the Pin button in their title bar, or right-click
        a folder in any panel and pick Pin folder. Right-click a sesh or conversation to pin just it, or use the pin
        beside the keep-awake cup in the top bar for the shown sesh. In Pinned, the small pin at the left of each folder
        and row is lit when that folder or conversation is pinned itself, and dim when it shows only because of another
        pin; click it to pin or unpin. The same menus open a folder in {fileManagerName(window.sesh.platform)}. To put
        pinned folders in your order, drag one by its header (a grip shows when you point at it) and drop it where the
        line shows, or use the keys below. A warning sign means the folder cannot be found right now; the pin works
        again once the folder is back.
      </p>
      <p>
        Under the top bar, the tab bar lists everything the sesh has open: the Claude conversation, its terminals, its
        Markdown files and its web pages. Click a tab to show it, or use <kbd>{shortcutKey('previous-tab')}</kbd> and{' '}
        <kbd>{shortcutKey('next-tab')}</kbd>, which skip web pages. The <kbd>+</kbd> at the end of the tab bar opens a
        new tab: a terminal with any shell installed here, a Markdown file, a web page or bookmark, or one of the
        folder&apos;s pinned bookmarks. The cross on a tab closes it; the conversation closes only with its sesh.
      </p>
      <p>
        The tab bar never scrolls. Tabs get narrower as more open. Three or more of one kind fold into a chip with a
        count, such as &quot;Terminals (3)&quot;: the pages of one browser window, the pages of one site, the terminals
        or the Markdown files. Click a chip to list its tabs and show, float or close one; the shown tab sits beside its
        chip. Tabs that still do not fit go into the &quot;more&quot; button at the end, which can find a tab by name.
        The arrow keys reach chips too, and Enter or the down arrow opens one.
      </p>
      <p>
        Any tab but a web page can float in a window of its own, to put it on another screen: use the float button on
        its tab, or <kbd>{shortcutKey('float-sesh')}</kbd> for the shown tab. The float button on the Active entry
        floats the conversation. The tab stays here and brings the window forward. Dock it back with the same button,
        the same keys, or by closing the floating window. The conversation carries on throughout.
      </p>
      <p>
        A sesh can have terminals beside its conversation, to run a build or use git.{' '}
        <kbd>{shortcutKey('new-terminal')}</kbd> opens one in the sesh&apos;s folder with the default shell from
        Settings; the <kbd>+</kbd> menu opens any other shell. Close a terminal with the cross on its tab, or type{' '}
        <kbd>exit</kbd> in it; sesh asks first while a command runs. Closing a sesh closes its terminals, and resuming
        it later brings back the conversation only.
      </p>
      <p>
        A sesh can own web pages. Press <kbd>{shortcutKey('open-web-page')}</kbd>, or choose Web page or bookmark in the{' '}
        <kbd>+</kbd> menu, and type or paste an address: it opens in a new window of your normal browser, with your
        logins, and shows as a tab with a globe. Settings, Browser for web pages, chooses Edge, Chrome, Brave, Vivaldi
        or Opera from those installed. A web page always stays in its own browser window, so it cannot dock: clicking
        its tab brings that window forward, and the cross on its tab closes the page's browser tab, and its window when
        no other tab is in it. If sesh cannot tell which browser tab is the page, it leaves the window open and says so.
        Each such window carries a small tag in its sesh&apos;s colour. Switching to a sesh brings its web windows
        forward where you left them, and minimises the other seshes&apos; web windows; Settings can turn that off.
        Browser windows sesh did not open are never touched.
      </p>
      <p>
        The agent opens pages in its own sesh too: it runs <kbd>sesh-open</kbd> with the address, and tools it runs that
        open the browser the standard way open their pages in the sesh as well. You can run <kbd>sesh-open</kbd> in a
        sesh&apos;s terminals yourself. Settings, Pages the agent opens, chooses whether they open by themselves, ask
        you first, or open outside sesh. With <kbd>sesh-open --browser chrome</kbd> and an address, the agent opens one
        page in another installed browser.
      </p>
      <p>
        With sesh&apos;s browser extension for Edge, Chrome and Chromium, on Windows and Linux, each sesh keeps its
        pages in a browser tab group named after it, in its colour, and its tab bar lists exactly the tabs in its
        groups. Drag a tab into a sesh&apos;s group to add it to that sesh, or out to take it away, or right-click a web
        page in the browser and choose Move to sesh. Showing a sesh collapses the other seshes&apos; groups and opens
        its own; groups you made yourself stay as they are. When the browser restarts, sesh brings each open sesh&apos;s
        groups back in a window of their own, every tab on the page it was on; a tab the browser still lists as recently
        closed keeps its history. If the browser reopened them itself, sesh takes those instead. Clicking a tab selects
        it in the browser, and its cross closes exactly that tab. The extension sends sesh each tab&apos;s address and
        title, never what a page contains. Settings, Browser extension, says how to load it and whether it is connected.
        Without it, each web window shows as one tab, as above.
      </p>
      <p>
        When you say &quot;this ticket&quot; or &quot;this page&quot;, the agent can run <kbd>sesh-page</kbd> to learn
        which page you are looking at in its sesh: sesh tells it the page&apos;s title and address, and the agent reads
        the page itself with the Claude browser extension. Settings, Tell the agent which page you are looking at,
        chooses whether sesh tells it always, asks you first, or never.
      </p>
      <p>
        A sesh can show Markdown files, such as a plan or notes, formatted as tabs. Markdown file in the <kbd>+</kbd>{' '}
        menu, or <kbd>{shortcutKey('new-markdown')}</kbd>, picks a file, starting in the sesh&apos;s folder. The tab
        updates by itself when the file changes, can float like a terminal, and comes back after a restart. Web links in
        it open as the sesh&apos;s web windows; nothing in the file can run, and it shows pictures only from its own
        folder or the sesh&apos;s folder. The agent opens Markdown files the same way as pages, with{' '}
        <kbd>sesh-open plan.md</kbd>; Settings, Markdown files the agent opens, chooses what happens.
      </p>
      <p>
        Bookmarks in the top bar, <kbd>{shortcutKey('pages')}</kbd>, lists every page you use, by site: your bookmarks,
        your browser&apos;s favourites and the pages you visit often there, the most used site first. Type to search
        them all by name and address. A pin keeps a site or a page at the top, and a visited page can be saved as a
        bookmark from its row. A page opens in the shown sesh, or in your browser when no sesh is shown. The history is
        read on this computer only and never changed; Settings turns it off, and the agent sees it only when you allow
        it there.
      </p>
      <p>
        Bookmarks open pages you use often in the shown sesh by name. The same box that takes a web address,{' '}
        <kbd>{shortcutKey('open-web-page')}</kbd>, searches them and your browser&apos;s favourites when you type words.
        With nothing typed it also lists the pages open in the sesh, each with a button to save it as a bookmark. A
        smart address has blanks, such as <kbd>{'{ticket}'}</kbd>, or <kbd>{'{org=my-org}'}</kbd> with a default: typing{' '}
        <kbd>ticket 4521</kbd> fills the blank of Deskly ticket, and sesh asks for any blank still empty. A bookmark can
        belong to folders, and then shows only in seshes there; a folder can also carry its own read-only bookmarks in{' '}
        <kbd>.sesh/bookmarks.json</kbd>. Pinned bookmarks are listed in the <kbd>+</kbd> menu of the tab bar. The agent
        can list and open your bookmarks with <kbd>sesh-open --bookmark</kbd>, under Pages the agent opens, but never
        change them. Addresses that carry a password or token are never saved.
      </p>
      <p>
        Seshes can keep running when sesh is closed. Closing sesh while seshes run asks whether to keep them running or
        stop them; Settings, When sesh closes with seshes running, remembers the answer. While seshes run, the sesh icon
        by the clock lists them with what each agent does and the memory it uses, and opens or stops them; a dot on it
        means a sesh asks something or finished a turn you have not seen. Notifications still come while sesh is closed,
        and wait in the Notifications panel. A sesh&apos;s memory is also in its row&apos;s tooltip, and shows in orange
        above 2 GB.
      </p>

      <h3 className={styles.section}>sesh</h3>
      <table className={styles.keys}>
        <tbody>
          {SHORTCUTS.map((shortcut) => (
            <tr key={shortcut.action}>
              <td>
                <Keys keys={shortcut.keys} />
              </td>
              <td>{shortcut.description}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3 className={styles.section}>In the terminal</h3>
      <KeyTable keys={TERMINAL_KEYS} />

      <h3 className={styles.section}>On a focused pin</h3>
      <KeyTable keys={PIN_KEYS} />

      <h3 className={styles.section}>On an entry or folder in the list</h3>
      <KeyTable keys={LIST_MENU_KEYS} />
    </Dialog>
  )
}
