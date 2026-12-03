## 1. Extension and protocol

- [x] 1.1 Protocol: `restore-group` from sesh; `restored` and `restore-failed` from the extension; parsing tests
- [x] 1.2 Extension: `sessions` permission; restore a group in a new unfocused window, recently closed tabs through the browser's restore, other tabs fresh; unit tests for the request parsing and the matching of recently closed tabs

## 2. sesh

- [x] 2.1 Saved groups keep their browser, window and tabs (address, title, order); workspace parsing tests
- [x] 2.2 `SeshGroups`: keep the latest tabs per group, list the groups to bring back (after a short wait for the browser's own restore, none for a sesh that has a group again), replace a restored group's key; unit tests
- [x] 2.3 `WebWindows`: windows opened through the extension wait for their group to come back instead of opening the old way, with the old way after a time limit; a restored group's window is owned and tagged; unit tests

## 3. UI

- [x] 3.1 Help and Settings say groups come back after a restart

## 4. Check

- [x] 4.1 E2E: the fake extension restores a group after a restart (the browser's own restore is covered by unit tests)
- [x] 4.2 Type check, lint, unit tests and build pass
- [x] 4.3 Bug, security and code-quality review of the diff
- [x] 4.4 Full e2e run in the sandbox passes; timings checked
- [ ] 4.5 Hand check (owner): reload the extension; open pages in a sesh, move on in one, close Edge and sesh, start both, see the group come back with the pages it was on
