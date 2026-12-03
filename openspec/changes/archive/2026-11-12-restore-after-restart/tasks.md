# Tasks

## 1. Workspace record and saving

- [x] 1.1 Add `restoreOnStart` (default on) to settings, its parsing, and a "When sesh starts" checkbox with help text
      in the Settings dialog. Verify: settings unit tests cover the default and an old file without it.
- [x] 1.2 Add `fitOnScreen()` to placement: bounds not fully inside one work area move to the one they overlap most (or
      the primary) and shrink to fit. Verify: placement unit tests.
- [x] 1.3 Add `WorkspaceStore` (versioned `workspace.json`) with a strict parser that drops unreadable entries. Verify:
      unit tests for round trip, unreadable entries and a missing file.
- [x] 1.4 Add `WorkspaceKeeper`: builds the workspace from the open seshes, floating snapshot, web windows, shown sesh
      and conversation index; saves debounced (1 s); saves at once and stops when quitting begins. Emit `placed` from
      `FloatingWindows` and `moved` from `WebWindows`. Keep shell ids on terminal tabs. Verify: keeper unit tests with
      fake timers (debounce, kept stays true, ended vs problem, stop on quit).

## 2. Restoring seshes and terminal tabs

- [x] 2.1 `SeshManager`: stop clearing open flags in the constructor; add `restore(saved)` (order, colours, ended,
      folder not found or not reached, agent missing, runs elsewhere, conversation kept / gone / never kept, terminals
      with numbers and shells, shown tab) and `retry(seshId)` in place; `closeAll` path for `restoreOnStart` off.
      Verify: sesh-manager unit tests for each case.
- [x] 2.2 `ConversationStatus` `ended` gets `restored?: { problem?: string }`. The renderer shows a note in the
      conversation pane instead of a terminal for it (problem text and a "Try again" button, or "had ended before sesh
      restarted"), and floating is refused for that tab. Add `seshes:retry` and `seshes:shown` IPC. Verify: typecheck,
      and the end-to-end tests in group 4.
- [x] 2.3 Renderer asks `seshes:shown` before the list and shows that sesh. Verify: end-to-end test "after a reboot".

## 3. Restoring floating and web windows

- [x] 3.1 `FloatingWindows.restore()` takes terminal tabs too, skips conversations with no screen and fits places with
      `fitOnScreen()`. Remove `SeshWindows.onQuitting()`/`floatingState()`. Verify: floating-windows unit tests.
- [x] 3.2 `WebWindows.restore()`: take back open windows by handle and pid, reopen gone ones at the saved address and
      fitted bounds, list without opening when there is no control; drop windows of seshes not restored. Verify:
      web-windows unit tests with the fake Edge.
- [x] 3.3 Fake Edge persisted to `SESH_FAKE_EDGE_FILE`, set by the end-to-end harness. Verify: existing web-pages
      end-to-end tests still pass.
- [x] 3.4 Wire it in `index.ts`: restore (or close all when the setting is off), then floats, then web windows; start
      the keeper. Verify: the end-to-end tests in group 4.

## 4. End-to-end tests (`e2e/restore.spec.ts`)

- [x] 4.1 Quit and relaunch: order, shown sesh, conversation resumed with history; a closed sesh stays closed.
- [x] 4.2 Kill and relaunch (crash): a new sesh and a moved floating window come back; a replaced conversation resumes
      the second one; a sesh with no message comes back without a problem.
- [x] 4.3 Ended conversation comes back ended with no process; terminal tabs come back in order with the shown tab; a
      floating terminal tab floats again.
- [x] 4.4 Missing folder: the sesh says so with its path, the others restore; Try again after the folder is back
      resumes it. Conversation gone: says it cannot be resumed.
- [x] 4.5 Web windows: taken back when the fake Edge kept them (no new window); reopened at the saved place when the
      fake Edge was emptied; one closed while sesh was closed is reopened and the other taken back.
- [x] 4.6 Setting off: nothing restored, seshes in the list, web windows untouched; turned back on restores.
- [x] 4.7 Off-screen place: a floating window saved off every screen comes back fully visible.

## 5. Verify

- [ ] 5.1 `npm run typecheck`, `npm run lint`, `npx vitest run` and `npm run test:e2e` pass.
- [ ] 5.2 Hand check with the real Edge on Windows: windows still open are taken back with their tags; after a real
      reboot they reopen at their place (and note whether Edge's own session restore duplicates them).
- [ ] 5.3 Hand check a real reboot and a real monitor unplugged with the real Claude Code.

## Workflow follow-up

- Code quality review by a separate agent, then archive, squash merge into `main` and push (by the lead).
