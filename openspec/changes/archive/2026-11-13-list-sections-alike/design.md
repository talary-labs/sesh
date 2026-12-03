## Context

The session list has three sections drawn by three different components: `ActiveSeshes` (flat rows with float and close),
`PinnedFolders` with `PinRow` (one button per pin that starts a sesh), and the Folders and Hidden sections drawn by
`FolderGroup` and `ListEntryRow`. `Sidebar` drops the open seshes from the folder groups (`withoutOpen`). The owner wants
the three sections to share the Folders section's folder group.

## Goals / Non-Goals

**Goals:**

- One folder group component for Active (grouped), Pinned, Folders and Hidden.
- An open sesh looks the same on every row it has, and every row switches to it.
- The Active grouping is a saved setting with a switch in the Active title bar and in Settings.

**Non-Goals:**

- Changing how the main process builds the list entries, the pins or the layout file.
- Grouping the Active section any other way.

## Decisions

### 1. One folder header, two kinds of body

`FolderGroup.tsx` is split into `FolderHeader` (chevron, folder or worktree icon, name, count, pin toggle, New sesh,
optional extra actions) and the memoised `FolderGroup` (header plus `ListEntryRow`s). The Active section draws
`FolderHeader` over its own rows, because an open sesh in the Active section keeps its float, dock and close buttons and
its tab role. Copying the group for the Active section was the alternative; a shared header keeps one look and one set
of tooltips.

`ListSection` grows from `folders | hidden` to `active | pinned | folders | hidden`, and every group carries
`data-section`, so the end-to-end harness can tell the four apart.

### 2. Folders lists every sesh

`withoutOpen` goes; the Folders and Hidden sections group all entries. A group whose folder is pinned is drawn with
`expanded = null`: no chevron and no list, a pin mark in place of the chevron, the count still shown, and a tooltip
saying its list is under Pinned. Clicking it calls `highlightInList` for that folder (the same highlight as pinning a
folder twice) and moves the keyboard to the pin's header. The group's menu (Hide, Start a sesh here) and its buttons
work as before. The empty state "Everything is open" goes, as it can no longer happen.

### 3. Pinned is a list of folder groups

`pinGroups(pins, entries, hiddenEntryIds)` in `list-view.ts` builds one group per pin from all list entries in the pin's
folder (matched by `folderKey`), open seshes included, leaving out entries the user hid one by one. Folder-level hiding
does not apply to pins: pinning is the stronger wish, and an empty pin would hide the folder from the user twice.

Each pin is an `<li>` that is draggable as before, holding a `FolderGroup` with `section = pinned`. The group header
takes the pin's keys (Alt+Up, Alt+Down, Delete, from `pinKeyAction`) and shows Move up and Move down buttons on hover.
The pin toggle on the header unpins. New sesh on a pin calls `startFromPin`, so a missing folder still opens the
missing pin dialog. A missing pin shows the warning icon in place of the folder icon and says so in its tooltip.
`PinRow` and its one-click start go.

A pin's collapse key is `pinned:` plus the folder key, apart from its Folders group, so after an unpin the Folders group
opens as it was before the pin. A search narrows each pin's entries with the Folders filter but keeps every pin, so pins
never vanish while searching. An expanded group with no entries says why: nothing matches the search, the folder is
missing, or nothing has run there yet.

The Pinned section is marked `data-list-section`, so after a menu action the keyboard moves to a neighbour inside it, as
in Folders and Hidden. Group regions are named by section ("Pinned: <folder>", "Hidden: <folder>"), so a folder listed
in several sections gives screen readers distinct names.

### 4. Active grouped by folder

New setting `groupActiveByFolder` (default `false`) in `Settings`, `SETTING_FIELDS` and the Settings dialog, so it is
validated, saved and synced to every window like other settings. The Active title bar has an icon button (list or folder
tree, `aria-pressed`, tooltip) that flips it through `settings:update`. `ListLayout` was the alternative, but the owner
asked for it to be in Settings, and settings already sync and validate.

`activeGroups(seshes, entries)` groups the open seshes by `folderKey(sesh.folder)`: groups in the order their first sesh
was opened, seshes in opened order, and the worktree mark taken from the list entries. Each group is a `FolderHeader`
with `section = active` over the usual Active rows. Its collapse key is `active:` plus the folder key, so collapsing a
folder in Active does not collapse it under Folders. Groups in Active have no menu, as hiding does not apply to open
seshes. Arrow keys in the Active section step through the tabs in the order shown, read from the DOM, so both layouts
behave the same. The group wrappers have no role, so the tab list holds the tabs and the group buttons only. Tab reaches
the shown sesh, or the first entry drawn when the shown sesh is in a collapsed group.

Settings saves only the fields the user changed in the dialog, so the Active switch used while Settings is open is not
undone by Save.

### 5. Open rows

`ListEntryRow` takes the entry's `OpenSesh` when the sesh is open. An open row:

- shows `ActivityIcon` when the agent is busy, else the same `StatusIcon` as Active (running, ended, ended
  unexpectedly);
- has the sesh's colour as a stripe along its left edge, as the Active entry does, in place of the colour dot;
- has `data-open="true"`, normal text colour, and the tooltip "Open. Click to switch to it";
- is marked as shown when it is the shown sesh (already true for any sesh row).

`Sidebar` maps seshes by id once per change, and the rows compare only what they show (state, unexpected end,
activity, colour), so status updates redraw only the rows they touch. Clicking a row of an open sesh calls `showSesh`
with the keyboard, instead of asking the main process to reopen it.

### 6. Hidden

The Hidden section keeps every hidden entry, open ones too, marked as open. The menu and Unhide work as before.

## Risks / Trade-offs

- An open sesh in a pinned folder shows up to three times (Active, Pinned, Folders header count). The open mark and the
  shared colour make it clear these are one sesh. The owner asked for this.
- The harness locators `group` and `seshEntry` now skip the Active and Pinned sections, so older tests keep meaning the
  Folders and Hidden groups.
