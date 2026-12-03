## 1. Model

- [x] 1.1 Setting `notificationsThisSeshOnly`, off by default, validated with the other settings
- [x] 1.2 `notificationsFor` filter in shared notifications; unit tests
- [x] 1.3 Mark all done and Clear done take an optional sesh id through IPC to the history; unit tests

## 2. UI

- [x] 2.1 `Dialog` header actions slot
- [x] 2.2 Panel: the switch (lit, tooltip, disabled with no sesh shown), title naming the sesh, empty text, list and actions narrowed
- [x] 2.3 Notifications button count narrowed while the switch is on
- [x] 2.4 Help explains the switch

## 3. Check

- [x] 3.1 E2E: switch disabled with no sesh, narrowed list, title and count, actions on what is listed, kept after a restart
- [x] 3.2 Type check, lint, unit tests and build pass
- [x] 3.3 Bug, security and code-quality review of the diff
- [x] 3.4 Full e2e run in the sandbox passes; timings checked; screenshot in docs/screenshots/notifications-this-sesh
- [ ] 3.5 Hand check (owner): with two seshes, turn on This sesh only and see the list, title and count follow the shown sesh; restart and see it kept
