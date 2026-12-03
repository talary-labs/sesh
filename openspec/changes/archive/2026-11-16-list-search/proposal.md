## Why

The list's search box sits at the top of the Folders panel, yet it narrows the Pinned panel too, and never the Active
panel. The owner was surprised by this: a box inside one panel looks like it searches that panel only, and once panels
are tabs the box can be out of sight while it still narrows what is shown.

## What Changes

- One search box at the top of the list, above every panel, searches all three panels: Active, Pinned and Folders.
- While a search is typed, each panel's title shows how many of its entries match, and a panel with no matches says so
  in its own words.
- It works the same with panels stacked or joined as tabs, and the search shortcut puts the keyboard in the box.
- The note on Pinned that says it is narrowed by a search in another panel goes, since the box is always in sight.
- Pinned keeps no grouping switch: a pinned folder is itself the group.
- For the developers: saving the end-to-end timings baseline also leaves the timings history formatted, so the lint
  check passes after a save.

## Out of scope

- Renaming Folders to Conversations and its grouping switch (a later change).
- What is searched (titles, first messages, folder paths) stays as it is.
- A search box per panel. One box was chosen: fewer controls, and no text left in a box the user cannot see.

## Capabilities

### Modified Capabilities

- `sesh-list`: the search covers the Active section too, and the search box is at the top of the list.
- `list-panels`: the search box is above the panels; each panel shows its match count and says when it has none.

## Impact

The search box moves; the shortcut and Esc keep working as before. Saved layouts and settings are unchanged.
