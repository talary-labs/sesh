## 2. Shapes and counting

- [x] 2.1 `shapeOf` and the template matcher (design 2). Verify: unit tests for Deskly, Azure DevOps work items and
      pipeline runs, query order, fragments, a secret address and an address a bookmark covers.
- [x] 2.2 `noteOpen` called from `web:open`, the agent's `page` handler and `agent-requests:open`, never for bookmark
      opens (design 1). Verify: end-to-end tests for the address box, the agent and opens from a bookmark.
- [x] 2.3 `BookmarkSuggestions`: per-day counts with reset on a new date, offer at the third, once per shape per day,
      declined shapes, setting off, one offer per sesh, `keepOnly` (design 3 and 4). Verify: unit tests with a fake
      clock.
- [x] 2.4 Draft building: differing parts to blanks with names, plain bookmark when nothing differs, draft names (design
      4). Verify: unit tests.
- [x] 2.5 Declined store and IPC `bookmark-suggestions:*` with `validate.ts` checks (design 5). Verify: unit tests.

## 3. UI and setting

- [x] 3.1 `suggestBookmarks` setting with default and parsing; checkbox and help line in Settings (design 7). Verify:
      unit tests in `settings-store.test.ts`.
- [x] 3.2 `BookmarkSuggestionBar` with its three buttons and tooltips, opening `BookmarkForm` with the draft (design 5
      and 6). Verify: e2e.

## 4. End-to-end tests (`e2e/bookmark-suggestions.spec.ts`, fake browser)

- [x] 4.1 Three ticket addresses through the address box show the offer; saving opens the form with a blank where the
      number was; saving the form adds the bookmark; the fourth ticket shows no new offer.
- [x] 4.2 The fake agent opens three ticket pages with `/run sesh-open`: the offer shows to the owner; no bookmark exists
      until the form is saved; the agent's SessionStart text says nothing about offers.
- [x] 4.3 "Not now" hides it for the day; "Don't suggest this again" survives a restart; the setting off shows nothing;
      the same address three times offers a plain bookmark; three opens from a bookmark offer nothing.

## 5. Finish

- [x] 5.1 `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e` pass on Windows.
- [ ] 5.2 By hand: work three real Deskly or Azure DevOps items in a day and check the offer and the saved smart
      address.
- [x] 5.3 Update `docs/ideas.md`: agent-aware bookmarks done.
