## 1. Links

- [x] 1.1 Give named links the same handler as plain links: Ctrl+click opens, hover shows the address, no warning
- [x] 1.2 Open only http and https addresses
- [x] 1.3 The fake agent can write a named link; the link end-to-end test covers both kinds and checks no dialog shows

## 2. Verify

- [x] 2.1 Checks: typecheck, lint, unit tests, build
- [x] 2.2 Bug and security review of the diff, then a refactor pass
- [x] 2.3 Targeted sandbox run of `e2e/terminal.spec.ts`, then the full suite, with timings against the baseline
- [ ] 2.4 Hand check listed in `docs/handoff-windows.md`
