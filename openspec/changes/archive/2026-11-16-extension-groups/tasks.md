## 1. Protocol and extension

- [x] 1.1 Protocol: `seshes`, `collapse-group`, `group-tab` from sesh; `move-tab`, `grouped`, `group-failed` from the extension; `collapsed` on groups; parsing tests
- [x] 1.2 Extension: report `collapsed`, handle `collapse-group` and `group-tab`, build the Move to sesh menu from `seshes`, send `move-tab`; `contextMenus` permission; unit tests for `requestOf` and the menu items

## 2. sesh

- [x] 2.1 `TabsServer`: send the seshes list on hello and on change, collapse a group, put a tab in a group with an answer and time-out, validate and emit `move`
- [x] 2.2 `SeshGroups.show` (expand own, then collapse other open seshes') and `groupIn`; unit tests
- [x] 2.3 `WebWindows`: collapse when the shown sesh changes, send the open seshes' list, move a tab to an open sesh; unit tests

## 3. UI

- [x] 3.1 Settings and Help explain collapsing and Move to sesh

## 4. Check

- [x] 4.1 E2E: the fake extension collapses and moves; a test for each
- [x] 4.2 Type check, lint, unit tests and build pass
- [x] 4.3 Bug, security and code-quality review of the diff
- [x] 4.4 Full e2e run in the sandbox passes; timings checked
- [ ] 4.5 Hand check (owner): reload the unpacked extension; switch seshes and see the other seshes' groups collapse; right-click a page, Move to sesh, and see it join that sesh's group and tab bar
