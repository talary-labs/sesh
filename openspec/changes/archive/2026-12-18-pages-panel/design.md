## Context

sesh has bookmarks (named addresses, some with blanks), reads the favourites of the browser it opens pages in, and
has a search box that opens a page in a sesh. It does not know which pages the owner really uses. The browser does: its
history holds every page with a visit count and the time of the last visit.

The browsers sesh supports are all built on Chromium. Each keeps the history of a profile in a file named `History`,
an SQLite database, in the profile folder. Table `urls` has one row per address: `url`, `title`, `visit_count`,
`typed_count`, `last_visit_time` (microseconds since 1601) and `hidden`. The browser holds a lock on the file while it
runs.

## Goals / Non-Goals

**Goals:**

- Read the history while the browser runs, cheaply, with no new dependency, without ever writing to it.
- Turn a long noisy history into a short list of sites and pages worth opening again.
- One list and one search for bookmarks, favourites and history.
- Keep the history private: on this computer, off by a setting, hidden from the agent unless allowed.

**Non-Goals:**

- Other browsers than the one sesh opens pages in. Firefox keeps its history in another form.
- Patterns in the history that become smart addresses (step 2).
- Replacing the search box that opens a page in a sesh.

## Decisions

### Read a copy of the History file with the built-in SQLite module, on a thread of its own

The reader makes a private folder with a random name in the computer's temporary folder
(`sesh-history-<random>`), and a worker thread copies `History` into it, opens the copy read-only with `node:sqlite`
(`DatabaseSync`), runs one query, closes it and deletes the copy. The main thread removes the folder once the worker
has ended. The main thread only looks up the file's size and waits, so the window never waits for the disk.

- Proven before the design: Electron 42.11.18 runs Node 24.19, and `node:sqlite` creates, writes and reads a database
  in sesh's main process (checked in the sandbox). On real profiles of about 61 MB and 8,000 to 14,000 rows, with the
  browser running, a copy took 25 to 86 ms and the read 41 to 128 ms.
- Measured with the worker on a made-up 60 MB file of 14,000 rows: the read takes about 70 ms, and the longest stall
  of the main thread during it is 14 ms (taking the rows over from the worker).
- The worker's code is a short text of plain JavaScript run with `eval: true`, so it runs the same in a development
  build, a packed build and the unit tests, with nothing for the bundler to place.
- The temporary folder is used, and not sesh's data folder, because sesh's data folder roams and may be synced or
  backed up. At start sesh removes copy folders older than 10 minutes (a sesh that runs now may be reading) and the
  copies an earlier build kept in its data folder.
- A file larger than 200 MB is not copied; the panel says the history is too large to read.
- A second request while a read runs gets the same read. A read that failed is not kept, so the next open tries
  again. A read that worked is kept while the file's size and change time are the same, or for 30 seconds.
- The journal file is not copied. Chromium does not use write-ahead logging for this file, so the main file is
  consistent except during a write; a read that fails then is reported as "could not be read just now".
- `last_visit_time` is too large for a JavaScript number, so the query divides it by 1000 in SQL.
- Alternative: open the live file read-only with `immutable=1`. Rejected: it reads a file another process is writing,
  and a wrong flag could take a lock the browser then waits on. A copy can never touch the browser.
- Alternative: `better-sqlite3`. Rejected: a native dependency to build per platform, for something Node now ships.

The profile is found as for favourites: the browser's user data folder, then the profile named last used in
`Local State`, else `Default`. `SESH_BROWSER_DATA` moves the folder for tests.

### Read on open, keep for a moment

The reader is asked when the panel opens, never per keystroke. It takes at most 20,000 rows, the last visited first.
Main judges the rows 500 at a time, letting other work in between, and keeps the pages for the same rows for an hour.
It sends the panel at most 5,000 pages, the most used, with every pinned page among them. The panel groups them once
for a list and its pins, prepares the texts for searching once, and each key typed only compares.

### Pure rules in `src/shared/pages.ts`

All judgement is in pure functions, unit tested on made-up data. The owner tunes them later by using the feature.

- `cleanAddress`: drops a plain anchor and the query parts that only track (`utm_*`, `fbclid`, `gclid` and the
  like), and lowers the host. A part after `#` that starts with `/`, `!` or `@`, or holds a `/`, is a route of the app
  and stays. The result is the page's key, so repeats merge. A page opens at the real address of its last visit, not at
  the key.
- `visitedSecret`: stricter than the rule for bookmarks, which is not changed. A visited address is left out when the
  bookmarks' rule refuses it, when a part of its path or of its fragment looks generated (32 or more hex characters, a
  run of 20 or more mixed letters and digits, or 32 or more characters with capitals, small letters and digits), when a
  query part is named like a key, a code or a signature (`state`, `code`, `otp`, `pin`, `ticket`, `hash`, `sig`, `key`,
  `session`, `sid`, `auth`, `jwt`, `password`, or any name that ends in `key`, `token` or `secret`), or when it is a
  signed link (`sv` with `se`, `sp` or `sr`). Better to hide a harmless page than to show a secret.
- `noiseReason`: an entry is left out when it is hidden by the browser, is not `http` or `https`, is longer than 600
  characters without its tracking parts or has a query longer than 200, may hold a secret, has a sign-in host
  (`login.`, `sso.`, `auth.`, `accounts.` and the like), has a whole path part that is a sign-in, redirect or one-time
  word (`login`, `oauth2`, `callback`, `authorize`, `saml`, `reset`, `verify`, `confirm`, `magic-link`, `invite`,
  `activate`, `unsubscribe`), has a query part that carries a return address or a sign-in step (`redirect_uri`,
  `returnUrl`, `SAMLRequest`), is a search result (a search site, or a path part `search`, with a filled search word),
  or was visited once, never typed, more than 14 days ago.
- `pageScore`: `log2(1 + visits + 3 x typed) x 0.5^(age in days / 14)`. The logarithm stops a page visited a thousand
  times from hiding the rest; the half-life of 14 days is "often and lately in one score".
- A bookmark adds 1.5 and a favourite 0.75 to the score, so pages the owner chose are listed even when never visited.
  Two bookmarks that differ only in an anchor both stay.
- `groupBySite`: the site is the host without `www.`. A site's score is the sum of its five best pages, so a news site
  with a thousand pages visited once does not come first.
- `searchPrepared`: every word must be in the name or the address. Quality 3 when the site starts with the first
  word, 2 when a word of the name does, else 1. Order is quality first, then score.

### Pins

Pins are a list of `{ kind: 'site' | 'page', key }` in `page-pins.json` in sesh's data folder (a `VersionedStore`),
at most 200. They are separate from a bookmark's own pin, which puts it in the "+" menu.

### The panel

A `<dialog>` opened with `showModal`, so Escape and focus work as in every other dialog. The dialog element fills the
window and is see-through; the box sits under the top bar at the right. A mouse press that lands on the dialog element
itself is a click outside and closes it. The dialog kind `pages` is added to the store's one-dialog-at-a-time state.

Shortcut: Ctrl+Shift+P, free in sesh and not used by the agent in the terminal.

Opening: a bookmark without blanks opens through the bookmarks path when a sesh is shown (so its use is recorded),
else through `pages:open` with no sesh, which hands the address to the browser. A bookmark with blanks is handed to the
existing search box, which asks the blanks. A history page opens through `pages:open`.

### Settings and the agent

Two settings: `pagesFromHistory` (on) and `agentSeesHistory` (off). The second one decides only what sesh gives the agent. It
is not a lock: the agent runs as the owner and could read the browser's files itself, and the option says so. The agent path is the existing bookmark list
command with a new target: `sesh-open --bookmarks --history [words]`. It answers the same filtered pages the panel
shows, at most 50, or a refusal when the owner has not allowed it. The agent's instructions name the option in one
sentence and say it works only when the owner allowed it.

## Risks / Trade-offs

- [The filter hides a page the owner wants] → Rules are whole-part matches, so `/login-guide/` is kept. The owner can
  bookmark any page, and a bookmark is never filtered.
- [The filter lets noise through] → The score keeps one-off noise low, and step 2 will learn from real use.
- [The copy is read mid-write] → The read fails cleanly, the panel says so and still lists bookmarks and favourites.
- [A 60 MB copy on each open] → Only when the file changed and at most once per 30 seconds, on a thread of its own.
- [The history is sensitive] → Never logged, never stored, the copy is in a private temporary folder and deleted at
  once, what may be a secret is filtered strictly, and sesh gives the agent nothing by default.

## Open Questions

Decided by the owner's defaults unless they say otherwise: the existing search box stays beside the panel; a smart
address is not offered with no sesh shown; the history part is on at first.
