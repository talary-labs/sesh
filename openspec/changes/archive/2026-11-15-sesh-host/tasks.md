## 1. Protocol and host

- [x] 1.1 Frame types, `parseAppFrame` and `parseHostFrame` with size limits, a line reader that rejects over-long lines, `hostDecision`; unit tests
- [x] 1.2 Host paths (pipe name per user data folder, `host.json`, `host.log`) and reading and writing `host.json`; unit tests
- [x] 1.3 `HostTerminals`: terminals by tab id with `meta`, viewers per view, exited terminals kept only while an app is connected; unit tests
- [x] 1.4 `HostServer`: the pipe as lock, the hello and token check, dispatch and replies, `stop`, idle exit; unit tests over a real pipe
- [x] 1.5 `host.js` entry in the build, started in Node mode, log file

## 2. App side

- [x] 2.1 `connectHost`: connect, hello, start a detached host when none answers, retry, replace or ask on a version mismatch; unit tests
- [x] 2.2 `TerminalHost` forwards to the host and keeps views, input events, `leave()`, and `exit` with `hostLost` when the host dies; unit tests
- [x] 2.3 `SeshManager.restore` reconnects running seshes (no agent files written, events replayed without attention, terminals from `meta`), resumes the rest, closes orphans; host loss becomes a "Try again" problem; unit tests
- [x] 2.4 Startup waits for the host and asks on a mismatch; quitting leaves the host running; the quit question and its IPC are removed; restore setting help text
- [x] 2.5 `sesh-open`: stable pipe name and HMAC tokens, `admit` for reconnected seshes, "sesh is not running" when the app is closed; unit tests

## 3. Verify

- [x] 3.1 End-to-end harness kills the host of each test's user data folder at teardown; existing restart tests updated
- [x] 3.2 End-to-end: output continues across an app restart; input works after reattach; closing a sesh stops it in the host; a killed host shows the sesh stopped and Try again resumes it; a mismatched idle host is replaced
- [x] 3.3 Typecheck, lint, unit tests, build, and the full end-to-end run in Windows Sandbox
- [ ] 3.4 Hand check on Windows (owner): start a long Claude task, quit sesh, wait, start sesh again: the task kept running, its output is there, and typing works; close a sesh and check its Claude Code process is gone

## 4. Review fixes

- [x] 4.1 A dropped connection to a host that still runs is made again and reconciled, not treated as a dead host; large input is sent in pieces; `start` on a tab that has a terminal ends it first; unit tests
- [x] 4.2 Timeouts on the challenge, welcome and every request, with a notice that says what to do; unit tests
- [x] 4.3 Mutual proof of the token with nonces, nothing sent before the host has proved itself, at most 1 KB before the app has; the socket outside Windows in a 0700 folder; a notice when the data folder is outside the profile; unit tests
- [x] 4.4 Single-instance lock, a second start brings the window forward; the `sesh-open` secret written atomically; unit tests
- [x] 4.5 The host works in `<userData>/host`, so it never pins the folder sesh was started from
- [x] 4.6 The host holds back output an app does not read, and shows its views afresh once it reads again; unit test
- [x] 4.7 Targeted end-to-end runs and a final full run in Windows Sandbox
