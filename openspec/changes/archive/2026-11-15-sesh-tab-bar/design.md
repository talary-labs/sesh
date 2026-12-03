## Context

The top of a sesh is drawn by `SeshHeader` (one row for the sesh and the app), `SeshTabs` (a tab row shown only with two
or more tabs) and `WebWindowsPanel` (a right-hand panel per sesh listing its web windows, with an address box and a
hide button whose choice was saved on the sesh record as `webPanelHidden`). `ShellMenu` was the arrow beside "+
Terminal". `BookmarkSearch` was the bookmark search box. Tabs the main process knows are the conversation
(`<seshId>`), terminals (`<seshId>/t<n>`) and Markdown files (`<seshId>/m<n>`); web windows are owned by `WebWindows`
in the main process and reach the renderer as `WebWindow` records over `web:changed`.

The owner approved the redesign and its rule: app-level things top right, sesh-level things on the head bar, tab-level
things on the tabs. They did not review the proposal; the calls below were made while building and are recorded here.

## Goals / Non-Goals

**Goals:** the layout in the proposal; every control with a tooltip naming its shortcut; nothing lost (floating,
restore, agent-opened pages and Markdown, the Active list, notifications); saved files from earlier versions keep
loading.

**Non-Goals:** reordering tabs by drag; web pages inside sesh's window; changes to the main process's tab model.

## Decisions

### The tab list is built in the renderer

`tab-list.ts` builds a sesh's tabs from its `OpenSesh` (conversation, terminals, Markdown) and the sesh's `WebWindow`s,
as a tagged union `TabItem` (`conversation`, `terminal`, `markdown`, `web`). A web tab's id is `<seshId>/w<windowId>`.
That id is renderer-only: the main process never shows, floats or saves a web tab, so it never needs to know it.

Alternative considered: a web tab kind in the main process's tab model (`showTab`, saved `shownTab`). Rejected: a web
page cannot be shown inside sesh, so every main-process path would need a "not this kind" case, and restore already
brings web windows back on its own.

### New tabs go at the end, whatever their kind, also after a restart

The main process keeps terminals and Markdown files in separate lists, so the old row showed terminals, then Markdown.
Every terminal, Markdown tab and web window now carries `openedAt` (milliseconds), set when it opens and saved in the
workspace (`SavedTerminal`, `SavedMarkdown`, `SavedWebWindow`), so a restart, or reconnecting to terminals still
running in the sesh host, brings it back unchanged. `seshTabs` sorts the tabs after the conversation by `openedAt`;
the sort is stable, so ties keep kind order. Files written before have no `openedAt`: restored terminals and Markdown
tabs get the time they come back (so they keep kind order), and old web windows get 0 (so they go first in their saved
order).

Alternative considered first and dropped after review: a per-sesh order kept in renderer memory. It forgot the order on
every restart and every reopen, which broke the spec's "in the order they opened".

### Web tabs

- Clicking a web tab calls `web:bring-forward`, as the panel's row did. It does not change the shown tab, so the
  terminal behind keeps its screen and the tab bar's selection stays truthful.
- No float button at all, rather than a disabled one: the globe and the outside-window mark (a window icon)
  carry the meaning, and the tab's tooltip says the page is in its own browser window, keeps sign-ins and cannot dock.
  A disabled button on every web tab would be clutter that never does anything.
- The close button calls a new `web:close`. `WM_CLOSE` closes the whole browser window, so any tabs the user opened
  in it close too; the button's name and tooltip say "Close the browser window" and that every tab in it closes. `WebWindows.close` takes the window out of its sesh at once, then asks the
  browser window to close through a new `BrowserWindowControl.close`: `WM_CLOSE` posted with `PostMessageW` on Windows,
  the in-memory close in the fake, nothing where other apps' windows cannot be seen (there the tab just goes). Removing
  first means the tab goes at once and the `destroyed` hook finds nothing to remove. If the page stops the close (a
  "leave site?" prompt), the window stays open outside the sesh; that is the owner's choice in the browser.
- `web:forget` and the panel's "forget" are removed. The owner asked for close; a second, subtler action on every tab
  was not worth its space.
- The next and previous tab shortcuts skip web tabs. Including them would make the shortcut throw the keyboard into the
  browser and end the cycle there.
- Inside the tab bar, focus is roving: only the shown tab is in the Tab order, and the arrow keys, Home and End move
  the focus over every tab button, web tabs included, without acting. Enter or Space then acts on the focused tab
  (show it, or bring its browser window forward), as for any button. So keyboard users reach web tabs.

### Per-tab float buttons

Every tab that shows inside sesh gets an icon-only float button, `aria-pressed` while it floats, so it lights up like
the other on/off switches (one icon, the pressed style from the toggle-icons change) and docks when clicked again. The
floating mark stays on the tab label too, as before. The float shortcut still acts on the shown tab. The conversation's
float button is disabled, with a tooltip saying why, when a restored sesh has no screen, as the header's button was.
`toggleFloating(tabId)` already took any tab, so nothing changed in the main process.

### The "+" menu

`AddTabMenu` replaces `ShellMenu`. The shells are read each time it opens, as before. The shell choice is shown inline
as a "New terminal" group (one item per shell, the default one marked "default" with its shortcut) rather than as a
flyout submenu: a flyout needs hover timing and its own keyboard handling, and with four to six shells an inline group
is just as short. Then "Markdown file…", "Web page or bookmark…" and, when there are any, the pinned bookmarks for the
sesh's folder. The menu sits outside the scrolling tab strip so it is never clipped, and opens to the left when the
button is near the window's right edge. Arrow keys move, Escape closes and gives the focus back to "+". The first item takes the focus only when the menu opens, so shells
arriving a moment later never move the focus away from where the user put it.

### One box for addresses and bookmarks

`BookmarkSearch` becomes the "Open a web page or bookmark" dialog. `searchRows` (moved out of the component so it can
be unit tested) puts an "Open <address>" row first whenever `webAddress(query)` accepts the text, the same check the
main process uses for `web:open`, then the bookmark and favourite rows as before. So "notion.so" offers the address and
still lists bookmarks that match; "ticket 4521" has no address row because it has a space. Enter on the address row
calls `web:open`; a problem (browser not found, did not start) shows in the box's status line, as bookmark problems
did. An opening guard ignores a second Enter or click while a page opens, so a double Enter opens one window, as the
old panel's busy state did. A bookmark whose name is exactly the typed text comes before the address row, so a
bookmark named like a host still opens with Enter. Enter with no rows says the text is not a web address, using `notWebAddressMessage`.

With nothing typed, the box also lists "Pages open in this sesh", each with a button to save it as a bookmark. This
keeps "save as bookmark", which lived on the panel's rows, reachable from the place the owner opens pages.

Shortcuts: `open-bookmarks` (Ctrl+Shift+K) and `open-web-page` (Ctrl+Shift+O) are merged into one action with both
keys, so both keep working and open the same box. Ctrl+L was considered and not used: shells and Claude Code use it to
clear the screen, and sesh's shortcuts never take the agent's keys.

### Removing the panel cleanly

`WebWindowsPanel`, `seshes:set-web-panel-hidden`, `SeshManager.setWebPanelHidden`, `focusWebAddress` and
`webAddressId` are deleted, and `webPanelHidden` leaves the `Sesh` type. The sesh store no longer validates the field
and strips it on load (`withoutRetiredFields`), so a file that has it, even with a broken value, loads, and the field is
not written back.

### Head bar

Mute stays as it was (icon only, `aria-pressed`). Close becomes icon-only with the sesh close shortcut in its tooltip.
Float, Dock, "+ Terminal", Markdown, Bookmarks and the pinned buttons leave. The divider before the app buttons stays.

## Risks / Trade-offs

- A web tab whose window was closed outside sesh lingers until the next check (up to two seconds), as the panel's row
  did. Unchanged.
- Closing a web tab now closes the browser window, which the old "forget" never did. The tooltip says so.
- The tab order after a restart is by kind, not the order they were opened before. Acceptable; noted above.
- The e2e harness moved from header buttons and the panel to the tab bar and the "+" menu; the suites that used them
  were updated rather than kept on old selectors.
