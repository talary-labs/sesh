## 1. Moments and previews

- [x] 1.1 `SeshManager` emits `attention` for done, failed, question, permission and unexpected end, once per transition, and none while shutting down; unit tests
- [x] 1.2 Preview text: cleaning and cutting, the last assistant record of a transcript for each kind, `last_assistant_message` and `Notification` message fallbacks; unit tests

## 2. History, mute and quiet mode

- [x] 2.1 `NotificationHistory`: add, cap at 200, read by entry and by sesh, done, all done, clear done, kept across restarts; unit tests
- [x] 2.2 `muted` on the sesh record, kept by the sesh store, changed through IPC
- [x] 2.3 Quiet mode setting with its help text in Settings

## 3. Desktop notifications

- [x] 3.1 `Notifier`: skips the sesh the user looks at, adds to the history, toasts unless muted or quiet, click goes to the sesh and marks read; unit tests
- [x] 3.2 Electron toasts with sesh's icon, kept referenced until clicked or closed; in-memory toasts and test IPC under `SESH_FAKE_NOTIFICATIONS=1`
- [x] 3.3 AppUserModelID `sesh.app` set at start, and the owner's Start menu shortcut given the same id when it lacks it

## 4. Panel and UI

- [x] 4.1 Notifications button with unread count and `Ctrl+Shift+N`; panel listing entries with go, Done, Mark all done, Clear done, Quiet mode and an empty state
- [x] 4.2 Mute switch for the shown sesh in the top bar, with tooltip

## 5. Verify

- [x] 5.1 End-to-end: a finished turn in another sesh is notified with its preview, the panel lists it with the unread count, clicking goes there; mute and quiet mode stop the toast but keep the entry; done and clear done survive a restart
- [x] 5.2 Typecheck, lint, unit tests, build, and the full end-to-end run in Windows Sandbox
- [ ] 5.3 Hand check on Windows with the real Claude Code (owner): toasts show with sesh's name and icon, the preview reads well for a finished turn, a question and a permission, and a click brings the sesh forward
