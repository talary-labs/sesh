## Why

When the agent in a sesh wants the owner to see a page (an ExoRelease page, a pull request, a pipeline run), it only
writes a link in the chat. The owner then copies it and opens it by hand, and the page lands in an Edge window that
belongs to no sesh, so it does not come forward with the sesh or step back when they switch. sesh already gives each
sesh its own web windows; the agent and the tools it runs should be able to use them.

## What Changes

- The agent in a sesh can open a web page, and the page opens as one of that sesh's web windows by itself.
- Each conversation is told how to do this, so the agent opens pages instead of only writing links. It is told again
  after the conversation is cleared or replaced.
- Tools started from a sesh (by its agent or in its terminals) that open a page in "the browser" the standard way open
  it in the sesh too.
- A page the sesh already has open is brought forward instead of opened twice.
- A new setting, "Pages the agent opens", with three choices: "Always open in sesh" (the default), "Ask first" and
  "Never open in sesh" (the page opens the normal way, outside sesh).
- With "Ask first", the sesh shows the request, naming the page, and the owner opens it or dismisses it.
- The agent is told what happened: opened, already open, waiting for the owner, opened outside sesh, or why not.
- The way the agent asks sesh is built so a later change can let it open other things the same way (for example a
  Markdown file in a sesh viewer), each with its own setting.

## Capabilities

### New Capabilities

- `agent-opens-pages`: the agent in a sesh, and tools started from the sesh, open web pages as the sesh's own web
  windows, governed by the "Pages the agent opens" setting.

### Modified Capabilities

None. Opening, listing, tagging and bringing forward a sesh's web windows stay as `sesh-web-pages` describes them.

## Out of scope

- Tools that open a browser their own way and ignore the standard way of naming a browser. Their pages still open
  outside sesh. A tool can be changed to follow the standard way; the Exo tools need that change on Windows, which is
  their own work.
- Opening files, such as Markdown, in sesh. A later change adds that through the same way of asking.
- A per-sesh choice. The setting applies to every sesh.
- Letting a sesh open a page in another sesh.

## Impact

The agent's environment in a sesh and in its terminals, sesh's settings, and the web windows of a sesh. Nothing changes
for the owner's own Edge windows or for pages they open themselves.
