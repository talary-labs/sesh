## Context

The session list (`Sidebar.tsx`) is an `aside` as wide as `listLayout.width`, holding `ListPanels` and the width
`ResizeHandle`. `listLayout.hidden` ("hide the list", `toggleList`, Ctrl+Shift+B) draws only the Active panel, at the
same width. The owner asked for the list to collapse "like Web windows": that panel (removed by sesh-tab-bar) collapsed
to a thin strip with one vertical button, `PanelRightOpen` and the panel's name with a count. The owner did not review a
proposal for this change; the calls below are the implementer's.

## Goals / Non-Goals

**Goals:** collapse the whole list to a strip and expand it again, by button and shortcut, kept across restarts, with
"hide the list" still working.

**Non-Goals:** activity on the strip, an overlay list, changes to "hide the list".

## Decisions

### 1. Collapse is a new state; "hide the list" stays

`ListLayout` gains `collapsed: boolean` (default `false`), additive under version 1 like the earlier layout fields, so
a file without it loads expanded. Collapsing does not touch `hidden`, `width` or `panels`; expanding shows the list as
it was, so a list hidden down to Active comes back as Active only.

Alternatives:

- Fold "hide the list" into collapse (Ctrl+Shift+B collapses everything). Rejected: hiding down to Active is the way
  to keep the open seshes in view with little room, and the existing specs and users rely on it.
- A three-step toggle (shown, Active only, collapsed). Rejected: one button that does different things each press is
  hard to learn from its tooltip.

The two buttons sit side by side in the top title bar, so they need icons that do not look alike: collapse uses
`PanelLeftClose` (the same family as the old Web windows button), and "hide the list" changes from `PanelLeftClose` /
`PanelLeftOpen` to `ChevronsDownUp` / `ChevronsUpDown`, which read as "fold the list up to Active" and back.

### 2. Shortcut

`toggle-list-collapsed` on Ctrl+Shift+L ("list"). Ctrl+B, the editor convention, is the agent's background-task key in
the terminal, and sesh's shortcuts avoid the agent's keys. The help dialog lists it with the other shortcuts; its text
on the list says both ways to make room.

### 3. Where the collapse button goes

The list has no bar of its own, and adding one costs a row. The button goes at the right end of the title bar of the
place at the top of the panel stack, whichever panel or tabs that is: `ListPanels` takes a `listActions` node and
draws it after the shown panel's own buttons in the first place only. With the list hidden down to Active, the Active
panel is the only place and gets it.

### 4. The strip

Collapsed, `Sidebar` draws `aside aria-label="Session list"` with the class `collapsedList`: no width style, no
resize handle, no menu, padding 6 px, a right border, holding one `Button` with `PanelLeftOpen`, the label "Session
list (N open)" and `writing-mode: vertical-rl`, the same look as the Web windows strip had. The workspace already fills
the rest of the window, so the sesh gets the room.

After collapsing or expanding, by button or shortcut, the keyboard moves to the other button a frame later, found by
`data-list-collapse`, so a keyboard user can undo at once. It moves only when the keyboard was in the list
(`data-session-list`); the shortcut pressed in a terminal leaves the terminal its keyboard. Both buttons carry
`aria-expanded`.

### 5. Other ways in expand the list

`showPanel` (used by the search shortcut and by going to a pin) adds `collapsed: false` to its patch when the list is
collapsed, so anything that brings a panel into view expands the list first. Showing a sesh, next and previous sesh,
and notifications act on the store and the shown sesh, not the list, so they keep working while it is collapsed.

## Risks / Trade-offs

- Collapsed, nothing on screen shows which seshes are working or asking. Notifications and the tray cover that; the
  strip's count shows how many are open. Activity on the strip is left out of scope.
- Two buttons for two ways to make room: their tooltips say the difference, and the help text explains both.
