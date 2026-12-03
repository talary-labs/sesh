# Design

## Context

See proposal.md for why. The owner asked for this change to be built without waiting for review, with every decision
made by the implementer and written here.

What exists today:

- `SeshStore` (`seshes.json`) already keeps an `open` flag on every sesh record. `SeshManager` cleared every flag on
  start ("bringing seshes back is a later change") and `shutdown()` leaves them set on quit, so after any stop the flags
  say which seshes were open. The order of the Active section is the order seshes were opened (`SeshManager.open`, a
  `Map`); there is no reordering.
- Terminal tabs (`<seshId>/t<n>`), the shown tab and the conversation status live only in `SeshManager`'s memory.
- `FloatingWindows` has `snapshot()` and `restore()`, written for this change, but `restore()` only took conversation
  tabs. `SeshWindows.onQuitting()` kept a snapshot from before the windows closed.
- The renderer decides which sesh is shown and reports it through `seshes:focus` (`SeshWindows.bringForward`).
- `WebWindows` knows each web window's Edge handle and process id, its address and its sesh, all in memory.
- `VersionedStore` keeps one value in a versioned JSON file, written atomically.
- Quitting can be slow: node-pty kill on Windows starts a console-list agent per terminal, and one quit hung 30 s.

## Goals / Non-Goals

**Goals:** everything in the spec; saving that does not depend on a graceful quit; tests for every scenario that can run
without the real Edge or a real reboot.

**Non-Goals:** keeping terminals or conversations alive across a restart; a "restore which seshes?" prompt; restoring
web windows on systems where sesh cannot see the browser's windows.

## Decisions

### 1. One workspace file, saved as things change

A new `WorkspaceStore` (a `VersionedStore`, `workspace.json`, version 1) holds:

```ts
{
  shownSeshId?: string
  seshes: [{ id, conversationId, kept, ended, shownTab: 'conversation' | number, terminals: [{ number, shellId }] }]
  floating: [{ tabId, bounds, maximised, floating }]
  web: [{ id, seshId, address, title?, handle?: string, pid?: number, bounds? }]
}
```

A `WorkspaceKeeper` builds this from the live services and saves it one second after the last change (debounced). It
listens to the sesh manager, floating windows (opening, closing and a new `placed` event once a move settles), web
windows (list changes and a new `moved` event), the shown sesh and the conversation index. As quitting begins it saves
once at once and then stops listening, so the conversations ending during quit are not recorded as ended by the user.
While restoring runs, it saves what is back so far followed by what the starting workspace held that is not back yet
(and the starting shown sesh), so a quit or crash in the middle loses nothing and a reopened web window is kept the
moment it opens.
`VersionedStore.set` skips the write when nothing changed, so frequent triggers cost little.

Why: a crash, power cut or a quit that hangs still finds a file at most about 1.5 s old (the 0.5 s place delay plus the
1 s debounce). Alternatives: saving only on quit (fails the crash and hung quit cases); saving on every event without a
debounce (many writes while dragging a window); putting everything into `seshes.json` (mixes the long-lived record of
every sesh with short-lived window state, and would bump its version).

### 2. Which seshes come back: the record's `open` flag, in the workspace's order

The seshes to restore are the records with `open: true`. They come back in the workspace file's order, then any other
open record (one opened in the second before a crash, or after updating from a version without the file) in record
order. A sesh in the workspace whose record is no longer open was closed: it stays closed.

Why: the record's flag is saved at once when a sesh opens or closes, so it is the most current truth for "was it open";
the workspace adds order and detail. Alternative: workspace only (a crash in the debounce window would lose a just
opened sesh or bring back a just closed one).

### 3. Restoring a sesh: `SeshManager.restore()`

`restore(saved)` first checks, in parallel, which conversations the agent still keeps, then opens the seshes one by one
in order, so the Active order is the saved order and colours are handed out the same way as reopening (`colourOnReopen`).
For each sesh:

- **Ended** (`ended: true`): opened with status `ended` and `restored: {}`, no process. The conversation tab shows a
  note instead of a terminal, and cannot float. Its terminal tabs are not restored: the user had finished.
- **Folder** missing: `restored.problem` says "cannot be found" when the folder's drive or share root exists, and
  "cannot be reached" when it does not (a disconnected network or removable drive).
- **Agent** not found, or the conversation runs in a Claude Code outside sesh: a problem with that message.
- **Conversation**: kept by the agent: resumed. Not kept and `kept` was true when saved: problem "cannot be resumed".
  Not kept and never kept (no message was ever sent): started afresh under the same id, as `reopen` does. `kept` is read
  from the conversation index when saving and stays true for that conversation once true, so a transcript the index has
  not caught up with yet does not reset it.
- **Terminals**: each restored with its number (so its tab id, and its floating place, match) and its shell id through
  `pickShell`, which falls back to the default shell when that kind is gone. A shell that fails to start is left out.
  `nextTerminalNumber` continues after the highest number. The shown tab is restored when it still exists.

A problem sesh is open with status `ended`, `unexpected: true`, `restored: { problem }`. Using `ended` keeps every
existing rule right without new branches: it does not count as running, closing it asks nothing, the list shows it as
ended. It is saved with `ended: false`, so the next start tries again. When its conversation id has changed since, `kept`
is saved false, so a new conversation is never reported as gone.

**Try again** (`seshes:retry`) runs the same restore for one problem sesh in place: `Map.set` on an existing key keeps
its position in the Active order.

Alternatives: a third status `unavailable` (touches every `status.state` switch for no visible gain); dropping problem
seshes (the spec forbids it).

### 4. Shown sesh

`SeshWindows` gets an `onShown` callback, called from `bringForward`, which the keeper records. A new invoke
`seshes:shown` returns the restored shown sesh. The renderer asks it before it asks for the list, so the answer arrives
first and the first list keeps it shown instead of picking the first sesh. The renderer then reports it as usual, which
brings that sesh's web windows forward. The answer waits until restoring is done, so the renderer applies it only when
the user has not chosen a sesh to show in the meantime.

### 5. Floating windows

`FloatingWindows.restore()` now takes every tab of the open seshes, conversation or terminal, except a conversation with
no screen (ended or problem when restored). Places are fitted with a new `fitOnScreen()`: unlike `keepOnScreen()`, which
only moves a window whose centre is off every screen, it moves and shrinks bounds that are not fully inside one work
area. Used only when restoring, so a window the user dragged across two screens is not moved while sesh runs.
The saved states of a sesh that came back with a problem wait, and are saved again as they were, until trying again
restores the sesh; then they are applied. `SeshWindows.onQuitting()` and its quit snapshot are removed: the keeper's save as quitting begins replaces it.

### 6. Web windows: take back by handle, else reopen

`WebWindows.restore(saved)` runs in the open queue, after the seshes are restored:

- With control (Windows) and a saved handle that Edge still lists as one of its windows with the same process id, and
  that no other web window has taken: taken back with its saved id and address, watched, tagged and its title read
  again. Nothing is opened. Edge's process id changes on every Edge
  start, so a handle reused by another window after a reboot is not mistaken for it.
- With control and the window gone: Edge opens the saved address with `--new-window` as for a new page, keeping the
  saved id, and the new window is placed at the saved bounds fitted with `fitOnScreen()`. Edge may restore its own
  last session in the same moment, so after the first new window appears sesh waits one more poll and takes the new
  window titled after the address's site, else the one with the keyboard, else the top one (this also applies to
  opening a page).
- Without control (Linux): listed again in the sesh's panel without opening anything, since sesh cannot tell whether it
  is still open.

The saved bounds are read with `placement()` when saving. A window the user moves triggers a save through the `moved`
event. A closed sesh's windows still open in Edge are taken back too (untagged, as before the restart), so reopening
that sesh from the list still finds them; its windows that are gone are dropped, not reopened.

Alternative: matching windows by title (titles change with the page and are not unique).

### 7. Fake Edge that outlives sesh, for the end-to-end tests

The in-memory `FakeEdgeWindowControl` dies with sesh, but the real Edge does not. With `SESH_FAKE_EDGE_FILE`, the fake
loads its windows from that file and writes them after every change. The harness sets it to a file in the test's
folder. A test simulates a reboot by deleting the file, and the user closing a window in Edge while sesh was closed by
editing it. The end-to-end harness finds sesh's main window by its session list, since a restored floating window can open first.

### 8. Setting

`restoreOnStart` (default on) in Settings, under a "When sesh starts" field with a short explanation. When off, every
open record is marked closed on start (as before this change), nothing is restored, web windows are left alone, and
the keeper keeps saving, so turning it back on works from the next start.

### 9. Startup order

The services start as today. Restoring runs after IPC is registered, without waiting for the window to load. The
renderer gets the restored seshes through `seshes:changed` as they open. Until the first sesh is restored the empty
state may show for a moment; that is accepted over holding the window back while conversations are checked.

## Risks / Trade-offs

- [A crash right after a change loses it] → at most about 1.5 s, by the debounce; the record flags save at once.
- [Two Claude Code processes on one conversation if an agent outlived a crash] → the existing "runs elsewhere" check
  turns it into a problem the user can retry once the other one ends.
- [Edge restores its own last session after a reboot, so a reopened page shows twice] → accepted; the user's Edge
  setting decides. Noted for the owner's hand check.
- [Many seshes resume at once, each starting Claude Code] → started one after another in one task, which takes a moment
  each; acceptable for the handful of seshes the owner keeps open.
- [Handle reuse] → handle plus process id must both match, as everywhere else in `WebWindows`.

## Migration Plan

No migration. Without `workspace.json` (first start after updating), the open records come back in record order with
no terminals, floats or web windows. Rollback: an older sesh ignores `workspace.json` and clears the open flags.
