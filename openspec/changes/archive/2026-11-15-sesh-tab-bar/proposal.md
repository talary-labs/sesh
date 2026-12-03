## Why

The top of a sesh has grown one button at a time. One row holds the sesh's name, Mute, buttons to open a terminal, a
Markdown file and bookmarks, pinned bookmarks, Float or Dock for whichever tab is shown, Close, and the app's own
buttons. The tabs only show once there are two of them, and the sesh's web pages live in a separate panel on the right
with its own address box. The owner cannot tell at a glance what belongs to the app, what belongs to the sesh and what
belongs to one tab, and web pages do not feel like part of the sesh at all.

The owner's rule: app-level things top right, sesh-level things on the head bar, tab-level things on the tabs.

## What Changes

- The head bar keeps the sesh's colour, state and name, then two small buttons for the sesh: Mute and Close. The app's
  buttons (New sesh, Notifications, Settings, Help) stay at the right end. Opening things and floating move off the
  head bar.
- A tab bar is always shown under the head bar, even when the sesh has only its conversation. It lists the
  conversation, each terminal, each Markdown file and each web page of the sesh, new tabs at the end.
- Every tab that shows inside sesh has its own float button, which docks it back while it floats; the float shortcut
  keeps acting on the shown tab. Every tab but the conversation has its own close button.
- Web pages become tabs. A web page lives in its own browser window, so it keeps the owner's sign-ins and can never
  dock: its tab is marked as an outside window, clicking it brings that window forward, and its close button closes
  the window.
- A "+" at the end of the tab bar opens a menu: a new terminal with any installed shell, a Markdown file, "Web page or
  bookmark", and the pinned bookmarks for the sesh's folder.
- "Web page or bookmark" opens one box: typing a web address offers to open it, typing words searches bookmarks and
  browser favourites as today. The box also lists the pages open in the sesh, to save one as a bookmark.
- The web windows panel, its hide and show button and the per-sesh memory of it are removed. A choice saved by an
  earlier version is ignored.
- Help, tooltips and empty states describe the new places.

## Out of scope

- Moving tabs by dragging, or tabs that can be renamed.
- Showing web pages inside sesh's own window. They stay in the owner's browser on purpose.
- Taking a web window out of its sesh but leaving it open (the panel's "forget"). Closing the tab closes the window.
- Changes to the session list on the left.

## Capabilities

### Modified Capabilities

- `sesh-tabs`: the head bar holds only the sesh's mute and close and the app's buttons; a tab bar is always shown, with
  per-tab float and close, and a "+" menu to open new tabs.
- `sesh-web-pages`: web pages are tabs of their sesh instead of rows in a panel; one box opens a typed address; closing
  a web tab closes its window; forgetting a window is gone.
- `sesh-terminals`: terminals open from the "+" menu, float from their own tab.
- `sesh-markdown`: Markdown files open from the "+" menu, float from their own tab.
- `bookmarks`: the search box also opens typed web addresses and lists the sesh's open pages; pinned bookmarks move
  into the "+" menu.
- `floating-terminals`: the conversation floats and docks from its own tab instead of the header.

## Impact

The top of every sesh looks different; the owner's habits of clicking header buttons move to the tab bar. Saved
seshes, workspaces, bookmarks and settings from earlier versions keep loading.
