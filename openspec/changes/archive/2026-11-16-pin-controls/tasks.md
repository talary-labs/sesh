## 1. Open a folder in the file manager

- [x] 1.1 IPC `shell:open-folder`: only folders of list entries, open seshes and pins; opens the main process's copy; fake mode records it
- [x] 1.2 Unit tests for the known-folder check

## 2. Menus

- [x] 2.1 Group menus in every panel: Pin folder or Unpin folder, Open in File Explorer
- [x] 2.2 Row menus in every panel, Active included: Pin conversation or Unpin conversation, Open folder in File Explorer
- [x] 2.3 Unit tests for the menu items

## 3. Pin controls

- [x] 3.1 Remove the pin buttons and pinned marks from folder headers; a pinned folder under Conversations lists its entries
- [x] 3.2 Pin switch in the sesh header beside the keep-awake switch
- [x] 3.3 Pin icons at the left of folder groups and rows in Pinned, lit when pinned itself
- [x] 3.4 Help, tooltips and empty texts updated

## 4. Check

- [x] 4.1 E2E: replace the pin button tests with menus, the header switch, the pin icons and opening a folder
- [x] 4.2 Type check, lint, unit tests and build pass
- [x] 4.3 Bug, security and code-quality review of the diff
- [x] 4.4 Full e2e run in the sandbox passes; timings checked
- [ ] 4.5 Hand check (owner): right-click a folder and a row in each panel; pin from the header; click the pin icons in Pinned; open a folder in File Explorer
