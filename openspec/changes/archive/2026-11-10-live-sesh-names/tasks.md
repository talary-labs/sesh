## 1. Read the names

- [x] 1.1 Share one session-file reader between `running-elsewhere.ts` and a new `live-session-names.ts` that returns
      the user-given name for a conversation id. Unit tests: a `"user"` name is returned; `"derived"`, missing fields
      and a broken file return nothing. Verify: unit tests pass.

## 2. Keep open seshes' titles up to date

- [x] 2.1 Add `titleGiven` to `Sesh` and accept it in `sesh-store.ts`. Verify: an old saved file still loads.
- [x] 2.2 `SeshManager.updateTitle` takes the live name first, then the `custom-title`, then the `ai-title`, and never
      puts an `ai-title` over a given title. Unit tests for each order. Verify: unit tests pass.
- [x] 2.3 Watch `<claude home>/sessions` while a sesh is open, with a 5 s poll, and refresh titles on a change.
      Verify: unit test with a fake folder; the watch stops when the last sesh closes.
- [x] 2.4 `list-entries.ts` shows a given title over the transcript's title. Verify: unit test.

## 3. Check

- [x] 3.1 End-to-end test: the fake agent writes a session file with a user-given name and no transcript; the Active
      entry and header show it; after closing the sesh, the list still shows it. Verify: `npm run test:e2e` passes twice.
- [ ] 3.2 By hand on Windows: each scenario in the delta spec with the real Claude Code, `/rename` before and after
      the first message.
