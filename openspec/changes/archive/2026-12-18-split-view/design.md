# Design

## Context

What the code does today, as far as it shapes the split:

- `App.tsx` draws one `SeshHeader` (the bar at the top) and, in `<main>`, one `SeshView` for every open sesh. All stay
  mounted so each terminal keeps its screen; all but the shown one have `display: none`. The store holds one
  `shownSeshId`.
- The UI tells the main process which sesh is shown (`seshes.focus` → `SeshWindows.bringForward`). Main keeps that id
  in three places: `SeshWindows.shownSeshId` (for `isLookingAt`), `WebWindows.shownSeshId` (for `switchTo`, stepping
  back, and `showOpen`) and `WorkspaceKeeper.shown` (for restore).
- The Active section has **no drag at all** today, so no reordering either. Its order follows activity and holds
  still while the pointer or the keyboard is in it (`heldActiveOrder`). Dragging exists only for pins
  (`PIN_DRAG_TYPE` in `list/pins.ts`) and list panels. The owner's "change order still works" therefore means: a drop
  inside Active does what it does today, which is nothing. This change adds no reordering.
- `TerminalController` fits its terminal to its container with a `ResizeObserver` and sends every new size to the
  terminal's process at once, with no delay. A container of size zero is skipped.
- Floating windows show one tab (`?float=<tabId>`, `FloatingApp`). They sync only the seshes and the settings.
- The change `do-not-disturb` merges first. It replaces the mute button in `SeshHeader` with a per-sesh Do not disturb
  control and adds one for all seshes at the right. Both stay in the top bar.

## Goals / Non-Goals

**Goals:**

- A split is cheap for someone who never uses one: no new code path runs for a sesh that is in no split.
- Entering and leaving a split never remounts a `SeshView`, so no terminal reconnects or flickers.
- One place owns the split state, and the three "shown sesh" users in main read it from there.
- The pane layout and the drop zones are components that a floating window can reuse later (`split-view-float`).

**Non-Goals:**

- A floating split, reordering Active by drag (see the proposal).
- A general tree of nested splits as editors have. An ordered list of panes and two layouts cover the request and
  keep the model flat.

## Decisions

### 1. The split state lives in the main process

A new service `src/main/splits/splits.ts` owns every split. The UI store mirrors it (`splits`, filled by
`splits:changed`, like `webWindows`).

```ts
// src/shared/splits.ts
const MAX_PANES = 6
type SplitLayout = 'columns' | 'tiled'
interface Split {
  id: string
  /** Pane order: left to right, the top row first. 2 to 6 sesh ids. */
  seshIds: string[]
  layout: SplitLayout
  /** Shares of the height per row, summing to 1. One row in 'columns', two in 'tiled'. */
  rowShares: number[]
  /** Per row, the shares of the width of its panes, summing to 1. */
  columnShares: number[][]
}
```

Why main: restore, `isLookingAt` and `switchTo` are in main and all need to know which seshes are on screen. A floating
split window later needs the same state in a second renderer. Alternative considered: keep it in the UI store and
report "shown sesh ids" to main. That makes the renderer the owner of data main must save, and breaks with two windows.

The rules are pure functions in `src/shared/splits.ts`, unit tested without Electron, and used by the service:

- `rowsOf(count, layout)`: how many panes each row holds. `'columns'`: `[count]`. `'tiled'`:
  `[ceil(count / 2), floor(count / 2)]`, so 2 → 1+1, 3 → 2+1, 4 → 2+2, 5 → 3+2, 6 → 3+3.
- `joinSplit(splits, seshId, targetSeshId, place)` with `place` `'before' | 'after' | 'bottom'`.
  - The sesh leaves its old split first (a split left with one sesh is deleted). When the old split is the target's
    split, this is a move within it.
  - Target in no split: `'before'` and `'after'` make `'columns'` of two; `'bottom'` makes `'tiled'` of two (two rows).
  - Target in a split: `'before'` and `'after'` insert next to the target and keep the layout; `'bottom'` appends the
    sesh last and sets `'tiled'`.
  - A split that already holds `MAX_PANES` other seshes refuses: the splits come back unchanged with the reason
    `'full'`.
- `leaveSplit(splits, seshId)`: the order and the layout stay; a split left with one sesh is deleted.
- `swapPanes(splits, seshId, otherSeshId)`: the two ids change places; shares stay with the places.
- `otherLayout(layout)`, `withShares(split, rowShares, columnShares)` (each list clamped to a least share and made to
  sum to 1), `withoutClosed(splits, openIds)`, `splitOf(splits, seshId)`.
- Shares are reset to equal, in the shape `rowsOf` gives, on every join, leave, move and layout change.

Why two rows at most, and not a grid the user draws: two layouts keep one button enough, and every count from 2 to 6
has one obvious tiled form. Alternative considered: rows of two (5 → 2+2+1, 6 → 2+2+2). Three rows make each terminal
too short on a laptop screen; a wide pane with few lines is worse for an agent's output than a narrow one with many.

IPC (contract in `src/shared/ipc.ts`, inputs checked in `validate.ts`): `splits:list`, event `splits:changed`,
`splits:join(seshId, targetSeshId, place)` returning the reason when refused, `splits:swap(seshId, otherSeshId)`,
`splits:leave(seshId)`, `splits:set-layout(splitId, layout)`, `splits:set-shares(splitId, rowShares, columnShares)`.
The service follows `seshes` changes and drops closed seshes with `withoutClosed`.

### 2. "Shown" stays one sesh id; the split is derived

`shownSeshId` keeps its meaning and gains one: it is the pane with the keyboard. The window shows
`splitOf(splits, shownSeshId)?.seshIds ?? [shownSeshId]`. Nothing else is stored.

This keeps every existing path working unchanged: `showSesh`, Ctrl+Tab, the top bar, `close-sesh`, `new-terminal`,
"this sesh only" in the notification history, `showRequested`, restore of the shown sesh. Clicking an Active entry of
a split member calls `showSesh` as today and so shows the split with that pane holding the keyboard.

Alternative considered: a separate "focused pane" per split. It would need a second source of truth and rules for when
the two disagree. Not needed.

After a join the UI calls `showSesh(droppedSeshId, { focus: true })`. After a leave: when the sesh taken out was the
shown one, the UI shows the neighbour that is left (`showSesh(neighbour, { focus: true })`); otherwise nothing.
`shownAfterChange` in the store already picks a neighbour when the shown sesh closes; since split members are adjacent
in the flat Active order that neighbour is usually a pane of the same split, and no extra rule is added.

### 3. Panes are placed by position, without moving any `SeshView`

`<main>` keeps its flat, keyed list of `SeshView`. A new component `src/renderer/src/split/SplitLayout.tsx` wraps
that list:

- With no split shown it renders exactly what `<main>` renders today (one visible view, the rest hidden).
- With a split shown, the container is `position: relative`, and each visible `SeshView` is placed with
  `position: absolute` and `left`, `top`, `width`, `height` in percent. The others stay `display: none`. The resize
  bars are extra children placed the same way.
- The rectangles come from one pure function in `src/renderer/src/split/pane-rects.ts`:
  `paneRects(rowsOf(count, layout), rowShares, columnShares) → { panes: Rect[]; bars: Bar[] }`, unit tested for every
  count from 2 to 6 in both layouts. A CSS grid cannot be used because the two rows of a tiled split have their own
  column widths (three over two).
- `SeshView` gains an optional `pane` prop (`{ hasKeyboard, onTakeOut, splitNames }`). With it, it renders
  `PaneHeader` above `SeshTabs`. Without it, it renders as today.

Because React keeps each keyed `SeshView` where it is, a terminal never detaches when a split is made or ended.
Alternative considered: a component that renders rows and panes as nested children. Moving a `SeshView` under a new
parent remounts it, and every `TerminalView` in it would reconnect and redraw.

`SplitLayout` takes the seshes, the split and the shown id as props and reads nothing window-specific, so a floating
split window can mount it later.

`takesKeyboard` stays `sesh.id === shownSeshId && !dialogOpen`. A pane takes the keyboard on `focusin` and
`pointerdown` (capture) inside its `SeshView`: when its sesh is not the shown one, it calls
`showSesh(sesh.id, { focus: false })`. `focus: false` because the click itself already puts the keyboard in the
terminal; main still brings that sesh's web windows forward.

### 4. Least sizes and small windows

- A pane's least size is 300 px wide and 160 px high (`MIN_PANE` in `pane-rects.ts`). Check the width against the
  narrowest usable `SeshTabs` during the build and adjust once.
- `SplitLayout` measures its own size (`ResizeObserver`) and derives the layout it draws:
  `drawnLayout = layout === 'columns' && width < count * MIN_PANE.width ? 'tiled' : layout`. The split's saved
  `layout` is not changed, so the columns come back when the window is wide enough. While the fallback is on, equal
  shares are drawn for the tiled form (the saved shares have the columns shape) and the layout button is disabled
  with the tooltip "The window is too narrow for N columns".
- When even the tiled form cannot give every pane its least size, the shares are drawn as they are and panes go below
  the least size. Nothing is hidden and no join is refused for lack of room; the limit of six is the only refusal.
- The main window's own least size is not changed.
- With six columns on a 1920 px screen and the session list open, the fallback is on. That is intended: six columns
  need a wide or a second screen, or the list collapsed.

Alternative considered: refuse columns outright, or scroll the split sideways. Refusing makes the button fail for a
reason that changes with the window; scrolling hides panes, which defeats seeing them together.

### 5. The pane header and the top bar

`PaneHeader` (`src/renderer/src/split/PaneHeader.tsx`), one line, about 24 px:

- the sesh's colour, its activity or status icon (the same components the Active entry uses), its name;
- filled with `--sesh-colour` when its pane has the keyboard, plain with a colour dot otherwise
  (`data-has-keyboard`), which is the "which pane has the keyboard" signal;
- one icon button, "Take out of split", with a tooltip (icon only: space is tight, as CLAUDE.md allows);
- draggable (decision 6), with the tooltip "Drag onto another pane to swap them".

The pane header has no mute, Do not disturb, keep-awake, pin or close button. Those stay in `SeshHeader`, which keeps
naming and acting on `shownSeshId`, now the pane with the keyboard. So the `do-not-disturb` controls keep their home
and nothing is duplicated per pane, which matters with six panes. `SeshHeader` gains one button while a split is
shown, between the sesh's buttons and New sesh: the layout switch. It shows, with text and icon, the layout the split is in
("Columns" or "Tiled"); its tooltip says what a click gives, such as "Tiled layout: the 5 panes show as three over
two. Click for Columns: five columns". The first build named the layout it switched to, which read as the state. `split-view-float` will add "Float split" beside it.

### 6. Drag and drop

HTML5 drag and drop, as pins use, with its own types so pins, list panels and terminals ignore them and they ignore
theirs: `SESH_DRAG_TYPE` (`application/x-sesh-sesh`) for an Active entry and `PANE_DRAG_TYPE`
(`application/x-sesh-pane`) for a pane header. The store gets `seshDrag: { seshId; from: 'active' | 'pane' } | null`,
set on `dragstart` and cleared on `dragend` (also on the document, as `PinnedFolders` does for rows removed mid-drag).

- **Sources:** an Active entry's button (`draggable`), and a `PaneHeader`.
- **Targets:** the shown area (below), and the Active section for groups only:
  - A split's group box accepts `SESH_DRAG_TYPE`: the box is marked (`data-drop="join"` or `"full"`) with the label
    "Add to this split" or "A split holds 6 seshes at most". Drop calls `splits:join(dragged, lastMember, 'after')`.
    A drop on the dragged sesh's own group does nothing.
  - The Active entries container accepts the drag outside every group box when the dragged sesh is in a split: it
    shows a dashed line at the end of the list with "Drop here to take out of the split". Drop calls `splits:leave`.
  - An entry of a sesh in no split accepts the drag: it gets a dashed outline and the text "Split with this sesh".
  - A sesh in no split dragged over the gaps of the list gets no mark and cannot be dropped there.
  - What a position means is one pure function, `activeDrop(splits, draggedId, overSplitId | null)`, unit tested.
- **The overlay.** While `seshDrag` is set, `SplitLayout` draws `DropZones.tsx` above the panes. It exists only during
  such a drag, so file drops on terminals are untouched. Its zones come from a pure function
  `dropZones(shownIds, rects, drag) → Zone[]`, unit tested:
  - From Active, a sesh shown alone, another sesh dragged: left 30%, right 30% and bottom 30% of the area, labelled
    "Put <name> at the left", "Put <name> at the right", "Put <name> below", with the dragged sesh's name.
  - From Active, a split shown, room left or the dragged sesh already in it: on each pane a left half ("Before
    <name>") and a right half ("After <name>"), and a strip along the bottom 20% of the whole area ("Across the
    bottom"). The halves next to the dragged sesh's own pane that would change nothing are left out.
  - From Active, the shown split holds six others: one message across the area, "A split holds 6 seshes at most", no
    drop (`dropEffect = 'none'`).
  - From a pane header: one zone per other pane, labelled "Swap places".
  - The dragged sesh is the shown sesh, alone: no overlay.
  - The zone under the pointer is highlighted and shows, as a tinted rectangle, where the new pane will be.
- **Drop:** `splits:join(dragged, targetSeshId, place)` or `splits:swap`, then `showSesh(dragged, { focus: true })`.
- **Holding the order:** `holdActiveOrder` gains a third reason, `'drag'`, set for the length of the drag, because
  pointer events stop during an HTML5 drag and the pointer hold could let go.
- **Without dragging:** `menu-items.ts` gets two items for an Active sesh: "Show beside the shown sesh" (a join
  `'after'` the shown sesh; disabled with a reason when it is the shown sesh, already in the shown split, or the split
  is full), "Take out of split", and one "Add to the split with <names>" per other split (disabled when full).

A drop on a sesh on its own in Active makes a split of the two (`'split'` from `activeDrop`, a join `'after'` that
sesh), as the owner first asked. So a row is never the place to take a sesh out: that is the dashed line at the end
of the list, and the gaps of the list.

Alternative considered: pointer-event dragging with a custom ghost. More control, but pins and panels already use
HTML5 drag, Playwright's `dragTo` drives it in the existing tests, and HTML5 drags cross windows, which
`split-view-float` needs.

### 7. Resizing and terminal sizes

A bar is `SplitResizeBar.tsx`, modelled on `list/SplitBar.tsx` (pointer capture on the window, arrow keys,
`role="separator"`), made to work for both directions; move the shared part of the two into one hook rather than
copying it. There is one bar between each two neighbours in a row, and one between the two rows.

- A bar changes only the two sides it parts: two neighbour panes, or the two rows.
- **Sizes apply when the drag ends.** During the drag only a guide line moves. On release the UI sets the shares in
  the store and calls `splits:set-shares`. The layout changes once, each terminal's `ResizeObserver` fits once, and
  each terminal process gets one new size. Why not live: every pixel of a live drag would resize up to six terminal
  processes, and Claude Code redraws its whole screen on each resize. Arrow keys apply a step at once.
- **Double-click** sets equal shares for the two sides of that bar.
- **Least size:** the guide stops where a pane on either side would go below `MIN_PANE`. For the bar between the rows
  that is the height. When a side is already below it (a very small window), the bar does not move.
- **Shares, not pixels,** so a window resize keeps the proportions with no code.
- Bars are not drawn while the narrow-window fallback of decision 4 is on, as the shares drawn are not the saved ones.
- Hidden panes still have size zero and are skipped by `fitToContainer`, as today. A pane fits when it becomes visible.
- `SeshTabs` already folds tabs by its own measured width, so a narrow pane folds more tabs. Check this in the e2e.

### 8. Active section

The groups in Active are drawn from the same `splits` state as the panes; nothing about them is stored apart.

- `activeRows(seshes, entries, splits, grouped, held)` in `list/list-view.ts` returns the Active section as blocks:
  `{ kind: 'sesh' } | { kind: 'split'; split; seshes } | { kind: 'folder'; group }`. `activeOrder` flattens it, so the
  next-sesh shortcuts and the arrow keys follow what is drawn.
  - Flat: every split is one block at the place of its most recent member, members in pane order.
  - Grouped by folder: the split blocks first, most recent first, then the folder groups made of the seshes in no
    split. A folder with no such sesh has no group. Split blocks do not collapse.
  - A search narrows a split block to its matching members; a block with none is not drawn.
- The group in `ActiveSeshes.tsx` is a wrapper (`role="group"`, `aria-label` "Split of A, B and C"): a faint band
  behind its rows with a 6 px line down its left side, a 2 px gap before each row's own coloured strip, and a small gap above and below, in the accent colour for the
  shown split, and no heading row. The first build had the line alone; in the pictures two groups next to each other
  could not be told apart, so the band and the gap were added. Each entry in it shows a small
  split icon after its name, with "In a split with ..." in its tooltip; the maximised one shows the maximise icon in
  the accent colour instead. The entries stay `role="tab"` buttons of the usual height, so the arrow keys and the tab
  stop work as before.
- **Why a band with a line and not a box with a heading:** the owner left the look open. A heading adds a row per
  split and a border box adds lines to a list that is otherwise flat; a band says "these belong together" with no
  extra row, and its line matches the coloured strip each entry already has at its left.
- While a sesh is dragged over a group, the group gets a dashed outline and a tint, and one line of text appears in
  it ("Add to this split", or why not). While a sesh of a split is dragged, a dashed "Drop here to take it out of the
  split" line shows at the end of the list.
- The row with `shown` styling stays the single shown sesh (the pane with the keyboard).
- The entry's tooltip gains "Drag onto the shown sesh to split, or onto a split here to add it".

Alternative considered: a mark on each row and a line at the side, with seshes left in their folder groups. The owner
asked for a visible group with indentation, and a box is also a clear drop target.

### 9. Web windows

`WebWindows` replaces `shownSeshId` with the shown set plus the front sesh:
`switchTo(seshId, below?, shownWith: string[] = [])`.

- Step back: every open sesh's windows except those of `seshId` and `shownWith`.
- Raise: the windows of `seshId`, as today. Windows of `shownWith` seshes that were stepped back are restored without
  being raised above the front sesh's.
- The early return "already shown" stays for the same sesh with the same set. Moving between panes is a different
  front sesh with the same set: no step back, raise the new front sesh's windows, remember the stacking of the one
  left.
- `showOpen` and `isSteppedBack` test membership of the shown set.
- Tab groups (`showGroups`): the groups of every sesh in the set are expanded, the rest collapsed.

`SeshWindows.bringForward` passes `shownWith` from the splits service. When `splits:changed` alters the split of the
sesh the main window shows, `SeshWindows` calls `web.switchTo` again with the new set, so a sesh joining comes into
view and one leaving steps back.

Departure from the first guess ("the pane with the keyboard is the shown sesh for web windows"): with stepping back
on, that would minimise the other panes' browser windows on every click between panes. The pages of everything on
screen stay in view instead, and only the front order follows the keyboard. With six panes this can mean many browser
windows in view; the tab groups and the setting to step back are the user's tools for that.

### 10. Looking at a sesh

`SeshWindows.isLookingAt(seshId)`: the main window is focused, not minimised, and `seshId` is `shownSeshId` or in its
split. The floating-window rule is unchanged. `onShown` calls `lookedAt` for every sesh of the shown split, and so does
the re-evaluation on `splits:changed`. The notifier and `sesh-manager` call `isLookingAt` as today and need no change.

Effect: a pane that finishes while the window is active raises no toast, adds no history entry and shows no done
icon. This matches "you can see it". Alternative considered: only the keyboard pane counts for the done icon, so a
finished pane keeps a mark until clicked. It was left out because it makes "looked at" mean two things. The owner
agreed.

### 11. Restore

`Workspace` gains `splits?: SavedSplit[]` (`seshIds`, `layout`, `rowShares`, `columnShares`; the id is made anew).
Optional, so the store's version stays 1 and old files load. `parseWorkspace` drops a split with fewer than two or
more than six ids or an unknown layout; shares of the wrong shape or that are not numbers fall back to equal.

- `WorkspaceKeeper` gets `splits()` in its options, saves on `splits:changed`, and `withRest` keeps saved splits whose
  seshes are not back yet while restoring.
- `restoreWorkspace` calls `splits.restore(saved.splits, seshes.list())` after the seshes are back: members that are
  not open are dropped (shares then reset to equal), a split left with one is dropped. A sesh restored without its
  conversation is open, so it stays in its pane and shows `RestoredNote`.
- The pane with the keyboard needs nothing new: it is the restored `shownSeshId`.
- With restoring off, `splits.restore` is not called. Seshes still running reconnect, on their own.

### 12. Shortcuts and help

`shortcuts.ts` gains `next-pane` (Ctrl+Alt+Right) and `previous-pane` (Ctrl+Alt+Left), beside the tab shortcuts
Ctrl+Alt+PageDown and PageUp. They call `showSesh` on the next or previous id in the shown split's `seshIds`, with
`focus: false`, and do nothing with no split. Before settling the keys, check that Claude Code and the common shells
bind neither (word movement is Ctrl+Arrow or Alt+Arrow, not both); if either does, use F6 and Shift+F6.

`HelpDialog` gets a short "Split view" part: make one (drag from Active onto the shown sesh, the zones, the menu), the
two layouts and the button, six at most, the bars and double-click, swap, take out, and the two shortcuts (which the
shortcut table lists by itself).

## Risks / Trade-offs

- [HTML5 drag over an xterm canvas] The terminal listens for `dragover` and `drop` for files. → The overlay sits above
  the panes for the length of a sesh drag and takes the events; the terminal's handlers already ignore drags that
  carry no files. Covered by an e2e check that a file drop still pastes.
- [The Active order moving during a drag] → The `'drag'` hold. Unit test on the store.
- [Stale drag state] A row removed mid-drag never fires `dragend`. → Clear on the document's `dragend` and when the
  dragged sesh closes, as pins do.
- [Six terminals drawing at once] Every `SeshView` is mounted today, so memory does not grow, but up to six WebGL
  canvases now draw at the same time, and browsers limit the number of live WebGL contexts (about 16). Seshes with
  several terminal tabs already hold one context per tab. → The controller already falls back to the DOM renderer when
  WebGL is not there; check in the hand check that six busy panes stay smooth, and note the frame time.
- [Six panes are small] Claude Code's screen is hard to read under about 60 columns. → The least pane size and the
  fallback to tiled. Three over three on a laptop screen is still tight; that is the user's choice.
- [Web windows flapping] Raising browser windows on every pane change could flicker. → They are raised below sesh's
  window, and only when the front sesh changes. If it annoys in use, the fallback is to raise on switching to the
  split only.
- [`do-not-disturb` merges first] `SeshHeader.tsx`, `App.tsx`, `store.ts`, `ipc.ts` and `HelpDialog.tsx` are touched by
  both. → Build on main after that merge. The spec deltas do not touch the requirement that change modifies
  ("A header names the shown sesh"); the layout button is specified in `sesh-split-view` instead.
- [Done icon never seen in a split] Accepted by the owner, see decision 10.

### 13. Maximise one pane

`Split.maximised?: string` holds the sesh whose pane fills the split, in the main process with the rest of the split,
so it is saved with it and the "in view" rules can use it.

- `withMaximised(splits, seshId, on)` sets or clears it and touches nothing else, so the layout and the shares are
  exactly what they were when every pane shows again.
- **It follows the shown sesh.** `maximisedFollows(splits, seshId)` runs in main each time a sesh is brought forward:
  when that sesh's split is maximised, the sesh becomes the maximised one. So a click in Active, the pane shortcuts,
  Ctrl+Tab and a click on a notification all work with no rule of their own. The UI draws the shown sesh maximised
  whenever its split has `maximised` set, without waiting for main to move it.
- A sesh that joins clears it (the user should see what they added). A leave or a layout change keeps it while the
  maximised sesh is still in the split.
- **In view:** `shownWith` returns the shown sesh alone while its split is maximised. So hidden panes are not looked
  at (they notify and keep their done icon), and their web windows step back, as for any sesh not in view. Both come
  back with Show all, through the same `splits:changed` path as a join or a leave.
- UI: the pane header has an icon button "Maximise" (tooltip with the shortcut); maximised, it shows "Maximised, 2 of
  3" and a "Show all" button with text, as that is the way back and must be easy to find. A double-click on the
  header toggles. The header is not draggable while maximised, as there is no other pane to drop it on. No bars are
  drawn. The drop zones are those of a sesh shown alone.
- Shortcut: `maximise-pane`, Ctrl+Alt+Up, a toggle, beside Ctrl+Alt+Left and Right for the panes.
- IPC: `splits:set-maximised(seshId, maximised)`.
- The word is "Maximise", not "Zoom" or "Focus": zoom is the text size, and focus is the pane with the keyboard.

## Where the build differs

- **Who moves the window when a sesh leaves (decision 2).** When the sesh that leaves its split is the one the main
  window shows, the main process moves the window to a pane that stays, with the keyboard, before the split changes.
  The UI does not do it, because from the splits alone it cannot tell which of two seshes left a split of two, and
  because the web windows would step back and come forward again in between. When the shown sesh closes, the UI picks
  a pane that is left: the main process sends the open seshes before it takes the closed one out of its split.
- **Two drag types (decision 6).** The Active section accepts a pane dragged by its header too, so a pane can be
  dragged out to Active to take it out of the split.
- **Zones on a sesh shown alone (decision 6).** The left and right zones take the top 70% of the area and the bottom
  zone the full width below them. The middle is no zone: a drop there does nothing.
- **The resize bars (decision 7).** `SplitResizeBar` is its own small component. It does not share a hook with
  `list/SplitBar.tsx`: that bar resizes live and measures its parts, this one moves alone and applies once, and what
  they share came to a few lines. `list/SplitBar.tsx` is unchanged.
- **Menu items can be disabled.** The list menu had no disabled items. An item can now be shown as not usable, with
  the reason as its tooltip.
- **A drop on a sesh in Active (decision 6).** It makes a split of the two, as the owner chose after the first
  build. The first plan had it do nothing.

- **Review fixes.** (1) The maximised sesh leaving: every pane shows again before the window moves to a pane that
  stays, so the maximise cannot follow that move (`Splits.leave`). (2) A split with one pane maximised offers no drop
  zone: it says "Show all panes to add a sesh", or that it is full, counting the hidden panes. (3) The menu tests
  "already in the shown split" against every pane of the split, hidden ones too. (4) A bar's drag ends with the
  handler of the split as it is then, a bar taken away mid-drag drops its drag, and sizes that no longer fit the
  split's shape are ignored (`sharesFit`). (5) Only sesh's main window may change the splits (`SeshWindows.isMain`,
  checked in every `splits:*` handler that changes something).

### The pane keys

Ctrl+Alt+Right and Ctrl+Alt+Left move between panes, and Ctrl+Alt+Up maximises. Checked by reading, not by trying
each program:

- sesh's own shortcuts (`shortcuts.ts`): no clash. Ctrl+Alt is used only with PageUp and PageDown, for tabs.
- The terminal (`TerminalController`, `clipboard-keys.ts`): takes Ctrl+C, Ctrl+V and their Shift forms only.
- The shells, by their documented default keys: PSReadLine binds Ctrl+Left and Ctrl+Right (a word back and on) and
  Ctrl+Alt+? (show the keys), and no arrow with Ctrl+Alt. Bash's readline binds Alt+B and Alt+F, and Ctrl+Left and
  Ctrl+Right in most set-ups, and no arrow with Ctrl+Alt. cmd binds none.
- Claude Code: its documented keys use Ctrl with a letter, Shift+Tab, Esc, and Alt (Option) with a letter. None is
  known to use Ctrl+Alt with an arrow. This was read from memory of its documentation, not checked against the
  current pages, so it is the least sure of the four.
- Outside sesh's reach: on some Linux desktops (GNOME among them) the system takes Ctrl+Alt with the arrow keys to
  switch workspaces, so sesh would never see them there. Windows has no such default; old Intel display drivers used
  Ctrl+Alt with the arrows to turn the screen, when that hotkey was switched on. Since sesh must run on Linux too,
  this is put to the owner: keep these keys, or move to F6, Shift+F6 and F11-like keys that no desktop takes.

## Left out of this change

- **`split-view-float`.** Outline: `FloatingWindows` gains windows keyed by split (`?float-split=<id>`), with place,
  snapshot and restore as for tabs. A `FloatingSplitApp` mounts `SplitLayout` and `DropZones` and needs the full sync
  the main window has (web windows, bookmarks, agent requests, splits). The main window does not mount the terminals
  of a floating split's seshes and shows the next sesh. `isLookingAt` is true for every sesh of a focused floating
  split. `bringForward` raises the split's window for any of its seshes. Closing the window docks the split. A tab of
  a pane can still float alone; its pane shows the floating notice wherever the pane is. A sesh dragged from Active in
  the main window is dropped on the floating window: the drag's type crosses windows by itself, but `seshDrag` is per
  window, so main must tell every window that a drag is on (or the overlay must show from `dragenter` alone).
- **Reordering Active by dragging.** Not asked for as such, and it meets the order by activity. Its own idea.

## Decided with the owner

- Every sesh in view counts as seen: a pane that finishes while the window is active shows no done icon and raises
  no notification (decision 10).
- The keys for the next and previous pane are Ctrl+Alt+Right and Ctrl+Alt+Left, with F6 and Shift+F6 if the check in
  decision 12 finds a clash.
- The split in a window of its own, `split-view-float`, is the next change after this one.
- Active gets no reordering by dragging. The only drag inside Active moves a sesh into or out of a group.
- A split is a visible group in Active, and it sorts by its sesh with the newest activity.
