## Why

A sesh with many tabs scrolls its tab bar sideways. Tabs then hide off either end, the owner has to scroll to find
them, and the bar no longer shows at a glance what the sesh has open. Agents open web pages, terminals and Markdown
files often, so this happens in everyday use, not only in odd cases. The owner turned down a bar that wraps onto more
rows, because tabs would move under the pointer.

## What Changes

- The sesh tab bar never scrolls sideways. As more tabs open, each tab gets narrower, down to a small width that still
  shows its icon and the start of its name. The full name stays in its tooltip.
- Tabs that still do not fit go into one "N more" button at the end of the bar, before the "+" menu. Its menu lists
  them, with a search box to find one by name. The shown tab always stays in the bar.
- Tabs of one kind that pile up fold into a chip, so the bar holds one entry for them, with a count:
  - the web pages of one browser window of the sesh fold into one chip, "Web", or named after its browser when the
    sesh has pages in more than one browser window;
  - web pages that each have their own window fold by site;
  - terminals fold into one chip, and Markdown files into another.
  A kind folds from three tabs. The conversation never folds. A chip opens a menu of its tabs, where each can be shown,
  floated or docked, and closed, as on its tab. The shown tab shows beside its chip.
- The keyboard keeps working: the arrow keys reach chips and the more button, which open their menu with Enter, Space
  or the down arrow and close it with Escape, giving the focus back. The next and previous tab shortcuts still step
  through every tab, folded or not.
- Every chip, the more button and each menu item have a tooltip. Help explains chips and the more menu.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-tabs`: the tab bar never scrolls; tabs shrink, fold into chips by kind, and the ones that do not fit go into a
  more menu with search.

## Out of scope

- Rows of tabs, or a bar that wraps.
- Dragging tabs to reorder them, or into and out of a chip.
- A setting for when tabs fold, or to turn folding off.
- Floating windows: they keep their own tab behaviour.

## Impact

The sesh tab bar, its keyboard handling, Help, and the end-to-end tests that read the tab bar.
