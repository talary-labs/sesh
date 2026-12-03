## Why

sesh opens a sesh's web pages only in Microsoft Edge. Owners who live in Chrome, Brave, Vivaldi or Opera have their
logins, password managers and bookmarks there, so a page sesh opens in Edge is signed out and feels foreign. And when the
agent builds or checks a web app, it sometimes needs a page in a particular browser (to compare, or because a site only
works in one), which today it cannot ask for.

## What Changes

- sesh opens a sesh's web pages in Chrome, Brave, Vivaldi or Opera as well as Edge. Each works as Edge does today: a new
  window of the owner's normal browser that belongs to the sesh, is tagged with the sesh, comes forward and steps back
  with it, floats across screens with it, and comes back after a restart.
- A new setting, "Browser for web pages", lists only the browsers installed on this computer. Edge is the default.
- The agent can open one page in a named browser instead of the one in Settings. When that browser is not installed,
  the page opens in the browser from Settings and the agent is told so.
- Each conversation is told it can name a browser, and which browsers this computer has.
- A sesh can hold windows of more than one browser at a time, and its list says which browser each window is in.
- A window restored after a restart opens again in the browser it was in.
- Profiles stay as they are with Edge today: sesh does not pick a profile. Each browser opens the page in the profile it
  last used, with that profile's logins.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-web-pages`: pages open in the browser chosen in Settings, from the Chrome family; a sesh can hold windows of
  several browsers; sesh never touches any browser window it did not open for a sesh.
- `agent-opens-pages`: the agent can name the browser for one page, and is told which browsers it can name.
- `sesh-restore`: a web window that is opened again after a restart opens in the browser it was in.

## Out of scope

- Firefox, Safari and any browser outside the Chrome family.
- Choosing a profile, per sesh or per page.
- A different browser per sesh, or picking the browser for one page from sesh's own address box. The setting applies to
  every sesh; only the agent names a browser for one page.
- Moving an open window from one browser to another.
- Changing the computer's default browser, or which browser opens pages when "Pages the agent opens" is "Never open in
  sesh" (those open the normal way, as today).

## Impact

The web windows of every sesh, sesh's settings, the command the agent uses to open pages, the text each conversation is
told at its start, and restoring web windows after a restart. Browser windows the owner opened themselves are never
touched, in any browser.
