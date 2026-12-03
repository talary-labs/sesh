## 1. Host in app mode

- [x] 1.1 The host entry runs in Electron app mode (hardware acceleration off, own Chromium folder, `sesh.app` id) and still in Node mode; the app starts it without `ELECTRON_RUN_AS_NODE`
- [x] 1.2 Protocol 2: `seshes`, `usage`, `command`, `missed`, `tray` (test only), `stopped` on exit; parse functions and unit tests
- [x] 1.3 Memory per process tree on Windows and Linux, polled every 5 s only while needed; unit tests for the pure parts

## 2. Host follows seshes while the app is away

- [x] 2.1 `HostSeshes`: sesh data from the app, watchers from the end of each events file only while no app is connected, activity and attention as in the app; unit tests
- [x] 2.2 Notifications through `Notifier` with an in-memory history taken by the app with `missed`; click shows sesh or starts the app with `--show-sesh`; unit tests

## 3. Tray

- [x] 3.1 `trayModel`: header, seshes with activity mark, title, folder and memory, update item, Open, Stop all, Quit; Linux order; dot; unit tests
- [x] 3.2 `ElectronTray` and a fake tray for tests (`SESH_FAKE_TRAY=1`); Open, Stop this sesh, Stop all, Quit (asks while an agent works), Restart sesh host
- [x] 3.3 Activity marks in one shared place, keyed by the shown activity

## 4. App

- [x] 4.1 Sends `seshes` on connect and on every change; takes `usage` into the open seshes; takes `missed` into the history
- [x] 4.2 Close question with Remember, setting "When sesh closes with seshes running" with help text; stop path
- [x] 4.3 `command show`, `--show-sesh` at start and from a second start; `command quit`; `command restart-host` and `--restart-host`
- [x] 4.4 A sesh stopped from the tray shows as stopped with Try again
- [x] 4.5 Update note with "Restart sesh host"
- [x] 4.6 Memory in the Active row's tooltip, and an orange label above 2 GB

## 5. Verify

- [x] 5.1 Typecheck, lint, unit tests, build
- [x] 5.2 Bug and security review of the diff; refactor and code-quality pass
- [x] 5.3 End-to-end: close question (keep and remember, stop and resume); tray lists a sesh with activity and memory, Stop this sesh from the tray; a notification while sesh is closed, then in the panel once
- [x] 5.4 Targeted sandbox runs, one full run, timings against the baseline, save the baseline
- [ ] 5.5 Hand check on Windows (owner): the icon by the clock with a working and a waiting sesh, its menu, memory numbers against Task Manager, a toast while sesh is closed and its click, the close question, Quit while an agent works

## 6. Review fixes

- [x] 6.1 The host starts through the app's own entry with `--sesh-host`, before the single-instance lock, so a packaged build starts it too
- [x] 6.2 `--show-sesh=<id>`, taken only when the id is well formed; unit tests
- [x] 6.3 Showing a sesh sesh does not know raises the main window instead of failing
- [x] 6.4 The host follows each events file from where the app stopped reading, sent once more as the app quits; unit tests
- [x] 6.5 No host is started to describe the seshes once sesh lets go of it; unit test
- [x] 6.6 The tray is shown again only when it changed, and a new menu waits while one is open; unit test
- [x] 6.7 Memory on Linux uses the system's page size; unit test
- [x] 6.8 Quit from the tray with sesh open: the seshes come back resumed with no problem shown; unit and end-to-end tests
- [x] 6.9 Targeted sandbox runs, one full run, timings, save the baseline
