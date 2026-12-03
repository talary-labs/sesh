## 1. Model

- [x] 1.1 `pinGroups`, `activeGroups` and `filterGroupEntries` in `list-view.ts`; `withoutOpen` goes (design 2 to 4).
      Verify: unit tests.
- [x] 1.2 Setting `groupActiveByFolder`, default off, validated and saved (design 4). Verify: unit tests.

## 2. UI

- [x] 2.1 `FolderHeader` split out of `FolderGroup`; four sections with `data-section` (design 1).
- [x] 2.2 Open rows in `ListEntryRow`: activity or status icon, colour stripe, open tooltip, click switches (design 5).
- [x] 2.3 Folders lists every sesh; a pinned folder's group there has no list and goes to its pin (design 2).
- [x] 2.4 Pinned as folder groups with reorder, drag, keys, unpin, missing and New sesh (design 3).
- [x] 2.5 Active grouping switch in the title bar and Settings; grouped Active with its own collapse keys (design 4).

## 3. End-to-end tests

- [x] 3.1 Harness `group` and `seshEntry` skip Active and Pinned; existing list, pin, hide and Active tests updated.
- [x] 3.2 Pins list their folder's seshes, New sesh on a pin, the pinned group under Folders goes to its pin.
- [x] 3.3 Open seshes stay in their folder groups with the open mark and activity; clicking one switches to it.
- [x] 3.4 Active grouped by folder: toggle, collapse apart from Folders, kept after a restart, set from Settings.

## 4. Finish

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and the end-to-end tests in Windows Sandbox.
- [x] 4.2 Review for bugs and security, then a quality pass on the diff; test times against main.
- [ ] 4.3 By hand: pin a folder and see its seshes under Pinned and only its header under Folders; group Active by
      folder and restart; watch a working sesh spin in Active, Pinned and Folders at once.
- [x] 4.4 Update `docs/ideas.md`, `docs/handoff-windows.md` and the README; screenshots if the harness makes it easy.
