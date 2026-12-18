# Tasks

Built on the branch `change/split-view-float`, on top of `split-view`. Follow design.md; its decision numbers are
given as (D1) to (D10). The owner tried it and approved the merge; task 7.5 stays open as the record of the hand
check.

## 1. The floating windows of splits (main process)

- [x] 1.1 `FloatingWindows`: `open`, `closeWithoutDocking`, `setPlace`, `forget`, `placedKeys` and the `firstBounds`
      option, with `float`, `update` and `restore` using them (D2). Verify: the existing unit tests of the registry
      pass unchanged
- [x] 1.2 `FloatingSplits`: float, dock, list, the pane with the keyboard, `update`, `snapshot`, `restore` (D2).
      Verify: unit tests in `floating-splits.test.ts`
- [x] 1.3 `createFloatingSplitWindow` and `firstSplitBounds`; `FLOAT_SPLIT_PREFIX` and `FloatingSplit` in
      `src/shared/floating.ts` (D2). Verify: typecheck, and the window opens in the end-to-end test
- [x] 1.4 Splits keep their ids: `parseSplit` reads the id, `Splits.restore` gives a new one on a clash (D3). Verify:
      unit tests in `splits.test.ts`
- [x] 1.5 `Workspace.floatingSplits`, parsed in `workspace-store.ts`, saved by `WorkspaceKeeper`, restored after the
      splits by `restoreWorkspace` (D3). Verify: unit tests of the store and the keeper

## 2. Windows, looking and web windows

- [x] 2.1 `SeshWindows.bringForward` picks the split's floating window, sets its pane with the keyboard and tells
      that window; `onMainShown` (D6). Verify: unit tests in `sesh-windows.test.ts`
- [x] 2.2 `isLookingAt` for the seshes in view of a focused floating split; a floated split is no longer looked at
      through the main window (D6). Verify: unit tests
- [x] 2.3 The seshes in view in floating splits are always passed to the web windows as shown (D6). Verify: unit test
- [x] 2.4 `viewsChanged` on a change of the splits or the floating splits; `leavingSplit` for a floating split (D6).
      Verify: unit tests
- [x] 2.5 IPC `splits:float`, `splits:dock`, `splits:floating`, `splits:floating-changed`, `splits:set-drag`,
      `splits:drag`, with validation, and the wiring in `src/main/index.ts` (D8). Verify: `validate` unit test for
      the drag; typecheck

- [x] 2.6 Review fixes: a window's own move raises nothing; `mayChangeSplit` in the `splits:*` handlers; no
      'docked' event on `FloatingSplits` (D10). Verify: unit tests in `sesh-windows.test.ts` and
      `floating-splits.test.ts`

## 3. The floating window (UI)

- [x] 3.1 Store: `ownSplitId`, `floatingSplits`, `showableHere`, `inFloatingSplit`, `fitShown` after every change of
      seshes, splits and floating splits, `neighbourSesh` (D5). Verify: unit tests in `store.test.ts`
- [x] 3.2 `showSesh`, `showRequested`, `showRestored` and `showNeighbourSesh` show a sesh here only when this window
      can, and always ask main to bring it forward (D5). Verify: end-to-end, a click on a floating group's entry
- [x] 3.2b `seshes:shows`: a window's own move to a sesh is ignored by main when another window shows that sesh
      (D5). Verify: unit tests in `sesh-windows.test.ts` and `actions.test.ts`; end-to-end, the pane kept by a restart
- [x] 3.3 `SeshPanes` moved out of `App.tsx`; it mounts only the seshes this window can show, and the main window's
      note when every open sesh floats (D4, D5). Verify: end-to-end
- [x] 3.4 `FloatingSplitApp` and `main.tsx`: the bar with the names, the layout button and Dock back, the panes, the
      dialogs; `useMainProcessSync` without the main window's own messages (D4). Verify: end-to-end
- [x] 3.5 The drag is said to every window: `setSeshDrag`, `splits:set-drag`, `splits:drag` (D8). Verify: end-to-end,
      the zones show in a floating window and a drop there adds the sesh

## 4. Controls, Active and help

- [x] 4.1 `SplitFloatButton` in `SeshHeader`; the `float-split` shortcut; menu items "Float split" and "Dock split
      back" (D9). Verify: end-to-end for the button; typecheck for the rest
- [x] 4.2 Active: the floating group's mark and the mark and tooltip on each of its entries (D9). Verify: end-to-end
- [x] 4.3 `HelpDialog`: floating and docking a split, and the shortcut in the table. Verify: read through

## 5. End-to-end and pictures

- [x] 5.1 `e2e/split-helpers.ts`: the helpers of `split-view.spec.ts`, shared by both specs, taking the main window
      or a floating window's page. Verify: `split-view.spec.ts` still passes
- [x] 5.2 `e2e/split-view-float.spec.ts`: float from the top bar, what the main window and Active show, the floating
      window's bar, a click in Active, typing, layout, pane keys, Maximise, Dock back; two splits floating at once, a
      sesh dropped on one, a split left with one sesh; a restart at its place, closing the window, floating again.
      Verify: `npm run test:e2e:sandbox -- e2e/split-view-float.spec.ts` passes, each test under 10 s
- [x] 5.3 Pictures saved with `test.info().outputPath(...)`, made-up names only: a floating split, the main window
      beside it, two floating splits and the main window beside them (one picture per window), the drop zones in a
      floating window. Verify: opened and checked

## 6. Docs

- [x] 6.1 `docs/code-map.md`: the floating splits in the Floating windows and Split view rows. Verify: read through
- [x] 6.2 `docs/ideas.md`: the split entry names `split-view-float` as built on its branch. Verify: read through

- [x] 6.3 The release note `docs/release-notes/1.0.31/floating-splits.md` with its pictures from the end-to-end run,
      and the index entry. Verify: read through, and every picture opened

## 7. Verify

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build` all pass
- [x] 7.2 A read-through of the change's own diff for bugs and security, then for quality; findings fixed
- [x] 7.3 Full end-to-end run in the sandbox passes (`npm run test:e2e:sandbox`)
- [x] 7.4 `npm run test:e2e:timings` on that run: no new test over 10 s, none clearly slower
- [ ] 7.5 Hand check (owner): float two splits onto two screens while agents write; drag a sesh from Active onto a
      floating split's window with the mouse; move the keyboard between the windows; dock one by its button and one
      by closing it; restart and see both windows back at their places

## Workflow follow-up

- Archive the change on the branch (`/opsx:archive`).
- Save the final full run as the new baseline (`npm run test:e2e:timings -- --save-baseline`) and commit it.
- Squash merge into `main`, push, delete the branch.
