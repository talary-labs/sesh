# Proposal

## Why

Sixteen changes were merged on 2026-12-18 and 2026-12-19. Each was reviewed and fixed on its branch after its specs
were written, and three changed what sesh does with no OpenSpec change at all. An audit held every main spec against
what sesh does now. Most of it is in step. This change closes the gaps the audit found, so the specs say what was
built.

## What Changes

Specs only. Nothing in sesh changes.

Gaps found, each a behaviour sesh has that no requirement said:

- **Background work.** The list of background work says "watching" on the line of a watch, and lists a watch and an
  idle helper while other work keeps the icon shown.
- **Split view.** While a split is shown tiled because the window is too narrow for its columns, a click on the layout
  button changes nothing. While a pane is maximised, a hidden sesh of the same split dragged over it is refused with
  its own words, and the maximised pane cannot be dragged to swap it.
- **Floating splits.** A split's layout, sizes, swaps and maximised pane change only from the window that shows it.
  The Active section of the main window can still add to, take out of, float and dock any split.
- **What's new.** A picture is loaded again the first time it is shown after sesh starts, so a retaken picture
  replaces the copy sesh keeps.
- **Pages panel.** A part after "#" that chooses the page is kept, so such pages are listed apart. The rule that
  hides addresses with a secret is stricter for visited pages than for bookmarks. Reading a long history does not
  keep the owner from using sesh.
- **Markdown tabs.** A second save right after the first, to the same size, is shown (the fix in
  `unit-tests-steady-on-github`).

Purposes put right, as they were stale or never written:

- `sesh-notifications` still named mute and quiet mode, which Do not disturb replaced.
- `agent-opens-markdown`, `agent-opens-bookmarks` and `sesh-markdown` still said "TBD".

Looked at and left as they are, as an existing requirement already covers them:

- `host-ends-at-once`: the sesh host ends at once on Windows. Covered by "Stopping seshes from the icon" in
  `sesh-tray` and the "Stop them" scenario in `sesh-tabs`; nothing the user is promised changed.
- The redraw after a reconnect in `test-pack-optimisation`. Covered by "sesh reconnects to running seshes on start"
  in `seshes-keep-running`.
- The instructions given to the agent at its start in `unit-tests-steady-on-github`: nothing a user sees.

## Capabilities

### Modified Capabilities

- `agent-activity`: what the list of background work says of a watch.
- `sesh-split-view`: the layout button in a narrow window, and drags over a maximised split.
- `floating-splits`: which window may change a split.
- `whats-new`: pictures are loaded again once each time sesh runs.
- `pages-panel`: pages chosen after "#", the stricter secret rule, and a long history.
- `sesh-markdown`: two saves right after each other.

## Impact

The six specs above, and the Purpose of four specs. No code and no tests.

## Out of scope

- The `list-panels` spec, which another change is working on. Its Purpose still says "TBD".
- The Purposes of `bookmarks`, `bookmark-suggestions` and `browser-favourites`, which also say "TBD" but were not
  touched in these two days.
