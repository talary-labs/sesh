# Tasks

## 1. Pins in the main process

- [x] 1.1 Shared `Pin` and `AddPinResult` types; pure `addPin`, `removePin` and `movePin` compared by folder key. Verify: Vitest covers adding at the end, already pinned under another spelling (Windows and Linux paths), removing, and moving to the top, the end and out of range.
- [x] 1.2 `PinStore` saving `pinned-folders.json` through `StoreFile`, with a lenient read of bad entries. Verify: Vitest round trip keeps the order across a reload, drops bad and repeated entries, and does not overwrite a file from a newer sesh.
- [x] 1.3 `PinnedFolders` with the 5 second missing check (async, never overlapping, `changed` only on a real change, a new pin checked at once). Verify: Vitest with a stand-in check and fake timers marks a folder missing and clears it when it returns.
- [x] 1.4 IPC channels `pins:list`, `pins:pick-folder`, `pins:add`, `pins:remove`, `pins:move` and the `pins:changed` event, with input validation, the preload API, and wiring in `index.ts` (checks stop on quit). Verify: `npm run typecheck`; Vitest covers the move index validation.

## 2. Pins in the renderer

- [x] 2.1 Store and sync for pins and the pin notice; actions `startFromPin`, `pinFolder`, `pickAndPin`, `pickPinAndStart`, `unpinFolder` and `movePin`; `launch()` choosing the dialog for a problem. Verify: Vitest for the actions (missing pin dialog on a folder that cannot be opened, already pinned pointed out, cancel adds nothing, failures become notices).
- [x] 2.2 Pure `pinnedKeys` and `pinKeyAction`. Verify: Vitest.
- [x] 2.3 `PinnedFolders` section with header, Pin menu, empty hint and `PinRow` (name, path on hover, move up, move down, unpin, keyboard keys, drag and drop, missing look), placed above the search box. Verify: E2E in 3.1 and the screenshot.
- [x] 2.4 Pin toggle on folder groups, always shown when pinned. Verify: E2E in 3.1.
- [x] 2.5 `MissingPinDialog` with Keep pin and Unpin; help paragraph on pins. Verify: E2E in 3.1; help read through.

## 3. End-to-end checks

- [x] 3.1 E2E `pinned-folders.spec.ts` covering the spec's scenarios: empty hint, pin from a group, pin from the menu and cancel, pin and start, already pinned, each click starts a new sesh, pins kept while searching and filtering, reorder by buttons, keyboard and drag, unpin keeping the seshes, missing pin and its return, unpin from the missing pin dialog, pins and order kept after a restart. Verify: `npm run test:e2e` passes twice in a row.
- [x] 3.2 Full check: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and a screenshot of the sidebar with several pins above the list. Verify: all pass; screenshot saved.

## 4. Code review follow-up

- [x] 4.1 Missing check per folder: one check per folder at a time, each answer applied as it comes, a check slower than 10 seconds marks its folder missing, a new pin checked through the same path, and a failed start in a pinned folder marks it missing at once. Verify: Vitest in `pinned-folders.test.ts` (hung folder not delaying another, slow limit, `markMissing`).
- [x] 4.2 Dragged pins found by folder key at the drop. Verify: E2E drag in `pinned-folders.spec.ts`.
- [x] 4.3 `SESH_PIN_CHECK_MS` for the end-to-end tests, and pin paths matched without regular expressions and escaped in selectors. Verify: the missing pin E2E runs in about 3 seconds.
- [x] 4.4 One folder picker at a time across sesh (`pickFolderOnce`) and one failure reporter (`ask`) in `actions.ts`. Verify: Vitest in `pin-actions.test.ts`.
- [x] 4.5 Help dialog key table for a focused pin; `listHighlight` in place of the pin notice, its timer in the store. Verify: Vitest; help read through.
- [x] 4.6 `extraFolders` removed; one return shape in `pin-list`; `VersionedStore` behind `PinStore` and `ListLayoutStore`. Verify: Vitest for `VersionedStore`, `PinStore` and `ListLayoutStore`.
- [x] 4.7 Pin menu closes back to the Pin button; Keep pin has the keyboard in the missing pin dialog; the highlight scrolls only when it changes; design.md matches the code. Verify: E2E checks the focus; design read through.

## Workflow follow-up

- Owner review, a manual check on Windows (a pin on a drive letter and on a network share that is disconnected), archive the change on its branch, squash merge into `main`, push, delete the branch.
