## Context

Builds on `bookmarks`, on `main`: the `Bookmarks` service (`applicable`, `open`), `secretIn`, `suggestBlanks` and its
naming of blanks, `parseTemplate`, `fillTemplate` and `escapeBraces` (`template.ts`), the bookmark form (`BookmarkForm`,
dialog `bookmark-form`), and the `AgentRequestsBar` above a sesh's tabs. Pages open through `web:open` (the owner's
address box), the agent's `page` handler (`AgentPages.handle`, opened in or outside sesh), `agent-requests:open` (Ask
first accepted), and `Bookmarks.open` (bookmarks and favourites from the search box). The owner builds without plan
review; decisions are made here.

## Goals / Non-Goals

**Goals:** count opens by shape per day, offer at the third, prefill the form with blanks where the pages differed, let
the owner decline for the day or for good, a setting to turn it off.

**Non-Goals:** history across days, the browser's history, agent-facing suggestions.

## Decisions

### 1. Where opens are counted

`BookmarkSuggestions.noteOpen(seshId, address)` is called from three places, and only for pages a bookmark did not
open:

- `web:open` in `ipc.ts`, when the page opened (the owner's address box);
- the agent's `page` handler in `index.ts`, when `AgentPages.handle` answers `opened`, `already-open` or
  `opened-outside` (so Always, Never and already open count);
- `agent-requests:open` in `ipc.ts`, when an Ask first page without a label opened.

Bookmark opens are never reported: `Bookmarks.open` does not call it, and the agent's bookmarks go through
`AgentPages.handle` from `AgentBookmarks`, not through the `page` handler, and carry a label on Ask first.

- Why no `PageOpens` emitter or `fromBookmark` flag: since bookmark opens are not counted at all, the three call sites
  are simpler than an event with a flag. `AgentPages` is unchanged.
- Already open (brought forward) counts: the owner went to that page again.
- A page noted for a sesh that has closed meanwhile is not counted (`isOpen`).

### 2. Shape of an address

`shapeOf(address)` in `src/shared/bookmarks/shape.ts`: lower-cased host, then the path segments with each segment that
`suggestBlanks` would offer (digits, GUID, long hex) replaced by `*`, then the sorted query parameter names (values
dropped), fragment dropped. `https://example.deskly.com/a/tickets/4521?tab=notes` becomes
`example.deskly.com/a/tickets/*?tab`. Skipped: addresses where `secretIn` finds something (checked with their braces
escaped), and addresses a bookmark that applies to the sesh opens (`Bookmarks.covers`, using `templateMatches`: the
template is filled with a marker per blank, read as a URL, and each marker becomes `[^/?#&]+` in a regular expression
matched against the address as a URL).

### 3. Counting per day, in memory

`BookmarkSuggestions` (`src/main/bookmarks/bookmark-suggestions.ts`) keeps, for the current local date, per shape: the
distinct addresses seen (up to 3 kept) and the count, for at most 5,000 kinds of page a day (the longest unseen go
first). At the first open on a new date everything resets. Counts live in memory only. The shape ignores a trailing
`/`, and `templateMatches`, `decodeSegment` and `uniqueNames` are shared with the bookmarks code (`template.ts`,
`suggest.ts`).

- Why memory: no extra file written on every page open, and a restart losing part of a day's count costs at most one
  late offer. Alternative: persist counts. Rejected for the writes and for keeping a list of visited pages on disk.

### 4. The offer

At the third counted open of a shape that day, when the setting is on, the shape is not declined, and no offer for it
was made today, an offer `{ id, seshId, shape, label, draft }` is added and sent on `bookmark-suggestions:changed`.

- `label`: host and path with `*` shown as `...`, as in the spec's example.
- `draft` (`draftFromPages` in `shape.ts`): built from the kept addresses. Path segments and query values that differ
  between them become blanks, named by `suggest.ts`'s `pathBlankName` and `blankName` (query values by parameter name),
  made unique; parts that are the same stay literal, with their braces escaped.
  The draft's name: the host's second-level label, capitalised, then the first blank's name ("Deskly ticket" from
  `example.deskly.com` and `ticket`; "Azure workitem" from `dev.azure.com`), editable in the form. Pages opened
  from a favourite are marked `fromBookmark` too, since `Bookmarks.open` opens both.
- `plain` comes from the draft (no blank in it), and a fragment every page had is kept.
- No part differs (the same address three times): the draft is a plain bookmark named from the site and the last path
  segment ("Example dashboard"); the bar text is "You opened <address> 3 times today. Save it as a bookmark?". The page
  title was left out: the web window may have closed by then, and the owner names it in the form anyway.
- One offer per sesh is shown at a time; a newer one replaces an older one in the same sesh. Offers of closed seshes are
  dropped (`keepOnly`, as for requests).

### 5. Answers

- "Save as smart address..." (or "Save as bookmark..."): opens `BookmarkForm` with the draft, and removes the offer. The
  form saves through `bookmarks:save` as usual; cancelling saves nothing.
- "Not now": removes the offer; the shape is marked offered for today, so no offer again that day.
- "Don't suggest this again": adds the shape to `declined` in `<userData>/bookmark-suggestions.json` (`VersionedStore`,
  version 1, field `declined`, at most 1,000 shapes, oldest dropped).

IPC: `bookmark-suggestions:list`, `bookmark-suggestions:answer(id, 'save' | 'later' | 'never')` returning the draft for
`save`, and the `bookmark-suggestions:changed` event. Checked in `validate.ts`.

### 6. The bar

`BookmarkSuggestionBar` sits under `AgentRequestsBar` above the terminal of the shown sesh, in a quieter style (the
`Lightbulb` icon, muted background) so it is not mistaken for a request from the agent. Buttons with text and icons:
"Save as smart address..." (`BookmarkPlus`), "Not now" (`Clock`), "Don't suggest this again" (`BellOff`), each with a
tooltip. Tooltip on the text: the three addresses seen.

### 7. The setting

`suggestBookmarks: boolean`, default `true`, added at the end of `Settings` and parsed like `restoreOnStart`. Settings,
Bookmarks section: checkbox "Suggest bookmarks" with help "When you open three pages of the same kind in a day, such as
three tickets, sesh offers to save them as one smart address. The agent never saves bookmarks." Turning it off drops
the shown offers at once.

### 8. The agent

Nothing is added to the protocol or the instructions. Offers are only drawn in the renderer and answered through IPC
that the agent's programs cannot reach.

## Risks / Trade-offs

- [Noisy offers on busy days] → One per shape per day, "Not now", "Don't suggest this again", and the setting.
- [A shape too broad, such as every page on a site with one numeric segment] → The draft shows exactly what will be a
  blank, and the owner edits it before saving.
- [Pages opened in the browser directly are not counted] → Out of scope; sesh cannot see them.
- [A one-digit page number is not a changing part] → A path segment counts as changing from two digits up, as for
  blank suggestions, so `/items/1`, `/items/2` and `/items/3` are three kinds of page and are never offered. Real ids
  are longer; a single digit is more often a version or a step.
- [Pages differ only in their fragment or parameter order] → Nothing would become a blank, so no offer is made.
- [A random token in a path] → Such pages are not counted, so the token never reaches the offer, the form or the
  declined kinds kept on disk.
