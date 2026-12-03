## 1. Linux host

- [x] 1.1 A Node relay for the native host, run by sesh's executable in Node mode; built as its own entry; unit tests for keeping the hello, copying both ways and ending
- [x] 1.2 Registration on Linux: the host script in sesh's data folder, its description in the per-user NativeMessagingHosts folders of Edge, Chrome and Chromium (and their beta and dev builds when present), written only when changed; unit tests

## 2. sesh

- [x] 2.1 `BrowserExtension` registers on Linux; other systems say Windows and Linux only; the socket folder is made private first
- [x] 2.2 Settings and Help text

## 3. Store zip

- [x] 3.0 `npm run extension:zip` writes a versioned zip without the manifest's key; unit test; README line

## 3. Check

- [x] 3.1 Type check, lint, unit tests and build pass
- [x] 3.2 Bug, security and code-quality review of the diff
- [x] 3.3 Full e2e run in the sandbox passes (Windows); timings checked
- [ ] 3.4 Hand check (owner, on Linux): load the extension in Chrome or Edge, see Settings say Connected, open a page from a sesh and see it in the sesh's group
