## Why

Active, Pinned and Conversations can be put together as tabs in one place of the list. The order of those tabs can
only be decided by the order in which the panels are put together: a tab cannot be dragged before or after another tab.
The owner found this when they wanted to change the order of tabs that were already together.

## What Changes

- A tab can be dragged onto another tab of the same group. Dropped on the left half it goes before that tab, dropped on
  the right half it goes after it. A line shows where it will land while it is dragged.
- A panel or a tab dragged from another place onto a tab joins the group at that position, not only at the end.
- A drop on the rest of a group (its body, or the empty part of its tab strip) does what it does today.
- The panel menu of a tab gets "Move left" and "Move right", so the order can be changed without a mouse. Each is
  shown but off at its end of the group.
- The chosen tab stays chosen when tabs change order. The order is kept after a restart, with the rest of the layout.

Out of scope: any change to stacking panels, taking a panel out of its tabs, or the bars between panels.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `list-panels`: the tabs of a group can be put in any order, by dragging and from the panel menu.

## Impact

- The panel menu gets two more items for a tab, and the tooltip of a title or tab says that a tab can be ordered.
- Help gets one sentence.
