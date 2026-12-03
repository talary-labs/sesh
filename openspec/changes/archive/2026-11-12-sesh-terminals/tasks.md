## 1. Terminals by tab

- [x] 1.1 `TerminalHost`, the terminal IPC and preload take a tab id; the conversation's tab id is the sesh id. Verify:
      existing unit tests pass, new test with two terminals in one sesh.
- [x] 1.2 Start a shell terminal for a sesh (decision 2) and keep each open sesh's tabs and shown tab in `SeshManager`.
      A shell that exits closes its tab. Verify: unit tests.
- [x] 1.3 Busy check for a terminal (decision 6). Verify: unit test with a fake process list.

## 2. Tabs in the UI

- [x] 2.1 "+" button in the header with tooltip and shortcut, the tab row, close buttons, and one `TerminalView` per
      tab. Verify: typecheck and a screenshot.
- [x] 2.2 Shortcuts for new terminal and next/previous tab, in Help. Verify: unit or e2e test.
- [x] 2.3 Closing a terminal tab asks when busy; closing a sesh ends its terminals and asks once when anything is busy.
      Verify: unit tests.

## 3. Floating a tab

- [x] 3.1 `FloatingWindows` by tab id; the float button floats the shown tab; a floating terminal docks back from its
      tab, the header or its window. Verify: unit tests.

## 4. Choose the shell

- [x] 4.1 Find the installed shells and the default (decision 2). Verify: unit tests with fake files and environment.
- [x] 4.2 The `defaultShell` setting in Settings, with its help line and a note when the chosen shell is gone.
      Verify: unit test for the store, a screenshot.
- [x] 4.3 The shell menu beside "+", and the shell named in the tab's tooltip. Verify: unit test, e2e test.

## 5. Check

- [x] 5.1 End-to-end tests for each scenario in the spec that the fake agent and a real shell allow. Verify:
      `npm run test:e2e` passes twice.
- [x] 5.2 Screenshots in `docs/screenshots/sesh-terminals/`.
- [ ] 5.3 By hand on Windows: each scenario in the spec.
