## 1. Prove the history read

- [x] 1.1 Read a copy of the real History file while the browser runs, printing counts and timings only
- [x] 1.2 Check the built-in SQLite module in Electron's main process, in the sandbox

## 2. Rules

- [x] 2.1 Clean an address, find its site
- [x] 2.2 Noise filter with the secret rule
- [x] 2.3 Score by visits and age
- [x] 2.4 Merge bookmarks, favourites and history; group by site; pins
- [x] 2.5 Search, best match first
- [x] 2.6 Unit tests on made-up data for all of the above

## 3. Main process

- [x] 3.1 History reader: copy, read-only read, delete, short cache, problems said in plain words, with unit tests
- [x] 3.2 Pages service: list, pins kept on disk, open in a sesh or outside, with unit tests
- [x] 3.3 Settings for the history and for the agent
- [x] 3.4 Channels for list, pin and open, with validation
- [x] 3.5 The agent lists the history only when allowed, with unit tests

## 4. Panel

- [x] 4.1 Bookmarks button in the top bar, shortcut, tooltip
- [x] 4.2 Panel with search, sites, pages, pins, save as bookmark, keyboard, closing
- [x] 4.3 Settings options and Help text
- [x] 4.4 Unit tests for the panel's rows

## 5. Verify

- [x] 5.1 Typecheck, lint, unit tests, build
- [x] 5.2 End-to-end tests with a made-up history, and pictures
- [x] 5.3 Bug and security review of the diff, then a code-quality pass
- [x] 5.4 Release note and docs
- [x] 5.5 Full end-to-end run and timings
- [ ] 5.6 Hand-check by the owner
