## Why

A web tab in a sesh stands for a browser window sesh opened for one page. The close button on that tab closes the whole
browser window, so any tabs the user added to that window close too, and their work in them is lost. The owner wants
the close button to close only the page sesh opened.

## What Changes

- Closing a web tab closes only that page's browser tab when its window holds other tabs. The window stays open with
  the user's tabs, and the sesh no longer lists it, as it is no longer the sesh's page.
- When the page is the only tab in its window, closing the web tab closes the window, as today.
- When sesh cannot tell which browser tab is its page, or cannot read the window's tabs at all, it closes nothing: it
  takes the window out of the sesh and shows a short notice that the window was left open because it may hold other
  tabs.
- The close button's name and tooltip say it closes the page's tab, not the whole window. Help says the same.
- Where the system does not let sesh read or close other apps' windows, closing a web tab removes it and leaves the
  window as it is, as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-web-pages`: closing a web window from its tab closes only the page's browser tab when the window holds other
  tabs, and leaves the window open with a notice when that tab cannot be found.

## Out of scope

- Closing a page's tab in a browser window sesh did not open.
- Following which browser tab is the sesh's page when the user moves it to another window.
- Asking before closing.

## Impact

The web tab's close button, its tooltip and the help text change. Closing a web tab may now leave its browser window
open and show a notice.
