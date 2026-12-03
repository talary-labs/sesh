## Why

Pinned folders can already be dragged into a new order, but the owner did not find it. Nothing on a pinned folder
says it can be dragged, and while dragging, the place where it will land is easy to miss. A feature nobody finds
does not help.

## What Changes

- A pinned folder can be dragged by any part of its header, not only by one spot.
- The header shows a drag handle when the pointer is over it or the keyboard is on it. Its tooltip says to drag it to
  reorder the pinned folders, and that Alt+Up and Alt+Down do the same from the keyboard.
- While dragging, a clear line shows where the folder will land, and the dragged folder is dimmed.
- Dropping the folder outside the pinned folders, or where it already is, changes nothing.
- Folders shown in Pinned only for their pinned conversations still cannot be dragged and are not places to drop.
- The help says that pinned folders can be dragged.
- Moving pins with the keyboard and the Move up and Move down buttons stays as it is.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `pinned-folders`: reordering pins by dragging, and how it is shown.

## Impact

The Pinned panel's folder headers, the help dialog and the end-to-end tests for pins.

## Out of scope

- Dragging conversations between folders, or dragging folders in other panels.
- Dragging a folder from another panel into Pinned to pin it.
