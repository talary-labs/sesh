## Context

The panel holding every sesh and conversation is the `folders` panel (`PanelId`), titled "Folders" in `Sidebar`, with
`FoldersSplit` as its body: the folder groups (`FolderGroup`) and the Hidden part. The Active panel has a group-by-folder
switch (`ActiveActions`, the `groupActiveByFolder` setting, `toggleActiveGrouping`), drawn with one `FolderTree` icon and
`aria-pressed`. `FolderGroup`'s `emptyText` gives the text of an expanded group with no entries.

## Goals / Non-Goals

**Goals:** the name Conversations everywhere the user reads it; a grouping switch that works like Active's; the new
empty-folder texts.

**Non-Goals:** renaming code identifiers or saved layout keys; pinning single conversations.

## Decisions

### Only the shown name changes

The panel keeps the id `folders`, so saved layouts (`ListLayout.panels`) and collapse keys load unchanged. Its title,
`about` text, help, tooltips ("the Hidden section at the bottom of Conversations"), the reset-layout tooltip and the
resize bar's label say Conversations. Component names (`FoldersSplit`) stay, as they describe the folder groups inside.

The spec deltas rename the panel in every requirement that names it. The validator keeps scenario titles as they
are in a MODIFIED block, so the five scenario titles that name Folders are renamed in the main specs right after the
archive, in the same branch.

### The switch

A `groupConversationsByFolder` setting, default on, next to `groupActiveByFolder`: in `Settings`, its validator in
`setting-fields`, and a checkbox in the Settings dialog with help text. One `GroupingSwitch` (a `FolderTree` icon-only
`Button` with `aria-pressed`) now draws both panels' switches: Active's in `ActiveActions`, and the Conversations
panel's in its title bar, calling `toggleConversationGrouping`. A setting rather than a list layout field, so it sits with Active's in Settings and both
switches behave the same.

### One list

With grouping off, `Sidebar` draws the shown entries (`split.shown`, narrowed by the search) as one list, newest first,
in `FlatEntries`, whose `ListEntryRow`s show the folder's name, muted (`showFolder`), with the full path on hover
as before. The Hidden part draws its
entries the same way. Entries of pinned folders are listed too: the list is every conversation, and a pinned folder's
group under Conversations only exists to lead to its pin. A row's menu (hide, unhide) works as in a group. Sorting reuses
the newest-first order of `makeGroup`, through a `flatEntries` helper in `list-view`, unit tested.

### Empty folder text

`emptyText` returns "No conversations in this folder match the search." while searching and "No conversations in this
folder. Use + to start a sesh here." otherwise; the missing-folder text stays.

## Risks / Trade-offs

- `list-search` (not merged yet) changes the same `Sidebar` code and names the Folders panel in its spec; whichever of
  the two merges second rebases and renames what the other added.
- A flat list of hundreds of conversations is long; the search narrows it, as it does the groups.
