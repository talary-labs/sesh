## Why

The owner opens the same pages again and again: a board, a pipeline, a wiki page, a ticket queue. sesh knows only the
few of them the owner saved as bookmarks by hand. The browser already knows all of them, because it keeps a history,
but that history is long and noisy, and sesh does not use it. The owner wants one place in sesh that shows the pages
they really use, without first saving each one.

## What Changes

- A Bookmarks button in the top bar, beside New sesh, opens a panel. The panel has a search box at the top with the
  cursor in it. It closes on Escape or on a click outside it.
- The panel shows pages grouped by site: one line per site, the most used site first, and under it the pages of that
  site that the owner visits often or visited lately.
- The pages come from three places: the owner's bookmarks in sesh, the favourites of the browser sesh opens pages in,
  and the history of that same browser. A page known from more than one place shows once.
- One search covers all of them, by name and by address, best match first.
- A pin keeps a site or a page at the top.
- A bookmark stays what it is today: a named address that can have blanks. A visited page that is not a bookmark can be
  saved as one from its line.
- A page opens in the shown sesh, as pages do today. With no sesh shown it opens in the browser, outside sesh.
- The history is noisy, so sesh leaves out what the owner does not mean to open again: sign-in and redirect pages,
  search results, pages visited once long ago, very long addresses, and addresses that look as if they hold a secret.
- Privacy: the history is read on this computer, is never changed and is never sent anywhere. A setting turns the
  history part off. sesh gives the history to the agent only when the owner allows it in Settings, and that is off at first.

Out of scope:

- Reading any browser other than the one sesh opens pages in.
- Learning patterns from the history to suggest smart addresses. That is a later change.
- Changing the search box that opens a web page in a sesh, or the search of the list of seshes.
- Changing, clearing or syncing the browser's history.

## Capabilities

### New Capabilities

- `pages-panel`: the panel of the pages the owner uses, by site, from bookmarks, favourites and the browser's history,
  with search, pins, saving a visited page as a bookmark, and the privacy rules for the history.

### Modified Capabilities

- `agent-opens-bookmarks`: the agent can list the pages of the browser's history, only when the owner allows it.

## Impact

- The top bar gets one more button, and the keyboard shortcuts get one more entry.
- Settings gets two options, and Help gets one paragraph.
- sesh reads one more file of the browser's profile, read-only.
- The agent's page command gets one more option.
