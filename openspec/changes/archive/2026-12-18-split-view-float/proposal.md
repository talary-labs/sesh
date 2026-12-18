# Proposal

## Why

A split shows several seshes together, but only inside sesh's main window, and the main window shows one split at a
time. The owner works on more than one screen and wants one group of seshes on one screen and another group on the
next, each in view the whole time. In the owner's words: "multi-panel views that can be docked or undocked from sesh".

This change builds on `split-view`, which must be merged first.

## What Changes

- **Float a split.** A split can float in a window of its own, to move to another screen, and be docked back into the
  main window. The words are those sesh already uses for a tab: "Float" and "Dock back".
- **Several at once.** Any number of splits can float, each in its own window, while the main window shows another
  split or a single sesh.
- **Everything a docked split does.** In its window a floating split keeps the layout button, the bars, swapping,
  taking a sesh out, Maximise and Show all, the pane with the keyboard and the pane keys.
- **A small bar, not the main one.** The window has the split's own bar only: the names of its seshes, the layout
  button and Dock back. It has no session list and none of the main window's buttons.
- **In Active.** A group whose split floats is marked, and so is each of its seshes, with a tooltip. A click on one
  of them brings that window forward and gives its pane the keyboard; the main window keeps what it shows.
- **Dragging.** A sesh dragged from Active can be dropped on a floating split's window, on the same zones as in the
  main window. Dragging a sesh out of a floating group in Active takes it out as usual.
- **One sesh left.** A floating split left with one sesh ends: its window closes and that sesh is on its own again,
  in the main window.
- **Closing the window docks.** Closing a floating split's window never closes its seshes. The split is docked, and
  the main window keeps showing what it showed.
- **Restart.** Each floating window comes back on its screen, at its place and size, maximised if it was. A screen
  that is gone is handled as for floating tabs today.
- **Looked at.** Every pane in view in a floating split's window counts as looked at while that window is the active
  one, and the web windows of those seshes stay in view. Do not disturb keeps a floating window from coming forward
  by itself, as it does for every other window.

Someone who never floats a split sees one new button while a split is shown, and nothing else.

## Capabilities

### New Capabilities

- `floating-splits`: a split in a window of its own: floating and docking it, what its window shows, how it shows in
  Active, dropping a sesh on it, and which of its seshes count as looked at.

### Modified Capabilities

- `sesh-restore`: floating splits come back where they were (a new requirement; none is rewritten).

## Impact

The windows sesh opens, the main window's choice of what to show, the Active section, the bar at the top of the
window, keyboard shortcuts and the help, and the record of what is open. Floating a single tab is not changed.

## Out of scope

- Floating one pane of a split on its own, other than by floating its tab as today.
- Dragging a pane from one window to another to move it between splits. Seshes move between splits from Active.
- One picture of several windows side by side in the tests: each window is pictured on its own.
- A session list, notifications button or settings button in a floating split's window.
