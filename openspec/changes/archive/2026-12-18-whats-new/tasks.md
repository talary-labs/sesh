# Tasks

Follow design.md; its decision numbers are given as (D1) to (D8). Open: the hand check by the owner (7.5).

## 1. The convention

- [x] 1.1 `docs/release-notes/index.json`, listing what `README.md` lists, and a line in `README.md` on it (D1).
      Verify: the unit test of 1.2
- [x] 1.2 A unit test that fails when the two indexes differ, when a listed page is missing, or when a page shows a
      picture that is not one of its own PNG files (D1). Verify: `notes-in-repo.test.ts` passes
- [x] 1.3 `CLAUDE.md` step 6 names both indexes and the rule for pictures. Verify: read through

## 2. The rules (shared)

- [x] 2.1 `src/shared/release-notes.ts`: `isNotesPath`, `notesUrl`, `picturePath`, `notePictureUrl`, `noteKey` (D2).
      Verify: unit tests, with paths that must be refused
- [x] 2.2 `parseNotesIndex`, `parseNotesReadme` (D1, D2). Verify: unit tests, with entries that must be left out
- [x] 2.3 `compareVersions`, `shipsIn`, `releasesFor`, `allEntries`, `firstToShow` (D2). Verify: unit tests, with a
      build that has no release number

## 3. Main process

- [x] 3.1 `notes-source.ts`: `webNotes` (one host, timeout, no redirects, size limits), `folderNotes`, `isPng`,
      `pageText` (D3). Verify: unit tests with a stand-in for the network
- [x] 3.2 `release-notes.ts`: `open`, `page`, `picture`, the copy and its fallback, the version rule, `markSeen`,
      `hasNew` (D3, D5). Verify: unit tests
- [x] 3.3 `notes-images.ts` and the `sesh-notes:` scheme; the content policy allows pictures from it (D3, D4).
      Verify: unit test of the answers; end-to-end, pictures show
- [x] 3.4 IPC `whats-new:has-new`, `whats-new:open`, `whats-new:page`, `whats-new:seen`, `whats-new:open-link`,
      `whats-new:changed`; `SESH_RELEASE_NOTES_DIR` and `SESH_FAKE_VERSION` (D5, D7). Verify: typecheck; end-to-end

- [x] 3.5 Review fixes: pictures loaded fresh once each run, copies written whole and checked to their end; the
      guard that a note is never of a newer release than its code; no repeats in the index; no Windows device names
      in a path; a page is text when it decodes as UTF-8 (D8). Verify: unit tests for each

## 4. The dialog

- [x] 4.1 `Dialog` size `large`; `WhatsNewDialog` with the list, the page, the count, Previous and Next, the arrow
      keys, and the messages for no notes and for a page not loaded (D4, D6). Verify: end-to-end
- [x] 4.2 Pictures as buttons with their alt text, shown large over the window; links (D4, D6). Verify: end-to-end
- [x] 4.3 The "What's new" button in Help, the dot on it and on the Help button, the store flag kept in step with main
      (D5, D6). Verify: end-to-end

## 5. End-to-end and pictures

- [x] 5.1 The harness sets `SESH_RELEASE_NOTES_DIR` to the repo's notes for every test (D7). Verify: no test uses the
      network
- [x] 5.2 `e2e/whats-new.spec.ts`: the dot, opening from Help, the list in order, pages with pictures, Next,
      Previous and the arrow keys, a picture large and Esc, the dot gone and entries no longer new; only the installed
      version's notes, the dot after an update, the copy with no connection, a page not in the copy; no notes at all
      and the link. Verify: `npm run test:e2e:sandbox -- e2e/whats-new.spec.ts` passes, each test under 10 s
- [x] 5.3 Pictures saved with `test.info().outputPath(...)`: Help with the dot, the dialog, a picture large, the
      message with no notes. Verify: opened and checked

## 6. Docs

- [x] 6.1 The release note `docs/release-notes/1.0.34/whats-new.md` with its pictures, in both indexes. Verify: the
      unit test of 1.2; the version is confirmed before the merge
- [x] 6.2 `docs/code-map.md`, `docs/development.md` (the two environment variables), `docs/ideas.md`. Verify: read
      through

## 7. Verify

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build` all pass
- [x] 7.2 A read-through of the change's own diff for bugs and security, then for quality; findings fixed
- [x] 7.3 Full end-to-end run in the sandbox passes (`npm run test:e2e:sandbox`)
- [x] 7.4 `npm run test:e2e:timings` on that run: no new test over 10 s, none clearly slower
- [ ] 7.5 Hand check (owner): open What's new with a connection, on the real repo; go through the features; cut the
      connection and open it again; install an update and see the dot

## Workflow follow-up

- Confirm the version number of the release note against `main` before the merge.
- Archive the change on the branch (`/opsx:archive`).
- Save the final full run as the new baseline (`npm run test:e2e:timings -- --save-baseline`) and commit it.
- Squash merge into `main`, push, delete the branch.
