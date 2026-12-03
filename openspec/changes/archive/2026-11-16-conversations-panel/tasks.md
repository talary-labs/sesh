## 1. Name

- [x] 1.1 The Folders panel's title, tab, help, tooltips, menus and labels say Conversations; saved layouts load unchanged

## 2. Grouping switch

- [x] 2.1 `groupConversationsByFolder` setting (default on), its validation and its Settings checkbox with help; unit tests
- [x] 2.2 Switch in the Conversations title bar, one icon lit when on, with tooltip
- [x] 2.3 Grouping off: one newest-first list of every entry, each row naming its folder, Hidden too; `flatEntries` unit tests

## 3. Empty folder text

- [x] 3.1 "No conversations in this folder." and "No conversations in this folder match the search."

## 4. Verify

- [x] 4.1 End-to-end: the name, the switch on and off and kept after a restart, rows name their folder, the empty texts
- [x] 4.2 Typecheck, lint, unit tests, build, bug and quality review, the full end-to-end run in Windows Sandbox, timings
- [x] 4.3 Screenshots in `docs/screenshots/conversations-panel/`
- [ ] 4.4 Hand check (owner): turn grouping off and on in the title bar and in Settings, restart, and read the empty texts
