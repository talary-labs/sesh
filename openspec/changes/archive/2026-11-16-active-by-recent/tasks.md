## 1. Model

- [x] 1.1 `Sesh.openedAt`, set when a closed sesh is reopened and accepted by the sesh store (design 1). Verify: unit
      test.
- [x] 1.2 `byRecent` and `activeOrder` in the list view, with the held order (design 1 to 3). Verify: unit tests for
      flat, grouped, ties, reopened, held with a new sesh and a closed one.

## 2. UI

- [x] 2.1 The Active section draws from `byRecent`; `showNeighbour` follows `activeOrder` (design 2).
- [x] 2.2 Hold the order while the pointer is over the Active entries (design 3).
- [x] 2.3 Help, tooltip and Settings wording (design 4).

## 3. End-to-end tests

- [x] 3.1 Update the tests that relied on open order, and the harness's way of finding a new sesh.
- [x] 3.2 Newest first, a message moves a sesh up, switching does not; grouped order; next sesh follows the rows.
- [x] 3.3 The order holds while the pointer is over Active and catches up when it leaves (the keyboard hold and a
      sesh opened while held are covered by unit tests).

## 4. Finish

- [x] 4.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build`, and the end-to-end tests in Windows
      Sandbox.
- [x] 4.2 Bug and security review of the diff, then a refactor and code-quality pass; fix and check again.
- [x] 4.3 Test time against the baseline.
- [x] 4.4 Update `docs/handoff-windows.md`.
- [ ] 4.5 By hand: with three seshes working, watch the busiest rise to the top, point at the list and see it hold,
      reopen an old sesh and see it at the top, group by folder, and restart.
