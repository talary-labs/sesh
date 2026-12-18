# Tasks

## 1. State and rules

- [x] 1.1 Shared types: a period, the durations, "is on", the time-left text, with unit tests
- [x] 1.2 Sesh record: `doNotDisturb` in place of `muted`, old records carried over, with unit tests
- [x] 1.3 The Do not disturb store and service: on, off, remembered choices, expiry timer, quiet mode carried over, with unit tests
- [x] 1.4 IPC channels, validation and preload for state, turning on and off, and the end event

## 2. What it holds back

- [x] 2.1 The notifier asks the service; unit tests updated
- [x] 2.2 The host gets end times and stops honouring a passed one; protocol and host unit tests
- [x] 2.3 Pages open in the background: extension field, minimised new window, held when not possible; unit tests
- [x] 2.4 Markdown files open without showing their tab; unit tests
- [x] 2.5 Background opens get a notification history entry of their own kind

## 3. When it ends

- [x] 3.1 The service collects the unread entries of the uncovered seshes and emits them; unit tests
- [x] 3.2 The "While Do not disturb was on" dialog, and one toast when sesh is not in front

## 4. UI

- [x] 4.1 The Do not disturb control with its drop-down and time left, in the head bar for all seshes and for the shown sesh
- [x] 4.2 Quiet mode removed from the Notifications panel and Settings; help and tooltips updated

## 5. Verify

- [x] 5.1 End-to-end spec `e2e/do-not-disturb.spec.ts`, and the notification, tray and floating specs updated
- [x] 5.2 Typecheck, lint, unit tests, build and prettier
- [x] 5.3 Bug and security review, then a code-quality pass
- [x] 5.4 Full end-to-end run in Windows Sandbox and the timings report
- [x] 5.5 `docs/code-map.md` updated
- [ ] 5.6 Hand check by the owner: share a screen, turn Do not disturb on, let an agent finish and open a page, with and without the extension
