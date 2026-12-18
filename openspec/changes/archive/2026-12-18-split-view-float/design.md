# Design

## Context

Built on `split-view` (see its design.md). What matters here:

- The splits live in the main process (`src/main/splits`). The UI store mirrors them, and "the shown sesh" of a window
  is also the pane with the keyboard. Every split action runs on that store: `showSesh`, the pane keys, Maximise, the
  layout button, the drop zones, the bars.
- `FloatingWindows` (`src/main/windows/floating-windows.ts`) keeps one floating window per tab: it opens it at its
  last place, records the place once the window stops moving, keeps windows on connected screens, saves and restores
  places, and treats a closed window as "docked". A floating tab's page is the same renderer with `?float=<tabId>`,
  and it syncs only the seshes and the settings.
- `SeshWindows` is the one place that brings a sesh forward, and answers "is the user looking at this sesh".
- The main window mounts a `SeshView` for every open sesh. A terminal is shown by one window at a time: a floating
  tab's place in the main window shows a notice instead.

## Goals / Non-Goals

**Goals:**

- A floating split's window runs the same code as the main window's split area, not a second copy of it.
- The place, screen and restore rules of floating windows are reused, not written again.
- Nothing changes for a sesh that is in no floating split.

**Non-Goals:**

- A session list or the main bar in the floating window.
- Moving a pane by dragging it from one window to another.

## Decisions

### 1. Words: Float and Dock back

The app already says "Float" and "Dock back" for a tab, in buttons, tooltips, the help and the specs. A split uses the
same two words ("Float split", "Dock back"), so there is one idea to learn. "Undock" would be a third word for the
same thing.

### 2. A second registry of floating windows, by split id

`FloatingWindows` gains what makes it usable for something other than a tab, and nothing tab-specific moves:
`open(key, title)` (which `float` now calls), `closeWithoutDocking(key)`, `setPlace(key, place)`, `forget(key)`,
`placedKeys()`, and an optional `firstBounds` for where a window with no last place opens.

`FloatingSplits` (`src/main/windows/floating-splits.ts`) owns a second `FloatingWindows` instance whose keys are split
ids and whose `createWindow` opens `?float=split:<splitId>` (`createFloatingSplitWindow`). It adds what a split needs:

- `float(splitId, shownSeshId?)`, `dock(splitId)`, `list()`: the floating splits, each with the sesh whose pane has
  the keyboard in its window (`FloatingSplit` in `src/shared/floating.ts`).
- `shownOf` / `setShown`: the pane with the keyboard per floating split. It is kept here, not in a window, so main
  can answer "looked at" and bring the right pane forward, and so it survives a restart.
- `update()`: follows the splits. A split that ended has its window closed without docking, and a window is renamed
  when its seshes change (`Split: shop-api, docs-site · sesh`).
- `snapshot()` / `restore()`: `SavedSplitFloat` (`splitId`, `bounds`, `maximised`, `floating`, `shownSeshId`).

Alternative considered: a base class under `FloatingWindows` and `FloatingSplits`. Composition needed five small
public methods and left the tested tab logic where it is. Alternative considered: one registry with mixed keys. The
tab registry's `update` and `restore` are about tabs, and would have to learn to skip split keys.

The same `float` query key is used, with the value prefix `split:`, so everything that tells a floating window from
the main one by that key (the end-to-end harness among it) keeps working.

### 3. Splits keep their ids across a restart

A saved split now keeps its id (`parseSplit` reads it, `Splits.restore` gives a new one only on a clash). The floating
places are saved by split id in `Workspace.floatingSplits`, beside `floating` for tabs. `restoreWorkspace` restores the
splits, then the floating splits. A split saved before this change has no id and gets one, with no place to find.

Alternative considered: save the place inside the split. The registry already saves places by key, with "floats now
or only has a place", and a second shape for the same thing would need its own rules.

### 4. The floating window is the main window's split area with another shell

`main.tsx` reads `?float=split:<id>` and renders `FloatingSplitApp`, after setting `ownSplitId` in the store. That
component uses the same store, `useMainProcessSync`, `useAppShortcuts` and `Dialogs` as `App`, and draws:

- a bar: the split's sesh names, `SplitLayoutSwitch`, and "Dock back";
- `SeshPanes`, the part of `App` that draws the `SeshView`s inside `SplitLayout`, moved out of `App.tsx` so both
  shells use it.

So the pane headers, bars, drop zones, Maximise, the layout button, the tab bars, web tabs, bookmarks and the agent's
requests are the same components in both windows, fed by the same sync. `useMainProcessSync` leaves out, in a floating
window, what sesh says to the user once: notices, the close question, the update notice, the Do not disturb summary,
and the restored shown sesh.

Alternative considered: grow `FloatingApp` (the tab window) to draw panes. It syncs two things by hand; a split needs
about twelve, and would drift from the main window.

### 5. Which window shows a sesh

One rule in the store, `showableHere(state, seshId)`: a split's floating window shows that split's seshes; the main
window shows every sesh that is in no floating split.

- `SeshPanes` mounts only the seshes its window can show, so a terminal is never shown by two windows. Floating and
  docking a split therefore remounts its seshes' views once, as floating a tab does; the screens are kept by main.
- `fitShown` runs after the seshes, the splits or the floating splits change: when the window can no longer show its
  shown sesh, it shows another it can (the first in Active's order for the main window), or none. With none, the main
  window shows a short note that every open sesh floats.
- A floating window picks its first shown sesh only once main has said which pane has the keyboard, so the pane kept
  across a restart is not replaced by the first pane.
- A window that moves to a sesh by itself (after a close, a float, or at start) says so with `seshes:shows`, not with
  `seshes:focus`. Main acts on it only when the sender is the window that shows that sesh. Without this, the main
  window's first pick at start, made before it knew which splits float, took the keyboard pane of a restored floating
  split.
- `showSesh` shows the sesh here when this window can, and in every case asks main to bring it forward. So a click on
  a floating group's entry in Active, Ctrl+Tab onto a floating sesh, or a notification click, lead to the right window
  and leave the main window as it is.

### 6. Bringing forward, looking, and web windows in the main process

`SeshWindows.bringForward(seshId)` picks the window in this order: the floating window of the sesh's shown tab, the
floating window of its split, the main window. For a split's window it sets that split's pane with the keyboard and
sends `seshes:show-requested` to that window, which is how the window's store follows.

- `isLookingAt`: true for the seshes in view (`shownWith`, so only the maximised pane while one is) of whichever
  window has the keyboard: the main window, or a floating split's window that is focused and not minimised. A sesh
  whose split has floated since the main window showed it is not "shown by the main window" any more.
- Web windows: the seshes in view in every floating split are always passed to `WebWindows.switchTo` as shown with
  the front sesh, so they never step back. A sesh shown by the main window still steps back when a floating window's
  sesh comes forward, as it does today when a floating tab comes forward.
- `viewsChanged()` replaces `shownSplitChanged()`: it runs when the splits or the floating splits change, marks what
  is now looked at, and has the web windows follow.
- `leavingSplit` moves the keyboard to a pane that stays in the window that shows the split, be it the main window or
  a floating one. It does nothing when a floating split is about to end.
- `onMainShown` is separate from `onShown`, so the "shown sesh" saved for the main window is never a sesh of a
  floating split.
- Do not disturb: nothing new. A floating split's window comes forward only through `bringForward`, and the callers
  that act for the agent already hold back during Do not disturb.

### 7. Docking, and a split that ends

- "Dock back", the shortcut and closing the window all close the window. Nothing else happens in main: the split
  simply no longer floats. The main window's store runs `fitShown`, which changes
  nothing unless the main window showed no sesh.
- This differs from docking a tab, which shows the tab in the main window. A tab docks into the sesh the user was
  working in; a split docks into a main window that is showing something else on purpose.
- A split left with one sesh is deleted by the split rules of `split-view`. `FloatingSplits.update()` then closes its
  window without docking, and the remaining sesh is an ordinary sesh the main window can show.

### 8. Dragging onto another window

An HTML5 drag crosses sesh's windows by itself, and a drop zone in a floating window gets `dragover` and `drop`. What
does not cross is the knowledge of which sesh is dragged, which the zones need before the drop to label themselves. So
`setSeshDrag` in `split-actions.ts` sets the store and calls `splits:set-drag`, and main sends `splits:drag` to every
window. Each store then holds the same `seshDrag`, and each `SplitLayout` draws its zones. The drop itself runs in the
window it happens in: `splits:join`, then `showSesh`, which brings that window forward.

### 9. The controls

- Main window: `SplitFloatButton` ("Float split", icon and text) in `SeshHeader`, after the layout button, shown while
  a split is shown.
- Floating window: "Dock back" in its bar.
- Shortcut `float-split`, Ctrl+Alt+Down: floats the shown split from the main window, docks from a floating window.
  It sits with Ctrl+Alt+Left, Right and Up of `split-view`, and has the same open point about Linux desktops.
- Active entry menu: "Float split" or "Dock split back" for a sesh in a split.
- Active: the group has `data-floating` (its line at the side is two thin lines in place of the full one; a dashed
  line read as a stack of blocks) and each entry of it the floating mark, with
  "Its split floats in a window of its own: click to bring that window forward" in the tooltip.
- Help: a few sentences in the split paragraph, and the shortcut in the table.

### 10. Review fixes

- **No raise for a window's own move.** `seshes:shows` brings nothing in front of anything (`bringForward` with
  `raise: false`): what is shown and the web windows follow, and a split that just floated in front of the main
  window stays in front, whichever of the two reports first.
- **Who may change which split.** `SeshWindows.mayChangeSplit(sender, splitId, { fromActive })`, checked in every
  `splits:*` handler that changes something: a floating split's window may change its own split only; the main window
  may change every docked split, and a floating one only for what the Active section offers (add a sesh, take one
  out, float, dock).
- **No 'docked' event.** `FloatingSplits` no longer emits one: docking a split needs nothing but the 'changed' that
  follows.

## Risks / Trade-offs

- [Views remount on float and dock] Each terminal view reconnects once and redraws from the screen main keeps. → The
  same as floating a tab today. Checked in the end-to-end test: what was typed before is there after docking.
- [Two windows acting on one split] Both stores send split actions to main, which is the one owner, so they cannot
  disagree for longer than a message takes.
- [A stale drag in another window] If the source window never reports the drag's end, zones would stay drawn in a
  floating window. → Every window clears on `dragend` and `drop` at its document, and the clear is sent to all.
- [Cross-window drags cannot be driven by the test tool] → The end-to-end test announces the drag as the source
  window does, checks the zones in the floating window, and sends the drop events to a zone there. A real cross-window
  drag is in the owner's hand check.
- [Many windows drawing terminals] Each floating split draws up to six terminals with their own WebGL contexts, on top
  of the main window's. → The controller falls back to the DOM renderer when a context is not there. Hand check with
  two floating splits.
- [The main window raised over a new floating window] → A window's own move raises nothing (decision 10).

## Open Questions

- Whether docking a split should show it in the main window, as docking a tab does. Assumed: no, the main window
  keeps what it shows. It is put to the owner.
