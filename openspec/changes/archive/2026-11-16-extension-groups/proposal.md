## Why

Each sesh keeps its pages in its own browser tab group, but a browser window can hold several seshes' groups side by
side. When the owner switches sesh, the other seshes' groups stay open in the tab strip and crowd out the pages of the
sesh they are working in. And a page the owner opened by hand, outside any sesh, can only join a sesh by being dragged
into that sesh's group, which needs the group to be in the same window and open.

## What Changes

- Showing a sesh collapses the other seshes' tab groups in the browser and expands the shown sesh's groups. Only groups
  that belong to a sesh change; groups the owner made themselves are left as they are. This does not bring any browser
  window forward or take the keyboard from sesh. A group that cannot be collapsed or expanded is left as it is, with no
  message.
- Right-clicking a web page in the browser shows "Move to sesh", with one entry per open sesh. Picking a sesh moves
  the tab into that sesh's group in the same window, making the group when the sesh has none there yet. The tab then
  shows in that sesh's tab bar. The list follows seshes as they open, close and are renamed. Only web pages (http and
  https) offer it.
- The extension asks for one more browser permission (its own right-click menu items), so the owner reloads it once.
- Settings and Help explain both.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `browser-extension`: other seshes' groups collapse when a sesh is shown, and a page can be moved into a sesh's group
  from the browser's right-click menu.

## Out of scope

- An item on the tab strip's own right-click menu: browsers do not let an extension add one, so Move to sesh is on the
  page's right-click menu.
- A setting to turn collapsing off.
- Moving a page to a sesh that is not open.
- Exact restore of each tab's page after a restart (a later change).

## Impact

The extension, its protocol with sesh, sesh switching, Settings and Help. The owner reloads the unpacked extension once.
