## 1. Markdown tabs

- [x] 1.1 Tab helpers: `markdownTabId`, `isMarkdownTab`, `MarkdownTab`, and `tabWindowTitle` for a
      Markdown tab (decision 1). Verify: unit tests in `tabs.test.ts`.
- [x] 1.2 `SeshManager`: `markdown` and `nextMarkdownNumber` per open sesh, `openMarkdown` (same file brought forward,
      compared case-insensitively on Windows), `closeMarkdown`, `hasTab`, Markdown tabs in `OpenSesh` and dropped when
      the sesh closes (decision 1). Verify: unit tests in `sesh-manager.test.ts`.
- [x] 1.3 `MarkdownFiles`: one folder watch per tab, read with the 5 MB limit, states shown, missing, too large and
      unreadable, unchanged text not sent, watch stopped on close (decision 2). Verify: unit tests with a temp folder,
      including rename over the file and delete then create.
- [x] 1.4 IPC: `markdown:pick-and-open`, `markdown:open`, `markdown:close`, `markdown:read` and the
      `markdown:changed` event, with input validation in `validate.ts`; preload and `src/shared/ipc.ts` (decisions 2 and
      6). Verify: unit tests in `validate.test.ts`.

## 2. The viewer

- [x] 2.1 Add `react-markdown` and `remark-gfm` (pinned). `MarkdownView` with `MarkdownView.module.css` in the app's
      colours, reading width capped, no raw HTML, view not remounted on change (decision 3). Verify: typecheck; e2e
      shows a table and a task list.
- [x] 2.2 Link handling: URL transform, link classifier (web, anchor, Markdown file, other), heading slugs, clicks
      routed to `web:open` and `markdown:open` (decision 4). Verify: unit tests of the classifier and slug helper.
- [x] 2.3 Pictures: the `sesh-md` protocol, the path check (two folders, `realpath`, extensions, 20 MB), the CSP
      change, and the `img` component with alt-text frames and tooltips (decision 5). Verify: unit tests of the path
      check, including `..` and a link pointing outside.
- [x] 2.4 States in the view: missing (with path), too large (with size), unreadable (with message), each in plain
      words. Verify: e2e for missing and returning.

## 3. In the sesh

- [x] 3.1 Header "Markdown" button with icon and tooltip, shortcut `Ctrl+Shift+M` in `shortcuts.ts` and the help
      dialog (decision 6). Verify: unit test in `shortcuts.test.ts`; e2e clicks it.
- [x] 3.2 `SeshTabs` draws Markdown tabs after terminals with icon, name, path tooltip and a close button that never
      asks; the tab row shows with any terminal or Markdown tab; next and previous tab include them; `SeshView` shows
      `MarkdownView` for a shown Markdown tab (decision 1). Verify: e2e.
- [x] 3.3 Floating: `FloatingApp` shows `MarkdownView` for a Markdown tab, window title from `tabWindowTitle`, closing
      the tab or sesh closes its window (decision 7). Verify: e2e floats, changes the file and docks back.

## 4. Restore

- [x] 4.1 Workspace: `markdown` list and `{ markdown: n }` shown tab, parsed tolerantly, written by the keeper
      (decision 8). Verify: unit tests in `workspace-store.test.ts` and `workspace-keeper.test.ts`.
- [x] 4.2 `SeshManager.restore()` reopens Markdown tabs with their numbers, continues the counter, restores the shown
      Markdown tab, keeps a missing file's tab, skips them for ended and problem seshes (decision 8). Verify: unit
      tests; e2e restarts with a shown tab and a floating one.

## 5. The agent opens Markdown

- [x] 5.1 Protocol: `markdown` kind (decision 9). Verify: unit tests in the protocol tests.
- [x] 5.2 Client: `--kind markdown`, `--markdown`, detection by extension and `file:` URL, `path.resolve`, extension
      and existence checks, file fallback in `openNormally`, usage text (decision 9). Verify: unit tests in
      `client.test.ts`.
- [x] 5.3 Setting `agentMarkdown` with default and parsing, and the Settings select with its help line (decision 10).
      Verify: unit tests in `settings-store.test.ts`; e2e changes it.
- [x] 5.4 Shared `AgentRequests` with `kind`, used by `AgentPages` and the new `AgentMarkdown` (always, ask, never with
      a fakeable opener, already open, missing file, not Markdown); the Ask first bar wording per kind; registered as
      the `markdown` handler in `OpenServer` (decision 10). Verify: unit tests in `agent-requests.test.ts`, `agent-pages.test.ts` and
      `agent-markdown.test.ts`.
- [x] 5.5 `AGENT_INSTRUCTIONS` paragraph about Markdown (decision 11). Verify: e2e checks the fake agent's SessionStart
      text.

## 6. End-to-end

- [x] 6.1 `e2e/markdown.spec.ts` covering the scenarios in decision 12, with a stubbed open dialog and a recorder for
      opening a file outside sesh under `SESH_FAKE_EDGE=1`.

## 7. Docs and checks

- [x] 7.1 Help dialog, README and `docs/ideas.md` (the Markdown follow-up of request 1 done).
- [x] 7.2 Typecheck, lint, `npx vitest run` and `npm run test:e2e` pass.
- [ ] 7.3 By hand on Windows with the real Claude Code: the agent opens `plan.md` with `sesh-open` from Git Bash, by a
      relative path and a `/c/...` path; editing it updates the tab; Never opens the program for `.md`.
- [ ] 7.4 By hand: a README with a table, a local picture, a badge from the web and a raw HTML block looks right in
      light and dark, and a floating Markdown tab comes back after a restart.
