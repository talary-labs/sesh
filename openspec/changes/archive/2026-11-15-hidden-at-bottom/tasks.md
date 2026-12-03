## 1. Model

- [x] 1.1 `hiddenExpanded` and `hiddenSize` in the list layout, checked by `listLayoutPatch` and brought into range by
      `ListLayoutStore`; a file without them loads collapsed with the default share (design 1). Verify: unit tests.
- [x] 1.2 `splitPart` for the share of a split with least heights (design 3). Verify: unit tests.

## 2. UI

- [x] 2.1 `SplitBar` with pointer and arrow keys; `PanelResizeBar` uses it (design 3). Verify: the panel bar tests
      still pass.
- [x] 2.2 `FoldersSplit`: the Hidden title always at the bottom of Folders, collapsed or expanded, the two parts
      scrolling on their own, the bar between them, saved on release (design 2).
- [x] 2.3 The count follows the search; empty states in Hidden and in the folder groups, with the Show hidden buttons
      (design 4).

## 3. End-to-end tests

- [x] 3.1 Update the hiding tests for the collapsed Hidden section.
- [x] 3.2 Title in view without scrolling below many folders, Enter expands, bar by keys and by drag, kept after a
      restart, click collapses.
- [x] 3.3 Search counts hidden matches and "Show hidden matches" expands Hidden.
- [x] 3.4 Folders as a tab shows the title at its bottom; the hidden list does not draw it.

## 4. Finish

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build`, and the end-to-end tests in Windows
      Sandbox.
- [x] 4.2 Review the diff for bugs and quality, fix, check again.
- [x] 4.3 Screenshots of Hidden collapsed and expanded in `docs/screenshots/hidden-at-bottom/`.
- [x] 4.4 Update `docs/handoff-windows.md`.
- [ ] 4.5 By hand: with many folders, see the Hidden title without scrolling; expand it, drag the bar both ways with the
      mouse and restart; search for something only hidden and use "Show hidden matches"; make Folders a tab and check
      the title is at its bottom.
