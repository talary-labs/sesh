# Tasks

Build on `main` after `do-not-disturb` has merged. Follow design.md; its decision numbers are given as (D1) to (D12).

Built on the branch. The host checks pass and the end-to-end tests pass in the sandbox. The owner tried the split and
approved the merge; task 11.5 stays open as the record of the hand check.

## 1. Check first

- [x] 1.1 Confirm `do-not-disturb` is on `main` and branch from it; `npm run typecheck` passes before any change
- [x] 1.2 Check, by reading, that Claude Code and the shells (PowerShell, Git Bash, cmd) bind none of
      Ctrl+Alt+Right, Ctrl+Alt+Left and Ctrl+Alt+Up. What was found is in design.md, "The pane keys" 

## 2. The split rules (shared, no UI)

- [x] 2.1 `src/shared/splits.ts`: the `Split` type, `MAX_PANES`, `rowsOf`, `splitOf`, `otherLayout`. Verify: unit
      tests for `rowsOf` with 2 to 6 panes in both layouts
- [x] 2.2 `joinSplit` (before, after, bottom; a target in no split; a target in a split; moving from another split;
      moving within the same split; refusing a seventh with the reason `'full'`). Verify: unit tests for each case
- [x] 2.3 `leaveSplit`, `swapPanes`, `withoutClosed`, `withShares` (clamped, each list summing to 1, reset to equal
      on join, leave, move and layout change; kept on swap). Verify: unit tests, including a split of two ending

## 3. Main process

- [x] 3.1 `src/main/splits/splits.ts`: the service holding the splits, with join, swap, leave, set layout, set
      shares, `restore`, and following the open seshes; emits `changed`. Verify: unit tests, including a closed sesh
      leaving its split and a split of one ending
- [x] 3.2 IPC: `splits:list`, `splits:changed`, `splits:join`, `splits:swap`, `splits:leave`, `splits:set-layout`,
      `splits:set-shares` in `src/shared/ipc.ts`, `validate.ts`, `handlers.ts` and the preload. Verify: `validate`
      unit tests reject unknown seshes, places, layouts, and shares of the wrong shape
- [x] 3.3 `SeshWindows`: `isLookingAt` true for every sesh of the shown split; `onShown` and a change of the shown
      split mark every sesh of it as looked at (D10). Verify: unit tests in `sesh-windows.test.ts`
- [x] 3.4 `WebWindows.switchTo` takes the seshes shown with the front one: no step back for them, their stepped-back
      windows restored, the front sesh's raised; `showOpen`, `isSteppedBack` and `showGroups` use the set (D9).
      Verify: unit tests for switching to a split, moving between panes, a sesh joining and a sesh leaving, with
      stepping back on and off
- [x] 3.5 `SeshWindows` calls `web.switchTo` again when the shown sesh's split changes. Verify: unit test
- [x] 3.6 Wire the service in `src/main/index.ts`. Verify: typecheck and the existing unit tests pass

## 4. Restore

- [x] 4.1 `Workspace.splits`, `SavedSplit`, and parsing in `workspace-store.ts` that drops bad splits and falls back
      to equal shares (D11). Verify: unit tests, including a file with no `splits` and a split of seven ids
- [x] 4.2 `WorkspaceKeeper` saves the splits on change and keeps saved ones while restoring. Verify: unit tests
- [x] 4.3 `restoreWorkspace` restores splits after the seshes; members not open are dropped; not called with
      restoring off. Verify: unit tests for six, two and one member coming back

## 5. Panes in the main window

- [x] 5.1 Store: `splits`, filled from main in `useMainProcessSync`; a selector for the shown split. Verify: store
      unit test
- [x] 5.2 `src/renderer/src/split/pane-rects.ts`: `paneRects` gives the rectangle of every pane and bar from the
      rows and shares; `MIN_PANE`; `drawnLayout` for a narrow container (D3, D4). Verify: unit tests for 2 to 6 panes
      in both layouts, with equal and unequal shares, and for the fallback width
- [x] 5.3 `SplitLayout.tsx`: wraps the list of `SeshView` in `App.tsx`, places the visible ones from `paneRects`,
      measures itself for the fallback; no `SeshView` is remounted when a split is made, changed or ended (D3).
      Verify: an e2e check that a terminal's text is still there after joining and leaving a split
- [x] 5.4 `PaneHeader.tsx` and the `pane` prop of `SeshView`: colour, activity or status icon, name, filled when the
      pane has the keyboard, the "Take out of split" button with its tooltip (D5). Verify: seen in the e2e of 9.1
- [x] 5.5 A click or focus in a pane makes its sesh the shown one (D3). Verify: e2e, typing goes to the clicked pane
- [x] 5.6 After a leave, the neighbour that is left is shown when the sesh taken out had the keyboard (D2). Verify:
      unit test on the action
- [x] 5.7 `SeshHeader`: the layout button while a split is shown, with text, icon and a tooltip naming the form for
      the number of panes; disabled with its reason while the narrow-window fallback is on; the Do not disturb,
      keep-awake, pin and close buttons act on the pane with the keyboard (D4, D5). Verify: e2e

## 6. Dragging

- [x] 6.1 `SESH_DRAG_TYPE`, `PANE_DRAG_TYPE`, `seshDrag` in the store, cleared on `dragend` at the document and when
      the dragged sesh closes; the `'drag'` reason for `holdActiveOrder` (D6). Verify: store unit tests
- [x] 6.2 Active entries are draggable; `activeDrop` says what a drop in Active does (join a group, leave a group,
      full, nothing); the group box and the "take out" line show it; a drop on a sesh on its own changes nothing
      (D6, D8). Verify: unit tests for `activeDrop`; e2e for into, between and out of groups
- [x] 6.3 `dropZones`: the zones for a sesh shown alone, for a shown split (halves of each pane and the bottom
      strip), for a full split, and for a pane drag (D6). Verify: unit tests for each case
- [x] 6.4 `DropZones.tsx`: draws the zones with their labels and the preview of where the pane lands; shown only
      during a sesh or pane drag; drops call join or swap and show the dropped sesh (D6). Verify: e2e, and a file
      drop on a terminal still pastes its path
- [x] 6.5 `PaneHeader` is draggable onto another pane to swap. Verify: e2e
- [x] 6.6 Menu items "Show beside the shown sesh", "Take out of split" and "Add to the split with <names>" on an
      Active entry, with a reason when disabled. Verify: unit test in `menu-items.test.ts`

## 7. Resizing

- [x] 7.1 `split/SplitResizeBar.tsx`: works across and down, with a tooltip, arrow keys and `role="separator"`
      (D7). `list/SplitBar.tsx` is left as it is: see "Where the build differs" in design.md. Verify: the list
      panels e2e still passes
- [x] 7.2 A guide line while dragging; shares applied and saved once on release; only the two sides of the bar
      change; double-click makes them equal; the least pane size; no bars during the fallback (D7). Verify: unit
      tests for the share maths; e2e that a terminal gets one new size per drag and its text fills the pane

## 8. Active section, shortcuts and help

- [x] 8.1 `activeRows` and `activeOrder`: a split is one block at the place of its most recent sesh; grouped by
      folder the splits come first and the folder groups hold the rest; a search narrows a block (D8). Verify: unit
      tests in `list-view.test.ts`
- [x] 8.2 The group: a line down the side of its entries, a split mark on each, the mark of the shown split, the group's
      name for screen readers; arrow keys pass through it (D8). Verify: e2e
- [x] 8.3 `next-pane` and `previous-pane` in `shortcuts.ts` and `useAppShortcuts.ts` (D12). Verify: unit test on
      `shortcutFor`; e2e
- [x] 8.4 `HelpDialog`: the "Split view" part. Verify: the help e2e check lists the two shortcuts

## 8b. Maximise one pane

- [x] 8b.1 `Split.maximised`, `withMaximised`, `maximisedFollows`, `shownWith` while maximised, kept or cleared on
      leave, join, layout and swap, read from a saved split (D13). Verify: unit tests in `splits.test.ts`
- [x] 8b.2 The service's `setMaximised` and `shown`, IPC `splits:set-maximised`, main follows the shown sesh, and
      only the maximised sesh is looked at and has its web windows in view (D13). Verify: unit tests
- [x] 8b.3 `SplitLayout` draws the shown sesh's pane over the whole area with no bars; `PaneHeader` has the Maximise
      button, the "Maximised, n of N" marker, Show all, and the double-click; the shortcut and the help (D13).
      Verify: e2e
- [x] 8b.4 The maximised sesh's mark in the Active group, and the tooltips of the hidden ones (D8, D13). Verify: e2e
- [x] 8b.5 E2E in `split-view.spec.ts`, with a picture: maximise by button, shortcut and double-click; the marker;
      Active moves the maximised pane; Show all brings back the sizes; after a restart it is still maximised.
      Verify: the test passes in the sandbox

## 9. End-to-end and screenshots

- [x] 9.1 `e2e/split-view.spec.ts`, part one, sharing set-up between tests so no test is over 10 s: a drop on each of
      the three zones of a sesh shown alone; from the menu; a drop on an Active row makes no split; before and after
      a pane; the bottom strip; a sesh moved within its split; click and shortcut move the keyboard; take out and
      close; the group in Active; into, between and out of groups in Active. Verify: `npm run test:e2e:sandbox -- e2e/split-view.spec.ts` passes
- [x] 9.2 The same file, part two, with one shared split of six built once: both layouts for 3, 4, 5 and 6 panes as
      seshes are taken out; a seventh refused with its message; the fallback to tiled in a narrow window and back;
      resize in a row and between the rows, double-click and the least size; swap by pane header. Verify: the spec
      passes in the sandbox and no test is over 10 s (the slowest, with seven seshes, takes about 7 s)
- [x] 9.3 In `e2e/web-pages.spec.ts`, `notifications.spec.ts` (which also checks the done icon) and
      `restore.spec.ts`: one test each for the split scenarios of their spec delta. Verify: those specs pass in the sandbox
- [x] 9.4 Screenshots saved by the e2e with `test.info().outputPath(...)`, so they land in the sandbox results and
      never in the repo: two columns, three tiled, five tiled, six tiled, six columns, the zones on a sesh alone,
      the zones on a split, the full message, the Active section with a group. Test data only. Verify: the files are
      in the run's results and show what their names say

## 10. Docs

- [x] 10.1 `docs/code-map.md`: a "Split view" row (`src/main/splits`, `src/renderer/src/split`,
      `src/shared/splits.ts`). `README.md` and `docs/vision.md` where they list what a sesh's window shows. Verify:
      read through
- [x] 10.2 `docs/ideas.md`: entry 51 says done in `split-view`, and names `split-view-float` as what is left. Verify:
      read through

- [x] 10.3 The release note `docs/release-notes/1.0.30/split-view.md` with its pictures from the end-to-end run, the
      index `docs/release-notes/README.md`, and the rule for release notes in `CLAUDE.md`. Verify: read through, and
      every picture opened

## 11. Verify

- [x] 11.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build` all pass
- [x] 11.2 Bug and security review of the change's diff, then a refactor and code-quality pass; findings fixed
- [x] 11.3 Full end-to-end run in the sandbox passes (`npm run test:e2e:sandbox`)
- [x] 11.4 `npm run test:e2e:timings` on that run: no new test over 10 s, none clearly slower
- [ ] 11.5 Hand check (owner), listed in `docs/handoff-windows.md`: make a split of six real seshes; resize and
      switch layouts while agents write; check that reading stays smooth and memory stays sane with six panes;
      narrow the window until the columns turn tiled; open web pages in two panes and move the keyboard between
      them; restart sesh and see the split come back

## Workflow follow-up

- Archive the change on the branch (`/opsx:archive`).
- Save the final full run as the new baseline (`npm run test:e2e:timings -- --save-baseline`) and commit it.
- Squash merge into `main`, push, delete the branch.
