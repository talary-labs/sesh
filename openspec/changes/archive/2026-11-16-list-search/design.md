## Context

The search box (`ListToolbar`) is drawn inside the Folders panel's body in `Sidebar`. The filter (`listFilter` in the
store) already narrows the folder groups and Hidden (`filterGroups`) and each pin's entries (`filterGroupEntries`), but
not the Active panel, which lists `OpenSesh` records rather than list entries. When Folders is a tab that is not chosen,
Pinned shows a "narrowed by the search" note (`searchNote`). Panels draw their title, count and actions in
`ListPanels`, from a `PanelContent` per panel.

## Goals / Non-Goals

**Goals:** one box above every panel that narrows all three; a match count per panel while searching; a "no matches"
line per panel; the same behaviour stacked or as tabs; the timings history saved Prettier-clean.

**Non-Goals:** changing what is matched, renaming Folders, grouping switches.

## Decisions

### The box sits above the panels, in `Sidebar`

`ListToolbar` moves out of the Folders body to the top of the sidebar, above `ListPanels`, so it is in view whatever
the layout. It keeps its id, so `focusListSearch` and the search shortcut still find it; the shortcut no longer needs
to choose the Folders tab, only to show the list when it is hidden. While the list is hidden the box is not drawn and
the Active panel is not narrowed, but the text is kept in the store, so showing the list brings the search back.

Alternative considered: a box in each panel's title bar. Rejected by the owner (more controls, text left in boxes out of
sight).

### Narrowing the Active panel

`filterOpenSeshes(seshes, entries, filter)` in `list-view.ts` keeps the open seshes whose folder, title or first
message matches, using the sesh's own list entry when there is one (it carries the first message) and the sesh record
otherwise. The grouped Active view builds its groups from the narrowed seshes, so a group with no match disappears.

### Counts and "no matches"

`PanelContent.count` already draws a number beside a title and on a tab. While searching, `Sidebar` sets it for each
panel to its number of matching entries, labelled "N entries match the search": Active counts its open seshes, Pinned
the entries of every pin, Folders the folder groups and its Hidden part together. Without a search, Active counts the
open seshes as before, and Pinned and Folders show no count. The adding up is `entryCount` in `list-view`, unit tested.

A panel with no matches shows one line naming the search, with a Clear search button: Active "No open sesh matches",
Pinned "No pinned conversation matches" (the pins stay listed, as a search never hides a pin), and Folders keeps its
existing "Nothing matches" empty state. Active and Pinned share one `NoMatchLine`, which takes the place of the old
`searchNote` on Pinned and its styles.

### Timings history formatting

`scripts/e2e-timings.mjs --save-baseline` runs Prettier on `e2e/timings-history.md` and the baseline after writing
them, through Prettier's API with the repository's settings, so `npm run lint` passes right after a save.

## Risks / Trade-offs

- The box takes a row of the list's height even when Folders is small. It replaces the row it had in Folders, so the
  total is the same.
- `hidden-at-bottom` and `list-collapse` change the same sidebar files; this change is built on top of them once they
  land, to keep the diff small.
