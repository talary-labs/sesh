## 1. Domains and structure

- [x] 1.1 Move the loose files at the top of `src/main` into domain folders
- [x] 1.2 Group the UI by domain, keeping only shared building blocks in `components/`
- [x] 1.3 Write `docs/code-map.md`: where each domain lives and how main, host, UI and extension talk

## 2. Refactoring and code quality

- [x] 2.1 Remove exports nothing uses and code nothing calls
- [x] 2.2 Share repeated code
- [x] 2.3 Correct comments that no longer match the code

## 3. Test speed

- [x] 3.1 Find why "closing sesh and stopping the seshes" got slower, and fix it without checking less
- [x] 3.2 Make the slowest tests faster without checking less
- [x] 3.3 List tests that could be deleted, for the owner to decide

## 4. README

- [x] 4.1 A short README; the vision and the developer guide move to `docs/`

## 5. Verify

- [x] 5.1 Typecheck, lint, unit tests and build pass
- [x] 5.2 A bug review of the diff, then a code-quality pass on it
- [x] 5.3 The full end-to-end run in Windows Sandbox passes, and its timings are saved as the baseline
- [ ] 5.4 Hand check for the owner listed in `docs/handoff-windows.md`
