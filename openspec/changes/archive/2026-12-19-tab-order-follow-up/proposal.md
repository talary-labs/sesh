## Why

A review of the change that lets tabs of the list's panels be put in order found three faults. A panel could hardly be
stacked above a group of tabs by dragging when the group was short, because every tab now took the drop for itself. The
spec said in one place that menu items that cannot apply are not offered, and in another that "Move left" and "Move
right" are shown but off. And the release note said "without a mouse, right-click".

## What Changes

- The very top edge of a group of tabs, also over its tabs, stacks a dragged panel above the group, however short the
  group is. The rest of a tab still takes the panel before or after it.
- The rule for the panel menu says what the menu does: items that cannot apply are left out, except "Move left" and
  "Move right" of a tab, which stay in view and are off at the ends with the reason.
- The release note of the feature says "right-click a tab, or press the menu key on it".

Out of scope: any other change to the panels.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `list-panels`: the top edge of a group of tabs always stacks above it, and the menu rule names its one exception.

## Impact

- The release note of 1.0.46 is corrected in place.
