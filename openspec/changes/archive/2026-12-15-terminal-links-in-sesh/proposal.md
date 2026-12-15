# Proposal

## Why

When the user Ctrl+clicks a link the agent wrote, the page opens twice: once in a plain browser window, and a moment later again as a web window of the sesh. sesh opens the link in the default browser, and the agent's program also opens it the standard way for tools, which sesh shows in the sesh. The user wants one page, with the other pages of the sesh.

## What Changes

- A link the user Ctrl+clicks in a sesh's terminal opens as a web window of that sesh, as a page the agent opens does. No question shows first, also with "Ask first": the click is the user's yes.
- With "Never open in sesh" the link opens in the default browser, as before.
- When the agent or a tool asks for the same page in the same sesh within two seconds of the click, sesh does not open it again.

## Capabilities

### Modified Capabilities

- `sesh-terminal`: links open with the sesh's pages instead of in a plain browser window.
- `agent-opens-pages`: a page the user just clicked is not opened a second time.

## Impact

- The terminal's link handling and the handling of pages the agent opens.
- The end-to-end test of links in the terminal.
