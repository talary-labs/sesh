# Design

## Context

`terminal-controller.ts` sent a clicked link to `shell.openExternal`. Claude Code also acts on the click and opens the address through `BROWSER`, which is `sesh-open`, so `AgentPages.handle` opened a second copy in the sesh's browser group.

## Decisions

- The renderer sends the click with its tab id on a new channel, `terminal:open-link`. The main process takes the sesh from the tab id and calls `AgentPages.openClicked`. `shell:open-external` had no other user and is removed.
- `openClicked` follows the "Pages the agent opens" setting except that "Ask first" opens at once. It uses `showOpen` first, so a page already open comes forward. When the sesh cannot take the page, it opens outside.
- `AgentPages` keeps the time of each click by sesh and address. `handle` answers `already-open` for the same sesh and address within 2000 ms and opens nothing. Entries older than that are dropped on the next click. An injected clock makes this testable.
- Only click-then-agent is covered. The agent's open comes after the click, as it starts a process first.

## Risks

- A tool that opens the same page in the same sesh within two seconds of a click, on purpose, is not shown a second copy. The page is open already, so nothing is lost.
