## 1. The channel

- [x] 1.1 Request and answer shapes, with a parser that refuses anything malformed (decision 3). Verify: unit tests.
- [x] 1.2 The local server in the main process: one pipe, tokens per sesh, one handler per kind, `not-open` for an
      unknown token (decision 2). Verify: unit tests with a real socket.
- [x] 1.3 The `sesh-open` client: argument parsing, request, printed answer, exit code, fallback to opening the normal
      way without `BROWSER` (decision 10). Built as `out/main/sesh-open.js`. Verify: unit tests with an injected opener.
- [x] 1.4 The `bin` folder with `sesh-open.cmd` and `sesh-open`, written at start (decision 1). Verify: unit tests of
      the script text; e2e runs both.
- [x] 1.5 On Windows, the executable `BROWSER` names, built with `csc.exe` and kept by the hash of its source; no
      `BROWSER` when it cannot be built (decision 4). Verify: unit tests build it and pass an address with `&`, `^`,
      `%` and spaces from a plain process start and from `"$BROWSER"` in Git Bash; the e2e `BROWSER` test uses such an
      address.
- [x] 1.6 The server hangs up on a program that connects and sends nothing for 10 seconds. Verify: unit test.

## 2. Seshes use it

- [x] 2.1 Each launched sesh gets a token; its agent and terminals get PATH, `BROWSER`, `SESH_OPEN_PIPE` and
      `SESH_OPEN_TOKEN`; the token is dropped on close (decisions 2 and 4). Verify: unit tests in `sesh-manager.test.ts`.
- [x] 2.2 The instruction file and its SessionStart hook (decision 5). Verify: unit test of the settings file; e2e
      checks the fake agent receives the text at start and after `/clear`.

## 3. Pages

- [x] 3.1 The setting `agentPages` with default, parsing of old files, and the Settings select with help text for each
      choice (decision 6). Verify: unit tests in `settings-store.test.ts`; e2e changes it.
- [x] 3.2 The page handler: always, never (fakeable opener), already open brought forward, not a web address, Edge
      missing (decisions 6 and 7). Verify: unit tests.
- [x] 3.3 A window opened for a sesh that is not shown steps back (decision 9). Verify: unit test in
      `web-windows.test.ts`.
- [x] 3.4 Ask first: waiting requests per sesh, the bar in the sesh view with Open in sesh and Dismiss, dropped on close
      (decision 8). Verify: unit tests; e2e.

## 4. End-to-end

- [x] 4.1 Fake agent `/run` and logged SessionStart hook output (decision 11).
- [x] 4.2 E2e tests: the agent opens a page with `sesh-open`; a tool opens one through `BROWSER`; a terminal of the
      sesh opens one; the page goes to the right sesh; already open; not a web address; Never; Ask first open and
      dismiss; the request dropped on close; the setting is kept.

## 5. Docs and checks

- [x] 5.1 Help dialog and `docs/ideas.md` updated (request 1 done; Exo should honour `BROWSER` as follow-up).
- [x] 5.2 Typecheck, lint, `npx vitest run` and `npm run test:e2e` pass.
- [ ] 5.3 By hand on Windows with the real Claude Code: the agent opens a page in its sesh with `sesh-open`, and the
      instruction shows in a new conversation and after `/clear`.
- [ ] 5.4 By hand with the real Edge: Always, Ask first and Never, and a page for a sesh that is not shown.
- [ ] 5.5 By hand with the real Exo tools: their pages, opened by the agent, land in the sesh and are brought forward
      when reopened.
