## Why

sesh sees a browser window only from the outside: one web tab per window, titled after whichever browser tab is
selected. Tabs the owner opens in that window are invisible to sesh, so the tab bar does not show what the sesh really
has open, and sesh cannot close one browser tab for sure. The agent also cannot tell which page the owner means when
they say "this ticket" or "this PR".

## What Changes

- sesh gets its own browser extension for Edge and Chrome. It tells sesh which tabs and tab groups each browser
  window holds (each tab's address and title, and their changes), and opens, groups, selects and closes tabs when sesh
  asks. It never sends page contents.
- While the extension is connected, each sesh keeps its pages in its own browser tab group, one per window it uses,
  named after the sesh in the sesh's colour. Pages sesh opens for a sesh go into its group. A tab the owner drags into
  the group joins the sesh; a tab dragged out leaves it.
- A sesh's tab bar lists exactly the tabs in its groups. Clicking one selects that browser tab and brings its window
  forward. Closing one closes exactly that browser tab.
- Without the extension, or while it is not connected, everything works as today: one web tab per window, and closing
  it closes the page's tab or window as before.
- The agent can ask sesh which page the owner is looking at in this sesh, with a command beside `sesh-open`. sesh
  answers with the page's address and title, and nothing else. A setting chooses whether sesh tells the agent always,
  asks the owner first (the default), or never tells. The agent reads the page itself, with the Claude browser
  extension.
- Settings get a Browser extension section: how to install the extension, whether it is connected and in which
  browser, and the setting for telling the agent which page the owner looks at. Help explains both.

## Capabilities

### New Capabilities

- `browser-extension`: sesh's own browser extension, its connection to sesh, a tab group per sesh, the group's tabs in
  the tab bar, and selecting and closing exactly one tab.
- `agent-sees-page`: the agent asks which page the owner is looking at, as the owner's setting allows.

### Modified Capabilities

None. Web windows without the extension keep every requirement of `sesh-web-pages`.

## Out of scope

- Collapsing other seshes' groups when switching sesh.
- Moving a tab to another sesh from its right-click menu.
- Restoring the exact page each tab was on after a restart.
- Publishing the extension in the Edge or Chrome stores: it is loaded unpacked for now.
- sesh reading page contents. The agent uses the Claude browser extension for that.
- Browsers other than Edge and Chrome.

## Impact

A new browser extension in the repository, and a small helper program that sesh registers for the current user so the
browsers can reach sesh. The tab bar, Settings and Help change, and seshes get one new command for the agent.
