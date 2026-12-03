## 1. Search over every panel

- [x] 1.1 `filterOpenSeshes` and `entryCount` in `list-view`; unit tests
- [x] 1.2 The search box moves above the panels; the shortcut shows the list and focuses it; hidden list draws no box and narrows nothing
- [x] 1.3 Active narrowed by the search, flat and grouped by folder
- [x] 1.4 Match counts on every panel title and tab while searching; "no matches" line on Active and Pinned with Clear search; the Pinned search note removed
- [x] 1.5 Help dialog, tooltips and the box's hover text name the three panels

## 2. Timings

- [x] 2.1 `--save-baseline` leaves the baseline and history Prettier-clean

## 3. Verify

- [x] 3.1 End-to-end: Active narrowed, counts on panels stacked and as tabs, no-match lines, shortcut with Pinned as a tab, hidden list
- [x] 3.2 Typecheck, lint, unit tests, build, bug and quality review, the full end-to-end run in Windows Sandbox, timings
- [x] 3.3 Screenshots in `docs/screenshots/list-search/`
- [ ] 3.4 Hand check (owner): type a search with panels stacked and as tabs; read the counts and no-match lines; hide and show the list
