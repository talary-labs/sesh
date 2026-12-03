# Tasks

## 1. List logic

- [x] 1.1 `withoutOpen(entries, openSeshIds)` in `src/renderer/src/list/list-view.ts`. Verify: Vitest covers an open
      sesh dropped, a closed sesh and an outside conversation kept, and a folder whose only sesh is open giving no
      group after `groupByFolder`.
- [x] 1.2 Remove the Running filter's logic: `ListFilter.runningOnly`, the running branch of `filterGroups`,
      `FolderGroup.runningCount`, and `isRunning` if nothing else uses it; the store's `listFilter` default follows.
      Verify: `npm run typecheck`; Vitest for `list-view` and the store updated and passing.

## 2. Active section

- [x] 2.1 Move `StatusIcon` and `FLOATING_TEXT` out of `TabBar.tsx` into `components/SeshStatus.tsx`. Verify:
      `npm run typecheck`.
- [x] 2.2 `components/list/ActiveSeshes.tsx` and its CSS: vertical tablist "Open seshes", one entry per open sesh in
      open order with the tab's attributes, tooltip, status, names, floating mark, colour bar, float or dock and close
      buttons (shown on hover, focus and the shown entry), middle-click close, Up and Down arrows; heading "Active" with
      the count; the empty state text from design.md. Verify: `npm run typecheck`; `npm run lint`; E2E in 4.
- [x] 2.3 `Sidebar.tsx`: always draw the `aside` with `ActiveSeshes` first; draw `PinnedFolders`, `ListToolbar` and
      the groups only while not hidden; groups from `withoutOpen`; resize handle in both states. Move the hide and show
      button from `ListToolbar` to the Active heading, with "Show list" while hidden and Ctrl+Shift+B in the tooltip.
      Remove the Running toggle. `ListEmpty`: add `all-open`, drop `nothing-running`. Verify: `npm run typecheck`;
      `npm run lint`; E2E in 4; screenshots of the list shown and hidden.

## 3. Header

- [x] 3.1 `components/SeshHeader.tsx` and its CSS replace `TabBar.tsx` and `TabBar.module.css`: shown sesh's colour,
      status, names, floating mark, a free middle area, Float or Dock and Close with text and icon, then New sesh,
      Settings and Help; only the last three with no sesh shown; tooltips with shortcuts on every button. `App.tsx`
      passes the shown sesh. Verify: `npm run typecheck`; `npm run lint`; E2E in 4; screenshot with a docked, a
      floating and no sesh shown.
- [x] 3.2 Text: help dialog paragraphs on the Active section, the header and hiding the list; `ListEntryRow` open
      descriptions removed; ended note tooltip "Close this sesh"; next and previous sesh shortcut descriptions;
      `BELOW_TABS` to `BELOW_HEADER` in `placement.ts` and its test name. Verify: `npm test`; screenshot of the help
      dialog; `grep -ri "tab" src/renderer/src` shows no user-facing text about sesh tabs.

## 4. End-to-end tests

- [x] 4.1 `e2e/harness.ts`: `activeEntries()`, `activeEntry(id)`, `header()`, `headerCloseButton()`,
      `headerFloatButton()`; `seshEntry(id)` scoped to folder groups; `launchSesh` waits for the `aside`; `startSesh`
      counts Active entries. Rename `tab(`/`tabs()` calls in every spec file. Verify: `npm run typecheck` (includes
      the e2e project).
- [x] 4.2 `tabs.spec.ts` becomes `active-seshes.spec.ts` with the new tests listed in design.md. Verify:
      `npm run test:e2e` runs them and they pass.
- [x] 4.3 Hand changes in `sesh-list.spec.ts`, `pinned-folders.spec.ts`, `web-pages.spec.ts` and `floating.spec.ts`
      as listed in design.md, including the header float and dock test and the floating sesh clicked while the list
      is hidden. Verify: `npm run test:e2e` passes twice in a row.

## 5. Full check

- [x] 5.1 `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`, and screenshots in
      `docs/screenshots/active-seshes/`: three open seshes (one floating, one ended) with the list shown, the same with
      the list hidden, a search with the Active section unchanged, and no sesh open. Verify: all pass; screenshots
      saved.
- [x] 5.2 By hand on Windows: every scenario in this change's delta specs, ticked off, including Ctrl+Tab through a
      floating sesh and web windows stepping back when switching from an Active entry. Verify: each scenario holds.

## Workflow follow-up

- Owner review of the proposal, specs and design.md's open questions before implementing.
- After implementing and verifying, archive the change on its branch, squash merge into `main`, push, delete the
  branch.
