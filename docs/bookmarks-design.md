# Bookmarks: design ideas

Ideas only, not planned yet. Written 2026-11-12 to expand "Agent-aware bookmarks" in `docs/ideas.md`. Nothing here is
decided until it becomes an OpenSpec change.

## What it is for

The owner opens the same tools many times a day: Deskly tickets, Azure DevOps work items, boards and pipelines,
Notion pages, Miro boards, internal dashboards. Today that means finding the page in Edge favourites or asking the
agent, which only knows the address if someone pasted it. Bookmarks give sesh and its agent one shared list of these
places, so either can open the right page in the right sesh by name.

## Two kinds of bookmark

**Plain bookmark.** A name and an address. "Release dashboard" opens one fixed page.

**Smart address (the "intelligent URL").** An address with blanks:

| Name | Address |
| --- | --- |
| Deskly ticket | `https://example.deskly.com/a/tickets/{ticket}` |
| ADO work item | `https://dev.azure.com/{org}/{project}/_workitems/edit/{id}` |
| ADO pipeline run | `https://dev.azure.com/{org}/{project}/_build/results?buildId={run}` |
| Notion search | `https://www.notion.so/search?q={text}` |

- A blank can have a default (`{org=my-org}`), so only the part that changes is asked for.
- When the user opens a smart address, sesh asks for the blanks in a small inline form, pre-filled from the last use.
- A blank is URL-encoded when filled, so a value can never change the address's host or path.
- Pasting a real address into "Save as bookmark" can offer to turn a part of it into a blank (a number in the path is
  the likely one), so smart addresses are made from real pages, not typed from scratch.

## How the user opens one

- **Bookmarks button and a keyboard shortcut** in the sesh header: a search box over names, tags and folders. Typing
  `ticket 4521` matches "Deskly ticket" and fills its one blank from the rest of the text. Enter opens it in the
  shown sesh's browser windows, following the same rules as any sesh web page.
- **Pinned bookmarks** show as small buttons next to "+ Terminal" and "+ Markdown" for the few used all the time.
- **Per folder:** a bookmark can belong to one or more folders (the support folder, a repo, the vault). A sesh in that
  folder lists those first. Bookmarks with no folder show everywhere.

## How the agent uses them

The agent should be able to say "I opened ticket 4521 in Deskly" without knowing Deskly's address scheme.

- `sesh-open --bookmark "Deskly ticket" ticket=4521`, or by position: `sesh-open --bookmark "Deskly ticket" 4521`.
- `sesh-open --bookmarks` prints the list (name, blanks, folders) as text the agent can read. The SessionStart hook
  says the command exists and lists the names that apply to the sesh's folder, so the agent knows them without asking.
- The agent fills blanks from the conversation: a ticket number the user just mentioned, the repo's ADO org and
  project from its git remote.
- The "Pages the agent opens" setting still applies: Always, Ask first or Never. With Ask first, the bar names the
  bookmark: "The agent wants to open Deskly ticket 4521".
- **Suggesting new bookmarks:** when the agent or the user opens the same host and path shape three times in one day,
  sesh offers "Save as a smart address?" with the varying part already a blank. The agent never saves one by itself.

Agent access is read and open only. The agent cannot add, change or delete bookmarks; that keeps a prompt-injected page
from quietly pointing "ADO work item" somewhere else.

## Edge favourites

Edge stores favourites as JSON in `%LOCALAPPDATA%\Microsoft\Edge\User Data\<profile>\Bookmarks` (Chrome, Brave and
Vivaldi use the same format and file name in their own folders, which fits the Chrome-family browsers change).

Two options, which can be built in order:

1. **Browse Edge favourites (recommended first).** A separate "Edge favourites" section in the bookmarks search, read
   live from that file, read only. Nothing to import or keep in step; what the user changes in Edge shows next time.
   Any favourite can be copied into sesh's own list with one click, where it can get blanks, tags and folders.
2. **Import once.** Copy a chosen Edge folder into sesh's list. Simpler to search, but it goes stale and doubles every
   change.

Option 1 also gives the agent `sesh-open --bookmarks --edge`, so "open the Grafana board from my favourites" works with
no setup.

Which Edge profile: the one sesh's Edge windows open in (the last used profile today). A setting can pick another if the
work and personal profiles both matter.

## Where bookmarks are stored

- `%APPDATA%\sesh\bookmarks.json`, a versioned store like the other settings files, so it can be backed up or synced by
  the user with any file sync.
- One optional file per folder, `.sesh/bookmarks.json`, so a repo can carry its team's smart addresses in git. sesh
  shows these as that folder's bookmarks, read only from the UI unless the file is edited.
- No secrets: an address with a token in its query string is refused when saving, with a note saying why.

## Open questions

- Should a bookmark be able to open several pages at once (a "workspace": board, pipeline and dashboard together)? This
  overlaps with session templates in `docs/ideas.md`.
- Should smart addresses also understand pasted text, so pasting a Deskly link anywhere in sesh offers "open as
  Deskly ticket 4521 in this sesh"?
- When the Edge extension idea is built, it could save the current page as a sesh bookmark straight from Edge.

## Suggested build order

1. Plain and smart bookmarks with the search box, stored in `bookmarks.json`.
2. `sesh-open --bookmark` and `--bookmarks`, and the hook text.
3. Browse Edge favourites, read live.
4. Per-folder bookmarks and the `.sesh/bookmarks.json` file.
5. Suggestions from repeated pages.
