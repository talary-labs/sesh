## Context

`SeshGroups` keeps which group key (`<instance>:<group id>`) is which sesh's and saves that with the workspace. A
browser restart gives a new instance and new ids, so the saved keys no longer match anything; only a group named exactly
like one open sesh is taken back by name. `WebWindows.restoreNow` brings back each saved window that is gone by starting
the browser on the window's first address, outside the extension.

## Goals / Non-Goals

**Goals:**

- Keep each owned group's tabs (address, title, order), its browser and its window, with the workspace.
- When a browser run without those groups reports, bring each group of an open sesh back through the extension, in a
  new window, recently closed tabs through the browser's own restore.
- Never double what the browser restored itself.

**Non-Goals:**

- History for tabs the browser no longer lists as recently closed.
- The owner's own groups, and closed seshes' groups.

## Decisions

### What is kept

`SavedGroup` gains `browser`, `windowKey`, `tabs: { address, title }[]` and `seenAt` (when its run last reported it).
`SeshGroups.update` refreshes them from each report for every owned group it sees. Only http and https tabs are kept,
at most 100 (`MAX_KEPT_TABS`, the most the extension takes), and never an address as long as the report's limit, which
may have been cut short: one such tab would otherwise make the extension refuse the whole group. A group not reported
keeps what was saved, so restarting sesh before the browser keeps them, and an open sesh's group with tabs is no longer
forgotten after an hour without reports (the browser may stay closed overnight while sesh runs). The workspace is saved
on changes as before (a tab's new address changes the tab bar, which saves).

### When a group comes back

A saved group is pending when its instance is not reporting, its sesh is open, it has tabs, and every reporting run of
its browser has sent the same report for 3 s (`RESTORE_SETTLE_MS`). Waiting for the reports to settle, rather than a
fixed time after the first one, leaves the browser time to reopen its last session however many windows it has; a
reopened group named after the sesh is then taken by name as today. A sesh that owns any reported group in that
browser has nothing pending there: its pending groups are dropped, as the browser restored them itself.

`WebWindows` checks for pending groups after each report, when the open seshes change (seshes can open after the
browser reported, as sesh starts), and when the reports have settled. Each restore runs in the open queue, so finding
the new native window does not mix with an open. Right before asking, and again once the group is back, it takes any
group named after the sesh that no sesh owns; when the sesh then has another group in that browser, or the sesh closed
meanwhile, it asks the extension to close what it brought back.

### The request

`restore-group` `{ requestId, group: { title, color }, urls, closedAfter }` (http and https only, at most 100) goes to
the newest connection of that browser. `closedAfter` is a minute before the group was last seen. The extension:

1. reads `chrome.sessions.getRecentlyClosed()`: closed tabs, and the tabs of closed windows, closed after
   `closedAfter`, so a tab closed long before on the same address is not used (checked in the sandbox's real Edge:
   restoring one tab of a closed window brings back only that tab, in a new window of its own);
2. for each address, restores the first unused recently closed tab on that address (`chrome.sessions.restore`), else
   makes a new tab on it; when the browser brings back a whole window instead, it takes that window's tab on the address
   and closes the rest of the window;
3. puts the first tab in a new unfocused window (`chrome.windows.create({ tabId, focused: false })` or `{ url }`), moves
   the others there in order, groups them and names the group;
4. answers `restored` `{ requestId, windowId, groupId }`, or `restore-failed`, closing a half-made window.

Any request with an answer that the extension refuses as malformed is answered at once with its failure (`open-failed`,
`group-failed`, `restore-failed`), so sesh never waits for nothing. A restore not answered within 60 s is given up on
with `cancel-open`, which the extension already treats as "close what this request made" (restores are tracked with the
opens); sesh sends the same to close a group it brought back that turned out to be doubled.

sesh then owns the new group in place of the old key, finds the new native window as an open does, and owns it: the
saved window that waited for this group (same sesh and extension window key) takes it, so its tag and stacking come
back; else a new web window is made. When the extension cannot bring the group back, the window opens the old way
instead, on all the group's pages as tabs of one new window (the browser takes several addresses after
`--new-window`).

### Windows opened through the extension

On restore, a saved window with an extension window key that is gone, whose group has kept tabs, waits instead of
opening the old way. After 30 s (`RESTORE_WAIT_MS`) without its group coming back, and with the extension not connected
in that browser, sesh starts the browser (with no page of its own, and only when none of its windows is open), so its
extension can bring the group back. After another 30 s it opens the old way on all the group's pages, and that group is
no longer pending, so it never comes back twice. A saved window with no kept tabs opens the old way at once, as before.

### Permission

The manifest adds `sessions`, so the owner reloads the extension once.

## Risks / Trade-offs

- Two browser profiles: when one profile's extension reports settled before the other's connects, the other profile's
  groups are restored into the first. Both connect when the browser starts, so this is rare.
- Restoring a recently closed tab can select it in the window the browser chooses before it moves to its new window.
- A group restored by the browser and named after two open seshes is not taken (as today), so sesh restores its own copy.
