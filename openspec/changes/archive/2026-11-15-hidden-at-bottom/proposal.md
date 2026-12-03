## Why

The Hidden section is drawn after every folder group, inside the Folders panel's one scroll area. To reach it the user
has to scroll to the very bottom of the folders. A user who has never hidden anything does not know it exists, and a
user who has hidden things forgets them, because nothing on screen says they are there.

## What Changes

- A Hidden header (an eye-off icon, "Hidden" and how many entries are hidden) always sits at the bottom of the Folders
  panel, outside the folders' scrolling, so it is always in view. It shows even when nothing is hidden, with a count of
  0, so the user learns it is there. Its hover text says what it holds and how to hide and unhide.
- The header is collapsed out of the box. A click, or Enter or Space, expands or collapses it.
- Expanded, the Folders panel is split in two parts that scroll on their own: the folder groups above and the hidden
  groups below the header. A bar between them, dragged or moved with the arrow keys, shares the height between them.
  Each part keeps a usable least height.
- Expanded with nothing hidden, the Hidden part says how to hide something.
- Whether Hidden is expanded, and how the height is shared, are kept across restarts.
- Search still narrows the hidden entries. While searching, the header's count is the number of hidden matches. When
  only hidden entries match, the folders' empty state points at the Hidden header and offers to show the hidden
  matches, which expands it.
- Everything else stays: the Hide and Unhide menus, collapsed folder groups inside Hidden, the panel arrangements
  (Folders stacked or as a tab), and the hidden list showing only Active.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-list`: the Hidden section is a header at the bottom of the Folders panel, always shown, collapsed until the user
  expands it, with its own scrolling and a height the user can change, kept across restarts. Search counts hidden
  matches on the header and points at it when only hidden entries match.
- `list-panels`: the Folders panel holds the Hidden header and part at its bottom.

## Impact

The session list's Folders panel, its saved layout, and the end-to-end tests of hiding and searching.

## Out of scope

- Making Hidden a panel of its own that can be stacked or made a tab.
- Expanding Hidden on its own when the user hides something or searches.
- Changing what can be hidden or how hiding and unhiding work.
