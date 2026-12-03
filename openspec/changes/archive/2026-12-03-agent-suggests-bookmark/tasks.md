## 1. Suggest a bookmark

- [x] 1.1 `sesh-open --suggest-bookmark "<name>" <address>` sends a `suggest-bookmark` request
- [x] 1.2 sesh checks the suggestion and holds it as an offer from the agent; the agent is told it waits, or why it was refused
- [x] 1.3 The offer bar names the agent, the bookmark and its address, with "Review and save..." and "No"
- [x] 1.4 The conversation is told it can suggest bookmarks
- [x] 1.5 Unit tests for the client, the checks and the offer; an end-to-end test from the agent's command to a saved bookmark

## 2. Verify

- [x] 2.1 Checks: typecheck, lint, unit tests, build
- [x] 2.2 Bug and security review of the diff, then a refactor pass
- [x] 2.3 Targeted sandbox run of the bookmark specs, then the full suite, with timings against the baseline
- [ ] 2.4 Hand check listed in `docs/handoff-windows.md`
