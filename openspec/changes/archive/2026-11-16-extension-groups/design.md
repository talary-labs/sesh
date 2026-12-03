## Context

`browser-extension` gave each sesh its own tab groups: `SeshGroups` keeps which group key (`<instance>:<group id>`)
is which sesh's, `TabsServer` speaks the native messaging protocol with each browser profile's extension through the
`sesh-tabs-host.exe` relay, and the extension (`resources/browser-extension`) reports full snapshots and does what sesh
asks. Showing a sesh goes through `SeshWindows.bringForward`, which calls `WebWindows.switchTo`. This change adds two
requests from sesh (collapse a group, put a tab in a group), one request from the extension (move a tab to a sesh), and
the open seshes' list sent to the extension for its right-click menu.

## Goals / Non-Goals

**Goals:**

- Showing a sesh collapses the other open seshes' groups and expands its own, without moving focus.
- Move to sesh on the page's right-click menu puts the tab in the chosen sesh's group in the tab's window.

**Non-Goals:**

- A tab strip menu item: `chrome.contextMenus` has no tab strip context in Chrome or Edge.
- A setting to turn collapsing off.
- Exact restore (item 26).

## Decisions

### Protocol additions, version unchanged

Every addition is a new message type. An extension or sesh from the previous change ignores message types it does not
know, so `TABS_PROTOCOL_VERSION` stays 1 and either side can be newer.

From sesh:

- `seshes`: `{ seshes: [{ id, name, color }] }`, the open seshes in sesh's list order, with their group colour. Sent to
  a connection when it says hello, and to every connection when the list, a name or a colour changes.
- `collapse-group`: `{ groupId, collapsed }`.
- `group-tab`: `{ requestId, tabId, groupId }` puts the tab in an existing group; `{ requestId, tabId, group: look }`
  makes a new group in the tab's window and names it.

From the extension:

- `move-tab`: `{ tabId, seshId }`, sent when the owner picks a sesh in the menu.
- `grouped`: `{ requestId, groupId }`, the answer to `group-tab`; a failed `group-tab` sends `group-failed`.

The snapshot's groups gain `collapsed` (missing counts as false), so sesh sends only the changes it needs and the tests
can read the state.

### Collapsing on switch

`WebWindows.switchTo` calls `SeshGroups.show(seshId)` when the sesh shown for groups changes, before the window-control
check, so it works also where sesh cannot move browser windows. Showing the same sesh again (focusing its floating
window, clicking it again) does nothing, so a group the owner opened by hand stays open until they switch sesh.

`show` first expands the shown sesh's collapsed groups, then collapses the expanded groups of every other open sesh. In
that order, a window whose selected tab is in a collapsing group has an open tab for the browser to select. Groups no
sesh owns, and groups of closed seshes, are not touched. A window where every tab would end up in a collapsed group is
left as it is: Chrome opens a stray New Tab of its own rather than show none. When no report has come yet (sesh
starting, or the extension connecting later), this waits for the first report. The extension calls `chrome.tabGroups.update(id, { collapsed })`,
which neither focuses a window nor raises it; when the browser refuses, the error is swallowed and the next snapshot
shows the group as it is.

### Move to sesh

The extension keeps one `chrome.contextMenus` parent item, "Move to sesh", with one child per sesh, on the `page`
context with `documentUrlPatterns` `http://*/*` and `https://*/*`. It rebuilds the menu (`removeAll`, then create) on
each `seshes` message and removes it when the connection to sesh closes, so the menu shows only while sesh is reached and
has open seshes. Menus cannot show colours, so each child is the sesh's name only (the owner chose this over coloured
emoji); when two open seshes share a name, each shows its folder's name in brackets. Child ids are `sesh:<id>`.

When naming a new group fails after it was made, the extension takes the tab back out of it, so no unnamed group is
left. On a click, the extension sends `move-tab` with the clicked tab's id. `TabsServer` checks the tab is in that connection's
latest snapshot with an http or https address, and emits `move` with the tab's window key; `WebWindows` checks the sesh
is open. Then `SeshGroups.groupIn(seshId, windowKey)` finds the sesh's group in that window: if there is one, sesh sends
`group-tab` with it; else `group-tab` with the sesh's look, and owns the group the answer names. Only a group sesh asked
for, by a request id it made, is ever owned, and pending requests time out after 15 s. The tab then shows in the sesh's
tab bar through the existing snapshot path: a window sesh opened shows it among its tabs, any other window as
`<seshId>@<window key>`.

Alternatives:

- The extension making the group itself and sesh taking it by name: two seshes of the same name, or a group of the owner's
  named like a sesh, would go to the wrong sesh.
- A menu on the toolbar icon: needs an `action`, and a click there is less discoverable than the page menu.

### Fake extension and tests

The fake extension in the end-to-end tests records `collapsed` per group and handles `collapse-group` and `group-tab`; a
test request makes it send `move-tab`. Unit tests cover the protocol parsing, `TabsServer` (move validation, group-tab
answers and time-out), `SeshGroups.show` and `groupIn`, and the extension's `requestOf` and menu building.

## Risks / Trade-offs

- The extension learns the open seshes' names. It is sesh's own extension; a program of the same user on the pipe
  could read them, as it could read the workspace file.
- Checked in the sandbox's real Edge (2026-11-16): collapsing works also on the group holding the selected tab (the tab
  stays selected) and on a window's only group; grouping a tab into a new or existing group of its window and the page
  menu work as planned. Chrome may select another tab when it collapses the selected tab's group.
- Move to sesh is on the page's menu, not the tab strip's: browsers give extensions no tab strip menu.
