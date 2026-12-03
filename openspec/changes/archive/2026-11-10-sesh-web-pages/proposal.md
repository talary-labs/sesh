# Proposal

## Why

Most of the work around a sesh happens in web apps: Deskly, Azure DevOps, Notion, Miro, internal tools. Today those
pages are browser windows with nothing to say which task they belong to, so they pile up across the screens and the
owner has to hunt for the right ones each time they move from one sesh to another.

These pages need the owner's own browser. An earlier test showed that a browser built into sesh fails the company
sign-in, and that remote-controlling Edge breaks the bot checks some sign-ins use. Pages opened in the owner's normal
Edge work for everything: their profile, their logins, company sign-in and their password managers. So sesh opens
pages in that Edge, as ordinary Edge windows, and only keeps track of which windows belong to which sesh and where they
sit.

## What Changes

- **A sesh can own web windows.** From a sesh, the owner types or pastes a web address and sesh opens it in their
  normal Edge, in a new Edge window that belongs to that sesh. The window is a normal Edge window, with the owner's
  profile, logins and tabs.
- **A sesh lists its web windows.** Each sesh shows the Edge windows it owns, by their title. From the list the owner
  can bring a window forward or forget it. Forgetting a window takes it out of the sesh and leaves it open in Edge.
- **Switching seshes brings their windows forward.** Switching to a sesh brings all of its Edge windows forward, on the
  screens and in the places where they were. The other seshes' Edge windows step back by being minimised. A setting
  lets the owner keep other seshes' windows as they are instead of minimising them.
- **Closed windows leave the sesh.** When the owner closes one of a sesh's windows in Edge, it disappears from the
  sesh's list.
- **Other Edge windows are never touched.** Edge windows that sesh did not open, such as the owner's everyday browsing,
  are never moved, minimised or brought forward.
- **Windows first.** All of this works on Windows. Where the system does not let one app bring another app's windows
  forward (Linux under Wayland), sesh still opens and lists a sesh's web windows.

- **You can tell which sesh a web window belongs to.** Every Edge window owned by a sesh carries a small tag with the
  sesh's name in the sesh's own colour, the same colour as its tab and list entry. In Alt+Tab and the taskbar all Edge
  windows look alike, so without this the windows of different seshes cannot be told apart.

**Out of scope for this change** (see `docs/ideas.md`):

- bringing a sesh's web windows back after a restart: change 6, `restore-after-restart`
- the agent opening a page in its own sesh (P2)
- moving a window to another sesh (P2)
- embedded windows docked beside the terminal, and docked Edge windows (P2 and Ideas)
- a sesh extension for Edge, and knowing which tabs or pages a window holds (P2 and Ideas)
- links clicked in the conversation: they still open in the default browser, as today
- browsers other than Edge, and macOS

## Capabilities

### New Capabilities

- `sesh-web-pages`: opening web pages for a sesh in the owner's normal Edge, the list of a sesh's web windows, bringing
  them forward and stepping other seshes' windows back when switching seshes, and leaving every other Edge window
  alone.

### Modified Capabilities

None. Switching seshes keeps its existing behaviour in `sesh-tabs`; what happens to web windows on a switch is added in
`sesh-web-pages`.

## Impact

- sesh needs Edge installed to open web pages. If it is missing, sesh says so. Everything else in sesh works without
  it.
- Edge windows belong to Edge: they stay open when a sesh is closed or sesh quits.
- Full window control on Windows. On Linux under Wayland, windows open and are listed but cannot be brought forward or
  stepped back. macOS later.
- Change 6 (`restore-after-restart`) builds on the windows a sesh owns and where they sit.
