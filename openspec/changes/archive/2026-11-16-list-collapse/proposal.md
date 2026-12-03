## Why

The session list always takes its width on the left, even when the user wants all the room for the shown sesh. Today
the list can only be cut down to the Active section, which still takes the list's full width. The owner wants the whole
list to collapse to a thin strip, the way the old Web windows panel collapsed, and come back with one click.

## What Changes

- A "Collapse list" button at the top right of the session list, in the title bar of whichever panel is at the top. Its
  hover text names its keyboard shortcut.
- Collapsed, the list is a thin strip on the left with one button, "Session list" and the number of open seshes,
  written down the strip. Clicking it, or the same shortcut, brings the list back as it was.
- Whether the list is collapsed is kept across restarts.
- Bringing a part of the list into view another way, such as the search shortcut or going to a pin, expands the list
  first.
- The existing "hide the list" stays as it is: it keeps the Active section and hides the rest. Its button gets an icon
  of its own so the two buttons are not confused. Collapsing hides everything, Active included; expanding brings back
  whatever was there, so a list cut down to Active comes back cut down to Active.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-list`: the whole list can be collapsed to a strip and expanded again, by button or shortcut, kept across
  restarts.

## Impact

The session list, its saved layout, the keyboard shortcuts and help, and the end-to-end tests of the list.

## Out of scope

- Showing activity (a sesh working, asking or done) on the collapsed strip. Notifications already say when a sesh needs
  the user.
- Collapsing to a strip of sesh icons, or opening the list as an overlay over the sesh.
- Changing what "hide the list" does.
