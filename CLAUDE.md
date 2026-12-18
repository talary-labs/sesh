# CLAUDE.md

sesh is a session-first desktop app for agent sessions. Read `README.md` for what it is, and `docs/ideas.md` for every
idea, its priority and what has been decided.

Continuing on Windows: read `docs/handoff-windows.md`, the owner's working notes, kept out of the repo.

## Words

- A **sesh** is a session in sesh: one task, holding its conversation, windows, tools, terminals, folder and title.
- A **conversation** is the Claude Code session inside a sesh.

## How work is delivered

Features are built one OpenSpec change at a time, from the top of `docs/ideas.md` down.

1. Create a branch from `main` named `change/<change-name>`.
2. Propose the change (`/opsx:propose`). Follow the `openspec-authoring-guidance` skill and the rules in
   `openspec/config.yaml`: proposals and specs are technology-free requirements; technology goes in design.md.
3. The owner reviews the proposal and specs. Do not start implementing until they approve.
4. Implement (`/opsx:apply`), committing as you go on the branch.
5. Verify, keeping tasks.md ticked as you go:
   - Checks: `npm run typecheck`, `npm run lint`, `npx vitest run`, `npm run build`.
   - A bug and security review of the change's own diff, then a refactor and code-quality pass on it.
   - The end-to-end tests in Windows Sandbox (`npm run test:e2e:sandbox`). While working, run only the specs for what
     the change touches (`npm run test:e2e:sandbox -- e2e/<spec>.ts`); run the full suite once, at the end, and it
     must pass.
   - Test time: `npm run test:e2e:timings` on that full run compares it with `e2e/timings-baseline.json`, the last
     full run merged to main, so main never needs a run of its own. Fix new tests over 10 s, clearly slower tests,
     fixed waits, extra app restarts, end-to-end tests that only repeat a unit test, and copied helpers.
     Coverage never pays for speed: make a test faster without checking less, move a check to a unit test that covers
     the same thing, or share a slow set-up. Deleting or skipping a test, or removing checks, needs the owner's yes; the
     timings report lists every test that no longer runs. A change speeds up only its own tests; slowness elsewhere,
     or creep in `e2e/timings-history.md`, becomes its own change in `docs/ideas.md`.
   - The change's scenarios checked by hand (a hand-check task for the owner, listed in the owner's working notes).
6. Write the release note when the change alters what a user gets: one page,
   `docs/release-notes/<version>/<name>.md`, in the same commit as the change. A change with nothing for a user
   (tests, docs, the build) has none. Every note has a type, exactly one of:
   - **Feature**, something new. Mostly pictures: a one-line intro, then for each thing the feature gives a short
     heading, a picture, and one line saying what it shows and how to do it.
   - **Improvement**, something that was there and is better now. Written as a feature is, and often short.
   - **Fix**, something that went wrong and is put right. Short: a title, then one or two plain sentences on what
     went wrong for the user and that it is fixed. A picture only when there is something to see. Only for a fault
     that was in a published release, one a user could have. A fault found and fixed while its feature was being
     built (a review finding, a test that failed before the merge) is part of that feature and has no entry.

   When the change replaced or removed something, the page ends with a section "Changed or removed": one line for
   each thing, saying what is gone or works differently, what replaces it, and what happened to the user's saved
   settings; the index marks such an entry in brackets. The pictures are saved by the end-to-end tests, with made-up
   data, and copied to `docs/release-notes/<version>/images/<name>/`. `<version>` is the release the change ships
   in: `1.0.` and the number of commits on `main` plus one. Add the page to both indexes, newest first, with its
   type: `docs/release-notes/README.md` for people (`- **Fix:** [Title](<version>/<name>.md): one line`) and
   `docs/release-notes/index.json` for sesh's What's new dialog, which shows these pages (a unit test fails when
   the two differ, when an entry has no type or an unknown one, or when a page or picture is missing). A page shows
   only its own PNG pictures, named in lower case with dashes, as sesh loads nothing else. Check the folder's number
   again just before the merge, as another change may have merged first: a unit test fails when a note is of a
   release newer than the code it is in. When a release was never published because its build failed, its notes
   move to the folder of the next published release.
7. Archive the change (`/opsx:archive`) on the branch, so the main specs are updated before the merge. A change is
   never merged unarchived.
8. Save the final full run as the new baseline (`npm run test:e2e:timings -- --save-baseline`, which also adds a line
   to `e2e/timings-history.md`) and commit both, then
   squash merge into `main` locally (`git merge --squash`), one commit named after the change, then push `main` and
   delete the branch.

Feature branches are the convention: main refuses only deletion and force pushes, so nothing enforces it. The owner
needs no pull request; other people send one, as `CONTRIBUTING.md` says. Every push to main runs the checks on GitHub and, when they pass, publishes a release (see
`docs/development.md`). Never mention AI tools in commit messages.

Throwaway experiments (such as the P0 sign-in test) live on a `spike/<name>` branch, are never merged, and their
results are written into `docs/ideas.md`.

## UX

The user should be able to find every feature and understand it from the UI itself, without the UI becoming cluttered:

- Buttons have text and an icon where sensible. Icon-only buttons only where space is tight, and then with a tooltip.
- Every control has a tooltip saying what it does, with its keyboard shortcut if it has one.
- Short in-context help where it helps: empty states explain what to do, settings explain each option, and a help
  dialog lists the keyboard shortcuts.

## Writing

Plain, direct English. No em-dashes in any doc or spec.
