## 1. Base

- [x] 1.1 Build on `main` with `markdown-viewer` merged (the plan was moved onto it rather than waiting for
      `chrome-family-browsers`). Copy `src/shared/browsers.ts` from that change unchanged, so its later merge is small.
      Verify: `npm run typecheck`, `npm run lint` and `npm test` pass before any new code.
- [x] 1.2 Once `chrome-family-browsers` is merged into `main`, merge `origin/main` in: favourites and opening use the
      effective browser (`effectiveBrowser` of the setting and the installed browsers), `AgentPages.handle` takes the
      agent's browser and the bookmark label as one options argument, requests carry both, and the pipe's handlers get
      the browser and the bookmark arguments together. Verify: typecheck, unit and end-to-end tests.

## 2. Shared rules

- [x] 2.1 Types (`src/shared/bookmarks/types.ts`) and the template parser and filler: blank syntax, defaults, `{{ }}`,
      blank before the end of the authority refused, http/https only, every value encoded, host checked after filling
      (design 2). Verify: unit tests, including `../../admin?x=1`, `a/b`, `%2F`, `#`, a repeated blank, and a blank in
      the host, port and user info.
- [x] 2.2 `secretIn`: user info, parameter names, fragment parameters, long random values, JWT shape, GUIDs allowed,
      blanks allowed (design 3). Verify: unit tests for each rule and for ordinary Deskly, Azure DevOps, Notion and
      Miro addresses passing.
- [x] 2.3 `appliesTo` with Windows case and subfolders (design 4). Verify: unit tests.
- [x] 2.4 `searchBookmarks`: words, quotes, leading-run matching, blank filling with the last blank taking the rest,
      ranking, empty query (design 6). Verify: unit tests for "ticket 4521", "notion release notes", tags, folders,
      no match.
- [x] 2.5 `suggestBlanks` with name suggestions (design 14). Verify: unit tests for Deskly, an Azure DevOps work item,
      a pipeline run query and a GUID.

## 3. Main process

- [x] 3.1 `BookmarkStore` and the recent values store: tolerant parsing, unique names, pin numbering and limit of six,
      copy name suffixes, `changed` event, damaged file not overwritten (design 1). Verify: unit tests with a temp
      folder.
- [x] 3.2 `FolderBookmarks`: lookup through parents, 1 MB and 500 entry limits, cache by size and time, entry checks
      with reasons (design 5). Verify: unit tests with a temp folder, including a file changed between reads.
- [x] 3.3 `Favourites`: user data folder and profile per browser from the table, Opera's single profile, flattening with
      root names, http/https only, limits, cache, problem lines, `SESH_BROWSER_DATA` (design 8). Verify: unit tests with
      sample `Bookmarks` and `Local State` files for Edge, Chrome and Opera.
- [x] 3.4 `Bookmarks` service: `forSesh` sections and order, own names hiding folder file names, `resolve`, `open`
      recording last values for the owner only (design 4 and 7). Verify: unit tests with fake web windows.
- [x] 3.5 IPC handlers, preload, `src/shared/ipc.ts` and `validate.ts` checks for every `bookmarks:*` call and the
      `bookmarks:changed` event (design 13). Verify: unit tests in `validate.test.ts`.

## 4. The agent

- [x] 4.1 Protocol: `bookmark` and `bookmarks` kinds, optional `args` with limits, `listed` outcome (design 9). Verify:
      unit tests in the protocol tests.
- [x] 4.2 Client: `--bookmark`, `--bookmarks` and `--favourites`, usage errors with other flags, no fallback
      outside a sesh, usage text (design 9). Verify: unit tests in `client.test.ts`.
- [x] 4.3 `AgentPages` label option and the shared request's `label`; Ask first bar wording with the address in the
      tooltip (design 11). Verify: unit tests in `agent-pages.test.ts`.
- [x] 4.4 `AgentBookmarks`: name lookup, closest names, named and positional values, defaults only, missing blanks,
      own listing text, favourites listing with hidden secret addresses and the 200 line cap, registered in
      `OpenServer` (design 9 and 10). Verify: unit tests in `agent-bookmarks.test.ts`.
- [x] 4.5 Instructions: `writeAgentFiles` takes the text, `bookmarkInstructions` with the 30 name cap,
      `BookmarkInstructions` rewriting open seshes' files on change (design 12). Verify: unit tests for the paragraph and
      the rewrite.

## 5. UI

- [x] 5.1 Shortcut `open-bookmarks` `Ctrl+Shift+K` and the help dialog entry with the paragraph on blanks (design 13).
      Verify: unit test in `shortcuts.test.ts`.
- [x] 5.2 Header "Bookmarks" button and `PinnedBookmarks`, filtered by `appliesTo`, overflow hidden (design 13). Verify:
      e2e.
- [x] 5.3 `BookmarkSearch` popover with sections, keys, favourites rows with "Copy to my bookmarks", footer buttons and
      empty states; `BlankForm` (design 13). Verify: e2e.
- [x] 5.4 `BookmarksDialog` and `BookmarkForm`: list, add, edit, delete with confirm, pin, tags, folders, blank chips,
      field errors, folder file sections read only with copy and left-out reasons; "Manage bookmarks..." in Settings
      (design 13 and 14). Verify: e2e.
- [x] 5.5 "Save as bookmark" on each web windows panel entry (design 13). Verify: e2e.

## 6. End-to-end tests (`e2e/bookmarks.spec.ts`, fake browser)

- [x] 6.1 Harness: every test sets `SESH_BROWSER_DATA` to a folder of its own, so the real favourites are never read,
      and a helper writes a `Bookmarks` file. Verify: used by 6.4.
- [x] 6.2 Owner: add a smart address in the manager; Ctrl+Shift+K, "ticket 4521", Enter opens a fake browser window on
      the filled address; the blank form with a default and last used value; an empty blank pointed out; a token address
      refused; a duplicate name refused; pin shows in the header and opens; bookmarks and pins kept after a restart;
      save from a web window offers a blank.
- [x] 6.3 Folders: a bookmark for one folder listed first there and absent elsewhere; a `.sesh/bookmarks.json` in a
      sesh folder listed, read only in the manager, copied, a broken entry reported, an own name hiding the file's.
- [x] 6.4 Favourites: the section named after the browser; search finds a favourite in a folder; opening it opens a
      window; "Copy to my bookmarks"; a changed file shows on the next open; an unreadable file shows one line.
- [x] 6.5 Agent (fake agent `/run`): `sesh-open --bookmarks` prints the list; `--bookmark "Deskly ticket" 4521` opens
      a window under Always; Ask first shows "The agent wants to open Deskly ticket 4521" and opens on accept; Never
      opens outside; a missing blank and an unknown name print problems with exit code 1; `--bookmarks --favourites
      grafana` lists the favourite; the SessionStart context lists the names, and lists a new name after the owner adds
      one and the conversation is cleared.

## 7. Finish

- [x] 7.1 `npm run typecheck`, `npm run lint`, `npm test` and `npm run test:e2e` pass on Windows.
- [ ] 7.2 By hand with the real Edge and Claude Code: open a real Deskly or Azure DevOps smart address from the search
      box and from the agent; browse the real Edge favourites; check the header with six pins at a narrow window width.
- [x] 7.3 Update `docs/ideas.md` (agent-aware bookmarks: built in `bookmarks`, suggestions next) and README's feature
      list.
