# Proposal

## Why

sesh shows one sesh at a time. The owner often runs several seshes that belong together, such as one agent building
and others reviewing or testing, and has to switch back and forth to follow them. The only way to see two at once
today is to float a terminal in its own window, which loses the sesh's tab bar and has to be arranged by hand.

## What Changes

- **A split.** Two to six open seshes show together where one sesh shows today. Each has a pane with a small header
  naming the sesh, and below it the sesh as it shows today: its tab bar, conversation, terminals, Markdown files and
  notes.
- **Making one.** The user drags a sesh from the Active section onto the sesh the window shows. Marked zones show
  where the new pane will land: left, right or bottom. Dropping on a split that is already shown adds the sesh to it,
  before or after the pane it is dropped on, or across the bottom. The same is offered in an Active entry's
  right-click menu, for the keyboard.
- **Two layouts.** Columns: every pane side by side. Tiled: two rows, the top row holding half of the panes (rounded
  up) and the bottom row holding the rest across the whole width. So three panes are two columns with the third
  across the bottom, four are two over two, five are three over two, six are three over three. One button switches
  between the two.
- **Six at most.** A seventh sesh is refused, with a message saying why.
- **Small windows.** A pane has a least size. A split set to columns that no longer fits shows tiled until the window
  is wide enough. No pane is ever hidden.
- **Resizing.** The user drags the bar between two panes or between the two rows. A double-click makes the two sides
  equal again. The bars also work from the keyboard.
- **Swapping.** Dragging a pane by its header onto another pane swaps the two.
- **Leaving.** A button on each pane's header takes that sesh out of the split. Closing a sesh takes it out. A split
  left with one sesh is a normal sesh again.
- **The pane with the keyboard.** One pane has the keyboard. Its header is filled with the sesh's colour, and the bar
  at the top of the window names it and acts on it. A click in a pane, a click on its Active entry, or a shortcut
  moves the keyboard to it. The shortcut is listed in the help.
- **Maximise.** One pane can fill the whole split for a while. The other panes stay in the split, hidden, and come
  back exactly as they were with Show all. Showing another sesh of the split meanwhile maximises that one.
- **A group in Active.** The seshes of a split show together in the Active section as a group: next to each other,
  joined by a line at their side, each with a small split mark. The line of the shown split is marked. A click on any of its seshes shows the split with
  that sesh holding the keyboard.
- **Dragging between groups in Active.** A sesh dropped on a group joins that split. A sesh of a group dropped
  outside every group leaves its split. A group left with one sesh stops being a group. The same is in the right-click
  menu. A sesh dropped on a sesh that is in no split makes a split of the two. A drop in Active never changes the order.
- **Web pages.** The web windows of every sesh in the shown split stay in view. Those of the pane with the keyboard
  come forward.
- **Looked at.** Every sesh in the shown split counts as looked at while sesh's window is the active window: no
  desktop notification for it, and a finished turn shows no done icon.
- **Restart.** Splits come back after a restart with their seshes, layout and sizes.
- Several splits can exist at once. A sesh is in one split at most.

Someone who never makes a split sees no change, except that a sesh in Active can now be picked up and dragged.
The groups, their layouts and sizes all come from one stored record, so Active after a restart shows the same groups.

### Reordering Active by dragging

The Active section's order follows activity, and this change keeps that: there is still no reordering by hand. The
only drag inside Active is into and out of groups. A group sorts by its sesh with the newest activity.

### Later change

**`split-view-float`: a split in a window of its own.** A button on the split floats the whole split in its own
window, to move to another screen, and docks it back. The main window then shows another sesh. A sesh dragged from
Active can be dropped on that window too, to add it to the split there. The window's place comes back after a restart,
as a floating tab's does. Floating one tab of a sesh stays as it is today and works inside a floating split too. It is
a change of its own because a floating window today shows one tab only: a floating split needs the tab bar, web tabs,
bookmarks and the agent's requests in that window as well.

## Capabilities

### New Capabilities

- `sesh-split-view`: showing two to six open seshes together: making a split, its layouts, resizing, swapping,
  leaving, the pane with the keyboard, and how a split shows in Active.

### Modified Capabilities

- `sesh-tabs`: the Active section keeps the seshes of a split together (a new requirement; none is rewritten).
- `sesh-web-pages`: which web windows stay in view and come forward when a split is shown.
- `sesh-notifications`: every sesh in the shown split counts as looked at.
- `agent-activity`: a finished turn in a pane of the shown split shows no done icon.
- `sesh-restore`: splits come back after a restart.

## Impact

The main window's layout, the Active section, the bar at the top of the window, keyboard shortcuts and the help, the
record of what is open, and the rules for web windows and for "looking at a sesh". Floating windows are not changed.

## Out of scope

- A split in a window of its own (see Later change).
- Reordering the Active section by dragging.
- More than six panes, more than two rows, and layouts the user draws freely.
- Dragging a sesh from Pinned, Conversations or Hidden into a split, and making a split with a sesh that is not open.
- Splitting one sesh's own tabs, such as its conversation beside its terminal.
- Moving a tab from one sesh to another.
