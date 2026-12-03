# Design

## Context

See proposal.md for why. What the change works with, all in the renderer:

- `App.tsx` lays the window out as `Sidebar` on the left and a workspace holding `TabBar` above `main`, where one
  `SeshView` per open sesh is kept mounted and only the shown one is visible.
- `TabBar.tsx` draws one tab per entry in the store's `seshes` (open order), each a `role="tab"` button with
  `data-sesh-id`, `data-state`, `data-floating` and `aria-selected`, plus a float or dock button and a close button in
  the same wrapper. It also holds the "List" button (only while the list is hidden), New sesh, Settings and Help.
  Left and right arrows on a tab show the neighbour.
- `components/list/Sidebar.tsx` returns `null` while `listLayout.hidden`. Otherwise it draws `PinnedFolders`,
  `ListToolbar` (search, the Running toggle, the hide button) and one `FolderGroup` per group from
  `groupByFolder(listEntries)` narrowed by `filterGroups(groups, listFilter)` in `list/list-view.ts`.
- `ListEntryRow` draws every list entry, open or not, with `data-state` running, ended, closed or outside and
  `aria-current` on the shown sesh.
- `actions.ts`: `showSesh(seshId, { focus })`, `showNeighbourSesh(step)` (through the store's `showNeighbour`, which
  walks `seshes` and wraps), `toggleFloating`, `requestClose`, `toggleList`, `focusListSearch`.
- `shortcuts.ts`: next and previous sesh are Ctrl+Tab / Ctrl+PageDown and Ctrl+Shift+Tab / Ctrl+PageUp; the list
  toggle is Ctrl+Shift+B.
- `e2e/harness.ts`: `tabs()` and `tab(id)` find `role="tab"` elements anywhere in the page; `closeButton` and
  `floatButton` go from the tab to its wrapper; `seshEntry(id)` finds any `button[data-sesh-id]` in the list;
  `launchSesh` waits for `nav` (the tab bar). About 50 lines in six spec files call `tab()` or `tabs()`.
- In the main process, `windows/placement.ts` places a first-time floating window "below the main window's tabs"
  (`BELOW_TABS = 100`, right side of the main window). The main process knows nothing else about tabs.

## Goals / Non-Goals

**Goals:**

- Renderer only. No IPC, record, main-process or shortcut key change.
- Reuse the tab's markup contract (roles and data attributes) on the Active entries, so tests and code that find a
  sesh by `role="tab"` and `data-sesh-id` keep working with a changed scope.
- Leave the header with a free area in the middle for the later tabs inside a sesh.

**Non-Goals:**

- Tabs inside a sesh. Reordering Active entries by drag. Showing last activity on Active entries.

## Decisions

### Where the Active section sits: the very top of the list, above the pins

Order from the top: Active section, pinned folders, toolbar (search and hide), folder groups. The owner asked for it
"at the top of the long list". The Active section is what the user uses most often (every switch), the pins are used
to start something new (less often), and the groups to dig up earlier work (least often). Top to bottom then follows
how often each part is used, and the Active section stays in the same place whether the rest of the list is shown or
hidden, so the eye never has to look for it.

Alternative: below the pins. Rejected: the Active section would jump up when the list is hidden, and a long pin list
would push the most used part down.

### The Active section reuses the tab's markup

New `components/list/ActiveSeshes.tsx` (with `ActiveSeshes.module.css`) draws a heading row and one entry per open
sesh, in the store's `seshes` order. It is `role="tablist"` with `aria-orientation="vertical"` and
`aria-label="Open seshes"`. Each entry is the tab's wrapper and buttons moved over almost as they are:

- the `role="tab"` button with `data-sesh-id`, `data-state`, `data-floating`, `aria-selected`, roving `tabIndex`,
  the same multi-line `title` (folder, title, status, floating), `StatusIcon`, `SeshNames` and the floating mark;
- the float or dock button and the close button, with today's tooltips; middle-click closes;
- the colour as a bar down the left edge of the entry (today it is a bar along the top of a tab);
- Up and Down arrows show the neighbour (today Left and Right), wrapping, without the keyboard, as today.

The float and close buttons show on hover, on keyboard focus and on the shown entry, as they do on tabs, so the list
stays calm. The heading row reads "Active" with the count, and holds the button that hides or shows the rest of the
list (see below). With no open sesh, the section shows a one-line empty state: "No open seshes. Start one with New
sesh, or click an entry below to reopen it."

`StatusIcon` and `FLOATING_TEXT` move from `TabBar.tsx` to `components/SeshStatus.tsx`, shared by the Active entry and
the header.

Alternative: draw Active entries with `ListEntryRow`. Rejected: it has none of the tab's buttons or attributes, so
both it and every test would change more.

### Open seshes leave their folder groups

`list-view.ts` gets `withoutOpen(entries, openSeshIds)`: it drops sesh entries whose `seshId` is open. `Sidebar` calls
it before `groupByFolder`, with the ids from the store's `seshes`. Using `seshes` rather than an entry's `state` keeps
the Active section and the groups in step: both come from the same store field, so a sesh is never in both or in
neither while the list refresh catches up. A group whose entries are all open disappears because `groupByFolder` never
makes empty groups.

`ListEmpty` gets a reason `all-open` (entries exist, none left in the groups, no search): "Closed seshes and earlier
conversations show here." The `nothing-running` reason goes with the filter.

### The Running filter is removed

Every sesh entry that is `running` is open, so after `withoutOpen` no entry in the groups is ever running. The filter
would hide every group, and the collapsed group's running count would always be zero. Removed: the Running toggle in
`ListToolbar`, `ListFilter.runningOnly`, `filterGroups`'s running branch, `FolderGroup.runningCount` and its badge, and
the running-only text in `ListEmpty`. `isRunning` stays only if something else still uses it, else it goes too.

Alternative (the lead's default): keep the filter and keep the Active section unchanged under it. Rejected: the button
would do nothing visible but hide the groups. See Open Questions.

### Search narrows the folder groups only

The Active section always shows every open sesh, as the pins always show every pin. Reasons: the Active section is
short and is what the user switches with, so hiding part of it while a search is typed would make the shown sesh or
its neighbours disappear; keyboard next and previous then always match what is on screen; and the search box sits
below the Active section, so it reads as filtering what is under it. `filterGroups` is not called on Active entries.

Alternative: search filters the Active section too. Rejected for the reasons above. See Open Questions.

### Hiding the list keeps the Active section

`Sidebar` no longer returns `null` while hidden. It always draws the `aside` (`aria-label="Session list"`) with the
Active section, and adds `PinnedFolders`, `ListToolbar` and the groups only while not hidden. The width and the resize
handle stay in both states, so the user can make the Active section narrow when the list is hidden. The hide button
moves from `ListToolbar` to the Active heading row, as an icon button with a tooltip naming Ctrl+Shift+B
(`PanelLeftClose` to hide, `PanelLeftOpen` to show again, with the text "Show list" while hidden, because that is the
one way back to the rest of the list). `focusListSearch` already shows the list first. `listLayout.hidden` and its
saving are unchanged.

### The header replaces the tab bar

`TabBar.tsx` and `TabBar.module.css` are replaced by `components/SeshHeader.tsx` and `SeshHeader.module.css`. Left to
right: the shown sesh's colour bar, `StatusIcon`, `SeshNames` (title and folder, full path in the tooltip), the
floating mark; then a flexible empty area (where the tabs inside a sesh will go later); then the float or dock button
and the close button, with text and icon ("Float" or "Dock", "Close") since there is room; then New sesh, Settings and
Help as today. With no sesh shown, only New sesh, Settings and Help. The "List" button goes: the Active heading has it.
The header is a `header` element with `aria-label="Shown sesh"`.

`App.tsx` passes the shown `OpenSesh` (or none) and whether it floats, instead of every sesh.

### Small text changes that go with it

- `HelpDialog.tsx`: the two paragraphs that say "tab" now describe the Active section, the header, and that hiding the
  list keeps the Active section.
- `ListEntryRow.tsx`: the `running` and `ended` descriptions ("Open in a tab ...") are no longer reachable and go.
- `SeshView.tsx`: the ended note's close tooltip says "Close this sesh" instead of "Close this tab".
- `placement.ts`: `BELOW_TABS` becomes `BELOW_HEADER`, same value, and its comment names the header. The first place is
  already against the right of the main window, so it never covers the session list. Its Vitest name changes to match.
- Shortcut descriptions for next and previous sesh say "in the Active section".

### End-to-end tests move from tabs to Active entries

`e2e/harness.ts`:

- `activeEntries()` and `activeEntry(id)` replace `tabs()` and `tab(id)`, scoped to the Open seshes tablist
  (`getByRole('tablist', { name: 'Open seshes' }).getByRole('tab')`), so they find the same attributes as before.
  `closeButton` and `floatButton` keep going through the entry's wrapper.
- `header()` finds the header, with `headerCloseButton()` and `headerFloatButton()`.
- `seshEntry(id)` is scoped to the folder groups (`section[data-folder] button[data-sesh-id]`), so it means "listed in
  a folder group" and never matches an Active entry.
- `launchSesh` waits for the `aside` instead of `nav`. `startSesh` counts Active entries.

Then a mechanical rename of `sesh.tab(` and `sesh.tabs()` in every spec file, and by hand:

- `tabs.spec.ts` becomes `active-seshes.spec.ts`, with new tests: the Active order follows opening order; an open sesh
  is not in its folder group and is back there after closing; a group whose only sesh is open disappears; Up and Down
  arrows; the header follows the shown sesh and closes and floats it; hiding the list keeps the Active section and
  switching still works; the hidden state is kept after a restart.
- `sesh-list.spec.ts`: checks on an open sesh's `seshEntry` (`aria-current`, `data-state` running or ended, its colour)
  move to `activeEntry` (`aria-selected`, `data-state`); checks on closed ones stay. The running filter test becomes a
  search test that also checks the Active section is not narrowed. The show and hide test clicks the Active heading's
  button instead of the "List" button.
- `pinned-folders.spec.ts`: the step that turns on the Running filter goes; the pins are checked below the Active
  section and hidden with the list.
- `web-pages.spec.ts`: the colour check reads the Active entries' colours.
- `floating.spec.ts`: unchanged apart from the rename; one new test floats and docks from the header, and one clicks a
  floating sesh's Active entry while the list is hidden.

## Risks / Trade-offs

- [The Active section takes height from the folder groups when many seshes are open] Each entry is one line, the
  section does not scroll on its own, and the groups below scroll as today. With ten open seshes that is about 300
  pixels. If it becomes a problem, the section can get its own maximum height later.
- [`role="tab"` in a vertical list may read oddly to a screen reader] A vertical tablist is a standard pattern for
  exactly this (a list that picks the panel shown), so it is the right role, not a test convenience.
- [Users used to the tab bar look at the top for their seshes] The header shows the shown sesh's name and colour where
  the tab was, and the help dialog says where the seshes went.
- [The mechanical rename in e2e hides a test that needs a real change] Every spec file is run after the rename, and the
  hand changes above are listed per file.

## Migration Plan

Nothing is saved differently. `listLayout.hidden` keeps its meaning (rest of the list hidden). A user who had the list
hidden sees the Active section on the next start, which is the point of the change. Rolling back is reverting the
change.

## Open Questions

- The Running filter is removed and search leaves the Active section alone. Both differ from the default the lead
  suggested ("Running filter keeps Active", "search filters Active too"). If the owner wants either back, it changes
  one requirement in `sesh-list` and one task each, not the approach.
- Capability name. OpenSpec has no way to rename a capability in a change, so `sesh-tabs` keeps its name and only its
  requirements change. The owner may want to rename the folder to `open-seshes` by hand after archiving; the later
  "tabs inside a sesh" change would then not collide with an old name. The Purpose line of `floating-terminals`
  mentioned "the sesh's tab"; it is updated directly in the main spec on this branch, as OpenSpec asks for Purpose
  changes.
