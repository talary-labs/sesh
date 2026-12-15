# Tasks

## 1. Clicked links open in the sesh

- [x] 1.1 Send a clicked link with its tab to the main process, and remove the channel that opened it in the default browser
- [x] 1.2 Open a clicked link as the setting says, with no question, and outside when the sesh cannot take it
- [x] 1.3 Unit tests for each setting, a page already open and a sesh that cannot take the page

## 2. No second copy

- [x] 2.1 Answer the agent's request for a page the user clicked less than two seconds before without opening it
- [x] 2.2 Unit tests for each setting, for two seconds later and for another sesh

## 3. Verify

- [x] 3.1 Update the end-to-end test of links in the terminal
- [x] 3.2 Typecheck, lint, unit tests and build
- [x] 3.3 Bug and security review, then a code-quality pass
- [x] 3.4 Full end-to-end run in Windows Sandbox and the timings report
- [x] 3.5 Hand check by the owner: Ctrl+click a link in a conversation and see one page, in the sesh's group
