# Design

## Context

- Release notes are files in the repo: `docs/release-notes/README.md` (the index for people) and
  `docs/release-notes/<version>/<feature>.md`, with PNG pictures in `<version>/images/<feature>/`. The repo is public.
- A release is one squash commit on `main`, and its version is `1.0.<commits on main>`, set by the release workflow.
  A build from the code has the version of `package.json`, `1.0.0`.
- The UI already draws Markdown for Markdown tabs (`react-markdown` with `remark-gfm`, `safeUrl`, `linkTarget`), and
  loads their pictures through a scheme of sesh's own, answered by the main process (`sesh-md:`), so the renderer never
  reads a file or the network itself. The page's content policy allows pictures from `self`, `data:` and that scheme.
- Small state is kept with `VersionedStore` in the user data folder.

## Goals / Non-Goals

**Goals:**

- The renderer never talks to the network. Everything from the repo passes through checks in the main process.
- The dialog opens with no connection once it has opened with one.
- The notes stay ordinary Markdown that reads well on GitHub.

**Non-Goals:**

- Fetching in the background, at start or on a timer. Nothing is loaded before the user opens the dialog.
- A general "open any Markdown from the web" viewer.

## Decisions

### 1. An index file beside the index page

`docs/release-notes/index.json` lists the releases, newest first, each with its features: `title`, `file`, `summary`
and, when the feature changed or removed something, `changed` (the words in brackets of the index page).

Why a second file and not parsing `README.md`: the page for people is prose that may gain sentences, badges or tables,
and a parser in every installed sesh would break on the first change of wording, with no way to fix the installed
copies. The JSON is a contract. The cost, two files to keep the same, is paid by a unit test
(`src/main/release-notes/notes-in-repo.test.ts`): it reads both and fails when they differ, when a listed page is
missing, or when a page shows a picture that is not one of its own PNG files. `parseNotesReadme` exists for that test
only. `CLAUDE.md` step 6 names both files.

### 2. Pure rules in `src/shared/release-notes.ts`

- `isNotesPath(relative)`: the only three shapes sesh ever loads: `index.json`, `<version>/<name>.md`,
  `<version>/images/<name>/<name>.png`, names in lower case with dashes, at most 200 characters. Everything else
  (`..`, a scheme, a backslash, another extension) is refused before any request or file access.
- `notesUrl(relative)`: `https://raw.githubusercontent.com/talary-labs/sesh/main/docs/release-notes/` plus a path that
  passed `isNotesPath`, or undefined. No other address is ever built.
- `picturePath(version, source)`: a page's `images/<name>/<name>.png`, or undefined for any other source.
- `parseNotesIndex(value)`: the list from untrusted JSON; entries that are not what an index holds are left out, with
  caps on counts and text lengths.
- `shipsIn(release, installed)` and `releasesFor`: a release shows when it is not newer than the installed version. A
  build whose third number is 0 has no release number of its own, so it shows everything of its first two numbers.
- `firstToShow(releases, seen)`: the newest feature not seen, else the newest.

### 3. The main process loads, checks and keeps

`src/main/release-notes/`:

- `notes-source.ts`: `NotesSource.read(relative, maxBytes)`. `webNotes(fetch)`, given Electron's `net.fetch` so the
  system's proxy settings apply, asks only `notesUrl`, with an 8 s
  timeout, `redirect: 'error'`, no credentials, and drops an answer whose stated or real size is over the limit
  (index 512 KB, page 256 KB, picture 8 MB). `folderNotes(dir)` reads the same paths from a folder, refusing anything
  that resolves outside it. `isPng` checks a picture's first bytes; `pageText` takes a page only as plain UTF-8.
- `release-notes.ts`: `ReleaseNotes` with `open()`, `page(version, file)`, `picture(version, source)`,
  `markSeen`, `hasNew()`.
  - The index and a page are loaded fresh, so a corrected note arrives, and fall back to the copy. A picture is
    loaded fresh once each run and taken from the copy after that (decision 8).
  - The copy is the same paths under `<user data>/release-notes/`. Only what passed its check is written.
  - `page` and `picture` refuse a release the installed version does not have, so a newer note cannot be reached by
    asking for it by name.
- `notes-images.ts`: answers `sesh-notes://picture/?v=<version>&src=<source>` with the PNG bytes and the same headers
  Markdown pictures get (`nosniff`, a content policy that lets nothing run), or 404.

Alternative considered: let the renderer load `raw.githubusercontent.com` pictures directly by widening the content
policy. It would let any page shown in the renderer load from that host, with no size or type check and no copy.

### 4. Drawing a page

`WhatsNewDialog` (`src/renderer/src/whats-new/`) draws the page with the Markdown renderer of the Markdown tabs
(`react-markdown`, `remark-gfm`, `safeUrl`, the `document` styles), with its own two parts:

- `img`: when `picturePath` accepts the source, a button holding `<img src="sesh-notes://...">` with the note's alt
  text, which shows the picture large; else the alt text with a "not shown" mark. No other picture source exists.
- `a`: a web link calls `whats-new:open-link`, which checks it is `http(s)` and opens it in the user's browser (the
  same call the agent's pages use outside a sesh); any other link is drawn as plain text.

`react-markdown` draws no raw HTML, so a note cannot bring a script, a frame or a style. The content policy is widened
by one scheme, `sesh-notes:`, for pictures only.

Links open in the system browser and not as a sesh's web window: What's new belongs to no sesh, and may be open with
none.

### 5. Seen, and the dot

`whats-new.json` in the user data folder (`VersionedStore`): `openedIn`, the version of sesh in which What's new last
showed the notes, and `seen`, the features looked at (`<version>/<file>`).

- `hasNew()` is `openedIn !== installed version`. It needs no connection. It is true on the very first start too: for
  a new user everything is new, and the dot is how the dialog is found.
- `open()` sets `openedIn` only when it has a list to show, so the dot stays when nothing could be shown.
- The renderer marks a feature seen when it is chosen. Entries not seen show a dot in the list.
- `whats-new:changed` tells every window when the dot goes. Nothing else happens: no dialog, toast or window by
  itself.

### 6. The dialog

- `Dialog` gains a `large` size. The body is two columns: a `nav` of releases (a heading and buttons, `aria-current`
  on the chosen one, which takes the keyboard as the dialog opens) and the page, each scrolling on its own.
- Previous, Next and the count are in the dialog's actions. Left and right arrows are handled at the window while the
  dialog is open, so they work from a button too; up and down only while the keyboard is in the list, as they scroll
  the page otherwise.
- A picture shown large is a button over the whole window; a click or Esc closes it, and Esc closes the dialog only
  when no picture is large.
- Help: a "What's new" button in the Help dialog's header. The Help button in the top bar shows the dot.

### 7. Tests and offline builds

- `SESH_RELEASE_NOTES_DIR`: a folder used in place of the public repo (`folderNotes`). The end-to-end harness sets it
  to the repo's own `docs/release-notes` for every test, so no test uses the network and the tests see the real notes.
- `SESH_FAKE_VERSION`: the installed version sesh believes it has, for the tests of the version rule and the update
  dot.

### 8. Review fixes

- **Pictures are loaded fresh once each run.** A picture is asked from the source the first time it shows after sesh
  started, and replaces the copy; after that, and with no connection, the copy is used. So a picture retaken or
  repaired under the same name reaches every sesh. A copy is written beside its place and moved into it, and a
  picture counts as a PNG only when it also ends as one, so a copy cut short is never shown and is repaired.
- **A note is never of a newer release than its code.** `notes-in-repo.test.ts` works out the release the code ships
  in (on `main` its number of commits, on a branch one more than `main` has) and fails when the newest note is of a
  later one. It is skipped where git cannot say. The folder's number is still checked by hand just before the merge.
- **The index holds a release and a page once.** `parseNotesIndex` skips repeats, as the dialog tells entries apart
  by release and page.
- **No Windows device names.** `isNotesPath` refuses `con`, `nul`, `com1` and the like as any part of a path, so none
  can become a file of the copy.
- **A page is text when it decodes as UTF-8.** `pageText` uses a decoder that fails on bytes that are not UTF-8,
  and no longer refuses a page that holds the replacement character itself.

## Risks / Trade-offs

- [The notes are public and anyone with write access to the repo changes what every sesh shows] → They are text and
  PNG only, checked by path, size and type, drawn with no HTML, and limited to the releases the user has.
- [GitHub's raw host is slow or blocked] → An 8 s timeout, then the copy. With no copy, the link.
- [`index.json` and `README.md` drift] → The unit test.
- [A note corrected after release is stale in a copy] → The index and pages are loaded fresh each time the dialog
  opens, and each picture once each run.
- [The dot on a first install] → Accepted: it leads to the dialog once.
- [The version rule for builds from the code shows notes of features not merged yet on an old checkout] → Accepted for
  development builds only.

## Open Questions

- Whether a new install should show the dot. Assumed: yes.
- Whether web links in notes should open in the system browser or with the shown sesh's pages. Assumed: the system
  browser.
