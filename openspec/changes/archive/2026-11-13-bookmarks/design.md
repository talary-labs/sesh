## Context

Builds on `main`, which has `markdown-viewer` and `chrome-family-browsers`:

- `markdown-viewer` (on `main`): a "Markdown" header button after the Terminal button group, shortcut `Ctrl+Shift+M`,
  the `markdown` request kind, the `agentMarkdown` setting (`AgentOpenChoice`), and one shared Ask first list
  (`AgentRequests`, `src/shared/agent-requests.ts`, requests `{ id, seshId, kind, target }`, IPC `agent-requests:*`)
  drawn by `AgentRequestsBar`.
- `chrome-family-browsers`: the browser table (`src/shared/browsers.ts`, `find-browser.ts`), `installedBrowsers()`,
  `effectiveBrowser(chosen, installed)`, the `webBrowser` setting, `sesh-open --browser`, and
  `WebWindows.open(seshId, address, browser?)`, which opens in the effective browser when none is named. Bookmarks open
  with no browser named, so they follow the setting, and favourites are read from the effective browser.

What `main` has: `sesh-open` sends `{ version, token, kind, target }` over one pipe; `OpenServer` maps the token to a
sesh and calls the kind's handler; `AgentPages.handle` applies "Pages the agent opens". `writeAgentFiles` writes each
sesh's `agent-instructions.md` at launch, and a SessionStart hook prints it at every conversation start (so a rewritten
file is picked up after `/clear` or a resume). `VersionedStore` keeps one value in a versioned JSON file in user data
(`%APPDATA%\sesh` on Windows). The web windows panel's address box calls `web:open`.

The owner builds without plan review. Every open question is decided below, with the alternative kept short.

## Goals / Non-Goals

**Goals:** plain and smart bookmarks in one store; one fill routine shared by the owner and the agent; the search box,
blank form, pins and manager; per-folder bookmarks and the read-only folder file; `sesh-open --bookmark` and
`--bookmarks`; the hook paragraph with names; favourites of the browser in use, read live.

**Non-Goals:** suggestions (`bookmark-suggestions`); multi-page bookmarks; pasted-link recognition; profile choice for
favourites; writing to the browser's favourites; blanks in the host; a browser per bookmark.

## Decisions

### 1. The data model and the store

`src/shared/bookmarks/types.ts`:

```ts
interface Bookmark { id: string; name: string; address: string; tags: string[]; folders: string[]; pin?: number }
interface FolderBookmark { folder: string; file: string; name: string; address: string; tags: string[] }
type BookmarkRef = { source: 'own'; id: string } | { source: 'folder'; folder: string; name: string }
  | { source: 'favourite'; browser: BrowserId; address: string; name: string }
```

`BookmarkStore` (`src/main/bookmarks/bookmark-store.ts`) wraps `VersionedStore<Bookmark[]>` at
`<userData>/bookmarks.json`, version 1, field `bookmarks`, `what` "Your bookmarks". Parsing is tolerant per entry: an
entry that fails validation is dropped and reported once. `VersionedStore` already reports a damaged file and starts
from `initial()`; a file that cannot be read is moved aside with a copy kept (`StoreFile`), so it is never lost.
The store emits `changed` with the list.

- `pin` is a position 1 to 6; pinning takes the next free number, unpinning renumbers the rest. Limit 6: more no longer
  fit the header next to the tab buttons at common widths.
- Names are unique among own bookmarks, compared with `toLocaleLowerCase()`. Copying a favourite whose name is taken
  appends " (2)", " (3)" and so on.
- Last used blank values live in their own `VersionedStore` at `<userData>/bookmark-recent.json` (field `recent`,
  `Record<refKey, { values: Record<string, string>; openedAt: number }>`, at most 500 keys, oldest dropped). Why apart:
  `bookmarks.json` is the file the owner syncs; values typed every day would churn it and conflict between machines.
  Only the owner's opens record values; the agent's do not (spec). A value is not recorded when its blank is named
  like a secret or the value looks random (`isSecretValue`).
- When saved bookmarks are left out on loading, a copy of the file is kept first (`keepCopy`), since the next save
  writes only those kept.
- Alternative: one settings file holding bookmarks. Rejected: the owner wants to back up and sync bookmarks alone.

### 2. Smart address syntax and filling

A blank is `{name}` or `{name=default}`, `name` matching `[A-Za-z][A-Za-z0-9_-]*`, at most 20 blanks. `{{` and `}}`
are literal braces. `src/shared/bookmarks/template.ts`:

- `parseTemplate(address)` returns the literal pieces and blanks, or a problem: unknown brace use, a bad name, a blank
  repeated with two different defaults, or a blank before the end of the authority. The authority ends at the first
  `/`, `?` or `#` after `scheme://`; a blank in the scheme, user info, host or port is refused ("Blanks can go in the
  path, query or fragment, not in the site name."). With each blank replaced by `x`, the address must pass
  `webAddress()` and be `http:` or `https:`.
- `fillTemplate(template, values)` puts `encodeURIComponent(value)` in each blank. That encodes `/`, `?`, `#`, `&`, `=`
  and `%`, so a value cannot leave its blank: `../../admin?x=1` becomes one path segment. The host is literal text by
  construction, and the result's host is checked against the template's host as a second line.
- The same blank name may appear twice (filled with the same value).
- The values `.` and `..` are refused: a URL parser reads them as path steps even when encoded.
- Names, tags and addresses with control characters (`\p{C}`) are refused, at save and in folder files, so a name can
  never add lines to what the agent is told or lists.
- Why `encodeURIComponent` everywhere, including the query: one rule, and a space as `%20` works in queries too.
  Alternative: `URLSearchParams` in the query (spaces as `+`). Rejected: two rules for one blank syntax.

### 3. Secrets are refused

`src/shared/bookmarks/secrets.ts`, `secretIn(address): string | undefined` returns the reason. It looks at the address
as it opens with only its defaults (blanks without one left empty), so an empty blank in a secret's place is allowed
but a token hidden in a default (`?token={token=abc}`) is not. It refuses:

- user info (`user:pass@`);
- a query or fragment parameter (fragments are parsed as `a=b&c=d` too, for `#access_token=`) whose name, lower-cased,
  is or ends in `token`, `key`, `apikey`, `secret`, `password`, `passwd`, `pwd`, `sig`, `signature`, `code`, `auth`,
  `session`, `sessionid`, `sid`, `jwt`, `credential` or `sas`, with a non-empty value;
- any query or fragment value that looks random and long: at least 32 characters of `[A-Za-z0-9+/=_.-]` mixing
  letters and digits; and a JWT shape (`eyJ` then two dots) anywhere, the path included.

GUIDs and values of hex digits alone are not counted as random: Azure DevOps, Notion pages and commits use them in
ordinary addresses. The path is checked for JWTs only, for the same reason. The message names the part: "The address was not saved: its query value 'sig' looks like a key or
token, and bookmarks never keep secrets. Put a blank there instead, such as {sig}." Used by save, copy from favourites,
folder files and the agent's favourites listing.

- Alternative: warn but allow. Rejected: the design doc says refuse, and a synced file is a bad place for tokens.

### 4. Which bookmarks apply to a sesh

`src/shared/bookmarks/applies.ts`, `appliesTo(folders, seshFolder)`: true when `folders` is empty, or the sesh folder
equals one of them or lies inside one (path compare after `path.resolve`, case-insensitive on Windows and macOS, using
`src/shared/folders.ts` helpers). Shared so the header can filter pins in the renderer.

`Bookmarks` (`src/main/bookmarks/bookmarks.ts`) is the one service the UI and the agent use. `forSesh(seshId)` returns
sections in order:

1. one section per folder that has bookmarks for this sesh, nearest folder first: own bookmarks with that folder, then
   that folder's file bookmarks (the heading is the folder's base name, full path in its tooltip);
2. "Everywhere": own bookmarks with no folder;
3. favourites (decision 8).

A name in a folder file that equals an own bookmark's name (case-insensitive) is left out of these sections and marked
"hidden by your bookmark of the same name" in the manager, so a cloned repo cannot redirect a name the owner relies on.
Between two folder files the nearer folder wins.

### 5. Folder files

The file is `<folder>/.sesh/bookmarks.json`:

```json
{ "version": 1, "bookmarks": [ { "name": "Repo pipeline run", "address": "https://dev.azure.com/o/p/_build/results?buildId={run}", "tags": ["ado"] } ] }
```

`FolderBookmarks` (`src/main/bookmarks/folder-bookmarks.ts`) looks for the file in the sesh's folder and each parent up
to the root, reads it on demand, and caches it by path, size and modified time, so a change shows at the next read
without a watcher. It is read when the search box opens, when the agent lists or opens, and when instructions are
written. Limits: 1 MB per file, 500 entries. Each entry goes through the same checks as an own bookmark (name, template,
secrets); failures are kept as `{ name?, reason }` for the manager. Never written by sesh.

- Why on demand: search box opens are rare compared with a watcher's cost on many folders, and a stat per parent is
  cheap. Alternative: `WatchWithFallback` per folder. Rejected: more moving parts for no visible gain.
- Why every parent: a sesh in `repo/src` should see the repo's file. Stopping at the git root was considered; rejected
  because sesh treats git as optional and folders may not be repos.

### 6. Searching

`src/shared/bookmarks/search.ts`, `searchBookmarks(query, items)`, used by the renderer and by the agent listing.

- Words are split on spaces; quotes keep spaces inside one word (`notion "release notes"`).
- An item's haystack: the words of its name, its tags, and the base names of its folders (for favourites, the folder
  path inside the favourites).
- For each item, take the longest run of leading query words where every word is found in the haystack (a word matches
  when a haystack word starts with it, or the whole name contains it), at least one word.
- When every query word matched, it is a full match. When some words are left and the item has blanks, those words fill
  the blanks, the last one taking the rest joined with spaces (so `notion release notes` fills `{text}` with "release
  notes"). Words go first to blanks with no default and no last used value, in order, then to the others, so "work item
  88213" fills `{id}` when `{org}` has a default and `{project}` was used before. Left-over words with no blanks to fill:
  no match.
- Opening a result uses the words' values and the defaults. Any blank still empty is asked for in the form, filled in
  from the last time, rather than opened with the last value unseen.
- Order: full matches before blank-filling ones, then name-prefix matches before others, then most recently opened
  (from `bookmark-recent.json`), then name. Section order from decision 4 is kept in the search box: results are ranked
  within each section, and favourites always come last.
- Empty query: every bookmark that applies, by section, most recently opened first; favourites are listed only once
  words are typed (a favourites file can hold thousands).

### 7. Opening

`bookmarks:open(seshId, ref, values)` in the main process: `Bookmarks.resolve(seshId, ref)` finds the bookmark (it must
apply to the sesh), `fillTemplate` fills it, missing blanks are answered as `{ outcome: 'missing', blanks }` so the
renderer shows the form, the values are recorded as last used, and `WebWindows.open(seshId, address)` opens it in the
setting's browser, bringing an open window forward as `web:open` does. Filling happens in the main process so the owner
and the agent share one routine.

### 8. Favourites of the browser in use

The browser table (from `chrome-family-browsers`) gains, per browser, `userDataDir` per platform (Windows: the `Local
State` folders already listed; Linux: `~/.config/microsoft-edge`, `~/.config/google-chrome`,
`~/.config/BraveSoftware/Brave-Browser`, `~/.config/vivaldi`, `~/.config/opera`) and `profiles: 'folders' | 'single'`
(Opera keeps one profile in its user data folder itself).

`Favourites` (`src/main/bookmarks/favourites.ts`):

- Browser: the one pages open in, resolved as `chrome-family-browsers` decision 3 does (the setting's when installed,
  else Edge).
- Profile: `Local State` `profile.last_used`, else `Default`; the file is `<userDataDir>/<profile>/Bookmarks` (Opera:
  `<userDataDir>/Bookmarks`). That is the profile a `--new-window` page lands in when the browser is not running, and
  usually when it is.
- Format (shared by every Chromium browser): `roots.bookmark_bar`, `roots.other`, `roots.synced`, each a tree of
  `{ type: 'folder', name, children }` and `{ type: 'url', name, url }`. Flattened into `{ name, address, folderPath }`,
  where `folderPath` starts with the root's display name ("Favourites bar" for Edge, "Bookmarks bar" for the others,
  "Other favourites" or "Other bookmarks", "Mobile").
- Only `http`/`https` entries are kept. Limits: 50 MB file, 20,000 entries. Cached by path, size and modified time, so
  each search box open costs a stat when nothing changed.
- Read problems become one line in the section: "Microsoft Edge favourites could not be read: <reason>." or "Google
  Chrome has no favourites in profile Default."
- Copy to my bookmarks: `bookmarks:copy-favourite(name, address)` saves a new own bookmark through the normal checks.
- Test override: `SESH_BROWSER_DATA` (`edge=C:\x;chrome=C:\y`) replaces a browser's user data folder. The end-to-end
  harness sets it for every test, so a test never reads the real favourites.
- The user data folders per browser sit in `favourites.ts`, next to their Linux places and Opera's single profile;
  `find-browser.ts` keeps its own Windows copy for profile names. Joining the two is a small later tidy-up.
- Alternative: one-off import. Rejected for the reasons in `docs/bookmarks-design.md`: it goes stale and doubles every
  change.

### 9. `sesh-open --bookmark` and `--bookmarks`

Protocol: `OpenKind` gains `'bookmark'` and `'bookmarks'`. `OpenRequest` gains optional `args?: string[]` (each at most
2,000 characters, at most 40); `parseRequest` accepts a missing `args` or an array of strings, and `OpenServer` passes
them to every handler as a third argument. `OpenOutcome` gains `'listed'`. `PROTOCOL_VERSION` stays 1: the client and
sesh ship together and the new fields are optional.

Client usage:

```
sesh-open --bookmark <name> [value | blank=value]...
sesh-open --bookmarks [--favourites] [words]...
```

- `--bookmark`: the next argument is the name; the rest go in `args` raw. sesh decides per argument: `x=y` is a named
  value when `x` is one of the bookmark's blanks, else a positional value (so `a=b` can still be a positional value).
- `--bookmarks`: `target` is `own` or `favourites`; the words go in `args`. It is `--favourites`, not the design doc's
  `--edge`, because the favourites are the chosen browser's, not always Edge's.
- `--bookmark` and `--bookmarks` cannot be combined with `--kind`, `--markdown` or `--browser`: usage error.
- Outside a sesh, or when sesh answers `not-open` or cannot be reached: print "Bookmarks can only be opened or listed
  inside a sesh." and exit 1. There is no normal-way fallback: only sesh knows the bookmarks.
- `listed` prints the message and exits 0, like `opened`.

`AgentBookmarks` (`src/main/agent-open/agent-bookmarks.ts`), registered for both kinds:

- `bookmark`: find the name among bookmarks that apply to the sesh (own first, then folder files by nearness; case
  insensitive). Unknown: `problem` "No bookmark named "<name>" for this sesh. Closest: A, B, C. Run sesh-open
  --bookmarks to list them." (closest by the search in decision 6, then by edit distance). Fill with given values, then
  defaults; never last used. Missing: `problem` naming each missing blank and an example command line. Then
  `AgentPages.handle(seshId, address, { label })` with `label` = name plus the values in blank order ("Deskly ticket
  4521").
- `bookmarks own`: the text list (decision 10), `listed`.
- `bookmarks favourites`: "<Browser> favourites (profile <name>):" then up to 200 lines `name  [folder path]  address`;
  an address with a secret (decision 3) shows as "(address hidden: it carries what looks like a token)"; beyond 200,
  "N more; add words to narrow the list".

### 10. The listing text for the agent

```
Bookmarks for this sesh (open one with: sesh-open --bookmark "<name>" [values]):

support (C:\dev\support):
  Support queue            https://example.deskly.com/a/tickets/filters/1
Everywhere:
  Deskly ticket         https://example.deskly.com/a/tickets/{ticket}   blanks: ticket   tags: support
  ADO work item            https://dev.azure.com/{org}/{project}/_workitems/edit/{id}   blanks: org=my-org, project, id
```

Templates are shown so the agent can tell which bookmark fits. Empty: "No bookmarks apply to this sesh. The user adds
them in sesh (Bookmarks button, Ctrl+Shift+K)."

### 11. Pages the agent opens, with a label

`AgentPages.handle(seshId, target, { browserName?, label? })` takes the browser the agent named and the label in one
options argument. The shared request (`AgentRequest`) gains optional `label` beside `browser`, and `AgentRequests.add`
takes both as `{ browser?, label? }`. The pipe's handlers get `{ browser?, args }`. The bar reads "The agent wants to
open <label> (<host>)" with the address in the tooltip when a label is set, so a bookmark's name cannot hide where it
goes; else as today. The answer messages use it: "Opened
Deskly ticket 4521 (<address>) in a web window of this sesh." "Never" and "already open" behave as for any page.

### 12. What the agent is told

`AGENT_INSTRUCTIONS` stays the opening text. A new `bookmarkInstructions(names)` paragraph is appended per sesh:

"The user keeps bookmarks in sesh: named web addresses, some with blanks such as a ticket number. Run `sesh-open
--bookmarks [words]` to list the ones for this session, and `sesh-open --bookmark "<name>" [values]` to open one,
giving its blanks in order or as blank=value. Fill blanks from the conversation, for example a ticket number the user
mentioned, or the Azure DevOps organisation and project from the repo's git remote. `sesh-open --bookmarks --favourites
[words]` searches the user's browser favourites; open one with `sesh-open <address>`. You cannot add or change
bookmarks; if one would help, suggest the user saves it in sesh. Bookmarks for this folder: Deskly ticket (ticket),
Release dashboard."

At most 30 names, then "and N more". `writeAgentFiles` takes the instructions text (the same signature as in
`chrome-family-browsers`), and `SeshManager` gets an `instructions(folder)` option, used at launch.
`SeshManager.refreshInstructions()` writes `agent-instructions.md` again for every open sesh (a temp file renamed over
it, so a hook never reads half a file); the main process calls it
500 ms after the bookmark store last changed, so the next SessionStart (a `/clear`, a resume, a restart of the
conversation) prints the new names. A small class for this was not worth it: it is one timer. A folder file changed on disk is picked up at the next launch or the next own change.

- Alternative: have the hook run `sesh-open --bookmarks`. Rejected: `refactor-quality` made the hooks need no program
  on PATH, and a failing hook would print nothing.

### 13. The UI

UX follows CLAUDE.md: text and icons on buttons, tooltips everywhere, help where it is needed.

- **Shortcut** `open-bookmarks`, `Ctrl+Shift+K` (by `code` `KeyK`), "Search bookmarks and browser favourites, and open
  one in the shown sesh". Free in `shortcuts.ts` after `markdown-viewer` takes `Ctrl+Shift+M`; Claude Code does not bind
  it. Listed in the help dialog with a short paragraph on blanks.
- **Header** (`SeshHeader`): after the Markdown button, a "Bookmarks" button (`Bookmark` icon, tooltip "Search
  bookmarks and <browser> favourites, and open one in this sesh (Ctrl+Shift+K)"), then the pinned buttons
  (`PinnedBookmarks`): icon plus the name cut to 16 characters, tooltip "<name>\n<address>\nOpens in this sesh", only
  those that apply to the shown sesh. When the header is too narrow the pinned row hides its overflow (CSS
  `overflow: hidden` on a flex row with `min-width: 0`); hidden pins are still in the search box.
- **Search box** (`BookmarkSearch`): a wide dialog (a popover under the button was dropped: a dialog already takes
  the keyboard from the terminal and closes on Escape), input focused, results by section with
  headings, each row: icon (`Bookmark`, or `Braces` for a smart address), name, its blanks as muted chips, tags muted.
  Favourite rows add their folder path and a "Copy to my bookmarks" icon button (`BookmarkPlus`, tooltip). Up and Down
  move, Enter opens, Escape closes. Footer buttons: "Add bookmark" and "Manage bookmarks". Empty state text: "Bookmarks
  open pages in this sesh by name. A smart address has blanks, such as {ticket}, filled when you open it. Add one here,
  or save a page from the web windows panel."
- **Blank form** (`BlankForm`): replaces the results in the popover: the bookmark's name, one labelled field per blank
  (filled from the search words, then last used, then default), "Open" and "Back". An empty field gets a red outline and
  "Fill in <blank>".
- **Manager** (`BookmarksDialog`, a `Dialog`): "My bookmarks" table (name, address, tags, folders, pin toggle, Edit,
  Delete), then one read-only section per folder file found for the open seshes, with "Copy to my bookmarks" on each
  entry and a list of left-out entries with reasons. "Add bookmark" opens `BookmarkForm`: Name; Address with help "Put a
  part that changes in braces, such as {ticket}. Give it a default with {org=my-org}."; blank suggestion chips (decision
  14); Tags (comma separated); Folders (chips, "Add folder..." with the folder picker, "Add this sesh's folder");
  "Pin to the sesh header" checkbox with help "Up to six". Errors from the main process show under the field they are
  about.
- **Settings**: a "Bookmarks" section with "Manage bookmarks..." and the help line "Named pages, some with blanks, that
  open in a sesh. Your bookmarks are kept in bookmarks.json in sesh's data folder, so you can back them up or sync them."
- **Web windows panel**: each entry gets a "Save as bookmark" icon button (`BookmarkPlus`, tooltip "Save this page as a
  bookmark"), opening `BookmarkForm` with the window's address and title.

IPC (with checks in `validate.ts`): `bookmarks:list` (own), `bookmarks:overview` (own plus the folder files of open
seshes, for the manager), `bookmarks:for-sesh(seshId)`, `bookmarks:save(draft)` (add or edit; returns the saved bookmark
or a field error; pinning is a save with `pinned`), `bookmarks:delete(id)`, `bookmarks:open(seshId, ref, values)`,
`bookmarks:copy(name, address, tags)` (a favourite or a folder's bookmark), `bookmarks:pick-folder`, and the
`bookmarks:changed` event with the own list (for pins).

### 14. Offering blanks when saving

`suggestBlanks(address)` in `src/shared/bookmarks/suggest.ts` returns parts that look like they change: path segments
that are all digits (two or more), GUIDs, or hex of 16 or more; query values that are all digits or GUIDs. Each comes
with a suggested blank name: for a query value, its parameter name; for a path segment, the nearest earlier segment that
is not `edit`, `view`, `show`, `details` or `results`, with a leading `_` and a trailing `s` dropped (`tickets/4521`
gives `ticket`, `_workitems/edit/88213` gives `workitem`), else `id`, made unique. The form shows a chip per suggestion,
"Make 4521 a blank {ticket}"; clicking replaces that part with the blank, and the name is editable after.

## Risks / Trade-offs

- [The chosen profile is not the one the owner uses] → The last used profile is what a new window opens in, so it
  matches sesh's pages. A profile choice is a later change on the same table.
- [The secret rules refuse a harmless `?code=` address] → The message says to put a blank there. Accepted: a false
  refusal costs one edit, a saved token can leak through sync.
- [A cloned repo's folder file lists misleading bookmarks] → It applies only inside that folder, never shadows the
  owner's names, and opens only web addresses under "Pages the agent opens", the same as any page the agent opens.
- [Instructions go stale after a folder file changes] → The agent can always list; the names are a hint.
- [Many favourites] → Cached by modified time, capped at 20,000, listed only when searched.
- [Merge with the two earlier changes] → This change touches the same files (header, shortcuts, client, protocol,
  `AgentPages`, instructions, settings dialog). Task 1 rebases onto them before any code.
