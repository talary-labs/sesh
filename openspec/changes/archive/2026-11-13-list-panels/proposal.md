## Why

The session list stacks three sections: Active, Pinned, then the search and Folders. Each takes the height its content
needs, and Folders gets what is left. With many open seshes and many pins, Folders is squeezed to a few rows, and the
user cannot give more room to the section they use most.

The owner wants the sections to behave like the tool panels of an IDE: each with its own height, and the option to put
two or three of them in one place as tabs.

## What Changes

- Active, Pinned and Folders each become a panel with a title bar.
- Panels stacked above each other have a bar between them. Dragging the bar, or focusing it and pressing the arrow
  keys, gives one panel more height and its neighbour less.
- The user can put panels together as tabs, in any combination: two as tabs and one on its own, all three as tabs, or
  all three stacked. Two ways to do it:
  - drag a panel's title, or a tab, onto another panel to make it a tab there, or to the top or bottom edge of a panel
    to stack it there; a clear mark shows where it will land;
  - right-click a panel's title or a tab: make a tab with the panel above or below, move out of the tabs, move up,
    move down, and reset the panel layout.
- The order of the panels, which are tabs together, which tab is chosen and each panel's height are kept across
  restarts.
- The search stays at the top of the Folders panel and still narrows Pinned and Folders. When Pinned is in view and the
  search box is not, Pinned says it is narrowed and offers to clear the search.
- Everything else stays: hiding the list keeps the Active panel in view, collapsed folder groups, the Active section's
  group by folder button, the activity icons, the menus, the empty states and the Hidden section inside Folders.

## Capabilities

### New Capabilities

- `list-panels`: the session list's sections as panels the user can size, stack, put together as tabs, move and reset,
  kept across restarts.

### Modified Capabilities

- `sesh-tabs`: the Active section is at the top of the list by default, not always.
- `pinned-folders`: the pinned folders are below the Active section by default, not always.

## Impact

The session list, its saved layout, and the end-to-end tests of the list.

## Out of scope

- A width of its own for each panel. The list keeps one width for all panels.
- Panels side by side, or floating panels in windows of their own.
- Hiding or closing a single panel. Hiding the list still hides everything but Active.
- Splitting Folders and Hidden, or the search, into panels of their own.
