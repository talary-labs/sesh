## 1. Extension and host

- [x] 1.1 Extension in `resources/browser-extension`: manifest with a fixed key, service worker, snapshot module
- [x] 1.2 Native messaging frames and the tabs protocol, shared by sesh and the tests
- [x] 1.3 Relay host source, built with the C# compiler; host manifest and per-user registration for Edge and Chrome
- [x] 1.4 Tabs server on sesh's pipe: connections, snapshots, show and close requests, status

## 2. A tab group per sesh

- [x] 2.1 Groups in the protocol, the snapshot and the extension (`tabGroups` permission); open in a group or in a new
  window and group; rename and recolour a group
- [x] 2.2 Pages a sesh opens go into its group through the extension; a new window is still found and owned by handle
- [x] 2.3 Which group is which sesh's, named and coloured after it, taken back by name after sesh restarts
- [x] 2.4 `WebWindow.tabs` lists exactly the sesh's group tabs; `web:show-tab` and `web:close-tab` checked against them
- [x] 2.5 Tab bar shows one web tab per group tab; tooltips say what click and close do

## 3. This page for the agent

- [x] 3.1 `sesh-page` command and the `this-page` request kind
- [x] 3.2 Setting `agentThisPage` with Ask first by default; the request bar asks the owner; the answer waits
- [x] 3.3 Agent instructions mention `sesh-page`

## 4. Settings and Help

- [x] 4.1 Browser extension section: status, install steps, open folder, copy path, the agent setting
- [x] 4.2 Help text

## 5. Check

- [x] 5.1 Unit tests: frames, snapshot, groups, server, sesh-page, registration
- [x] 5.2 E2E with a fake extension: pages open in the sesh's group, tabs dragged in and out, two seshes' groups, select,
  close, status, sesh-page always, ask and never
- [x] 5.3 One-off check in the sandbox with the real Edge, the unpacked extension and the host, grouping included
- [x] 5.4 Type check, lint, unit tests and build pass
- [x] 5.5 Bug, security and code-quality review of the diff
- [x] 5.6 Full e2e run in the sandbox passes; timings checked
- [ ] 5.7 Hand check (owner): load the extension in Edge, see Settings say connected, open pages and see them in a
  group named after the sesh, drag a tab in and out of the group, select and close tabs from the tab bar, ask the agent
  about "this page" with Ask first
