## Why

The owner opens the same places many times a day: Deskly tickets, Azure DevOps work items, boards and pipelines,
Notion pages, Miro boards, internal dashboards. Today that means hunting through the browser's favourites, or asking the
agent, which only knows an address if someone pasted it. Most of these pages differ only by a number (ticket 4521, work
item 88213), so a plain favourite is not enough either.

sesh and its agent should share one list of these places, so either can open the right page in the right sesh by name,
and fill in the part that changes.

## What Changes

- **Bookmarks.** A bookmark is a name and a web address. It opens in the shown sesh's web windows, in the browser chosen
  in Settings, as if the owner had typed the address.
- **Smart addresses.** A bookmark's address can have blanks, such as the ticket number in a Deskly address. A blank
  can have a default. Opening a smart address asks for its blanks in a small form, filled in from the last time. What is
  typed into a blank can never change which site or page the address points at.
- **Save as bookmark.** A bookmark can be saved from any web window of a sesh or from a pasted address. When the address
  holds a part that looks like it changes (a number in the path), sesh offers to make that part a blank.
- **Search box.** A Bookmarks button in the sesh header, with a keyboard shortcut, opens a search over bookmark names,
  tags and folders. Typing "ticket 4521" finds "Deskly ticket" and fills its blank with 4521.
- **Pinned bookmarks.** A few bookmarks can be pinned; they show as small buttons in the sesh header, beside the buttons
  that open terminals and Markdown files.
- **Bookmarks per folder.** A bookmark can belong to one or more folders (the support folder, a repo, the notes vault).
  A sesh in that folder, or below it, lists those first. Bookmarks with no folder show everywhere.
- **Bookmarks that travel with a folder.** A folder can carry a bookmarks file of its own, for example a repo with its
  team's smart addresses kept in git. sesh shows them as that folder's bookmarks and never changes the file.
- **Managing bookmarks.** A Bookmarks window, reached from Settings and from the search box, adds, edits, deletes, pins,
  tags and assigns folders.
- **No secrets.** An address that carries what looks like a password, key or token is refused when saved, with a note
  saying why.
- **The agent can use bookmarks.** The agent can list the bookmarks that apply to its sesh and open one by name, filling
  its blanks from the conversation. Each conversation is told this, with the names that apply to its folder. The
  agent cannot add, change or delete a bookmark.
- **"Pages the agent opens" still applies.** With "Ask first", the request names the bookmark: "The agent wants to open
  Deskly ticket 4521".
- **Browser favourites.** The search box has a section for the favourites of the browser sesh opens pages in, read
  fresh each time and never changed. Any favourite can be copied into sesh's bookmarks with one click. The agent can
  list them too.

## Capabilities

### New Capabilities

- `bookmarks`: the owner's bookmarks and smart addresses: saving, the search box, pinned bookmarks, bookmarks per folder
  and from a folder's own file, managing them, and the refusal of addresses that carry secrets.
- `agent-opens-bookmarks`: the agent lists and opens bookmarks by name under "Pages the agent opens", and is told which
  bookmarks apply to its sesh.
- `browser-favourites`: the favourites of the browser sesh opens pages in, browsed and searched in sesh, copied into
  sesh's bookmarks, and listed for the agent.

### Modified Capabilities

None. The existing setting "Pages the agent opens" and the Ask first request are reused as they are; the new
behaviour is specified in `agent-opens-bookmarks`.

## Out of scope

- Suggesting new bookmarks from pages opened often (the change `bookmark-suggestions`).
- A bookmark that opens several pages at once.
- Recognising a pasted address as a smart address ("open as Deskly ticket 4521").
- Saving a bookmark from inside the browser.
- Importing favourites into sesh as a one-off copy of a whole folder. Favourites are browsed live instead.
- Choosing which browser profile's favourites are shown. sesh uses the profile its pages open in.
- Changing favourites from sesh.
- Blanks in the site name of an address.
- Opening a bookmark in a browser other than the one chosen in Settings.

## Impact

The sesh header, a sesh's web windows panel, Settings, the help dialog, a new Bookmarks window, what each conversation
is told at its start, and the command the agent uses to open things in its sesh.
