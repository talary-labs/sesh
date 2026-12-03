## Context

A web tab stands for a browser window (Edge, Chrome and the other Chromium browsers) that sesh opened for one page.
`WebWindows.close` takes the window out of its sesh and asks the platform's `BrowserWindowControl` to close it; on
Windows that posts `WM_CLOSE` to the window, which closes every tab in it. Browsers do not expose their tabs through
the window functions sesh uses, but every Chromium browser publishes its tab strip through Windows UI Automation (the
accessibility interface screen readers use): each tab is a `TabItem` element named after its page title, holding a
close button that supports the Invoke pattern.

## Goals / Non-Goals

**Goals:**

- Closing a web tab closes only the page's browser tab when its window holds other tabs.
- A window with only the page in it closes as today.
- When the tab cannot be told apart, nothing closes and the user is told why.
- Only windows sesh owns are ever read or touched; the window UI never names a native handle.

**Non-Goals:**

- Following a page's tab across windows (a tab dragged out stays the user's, as today).
- Reading tab addresses. UI Automation gives tab titles only, without the browser's own debugging interface.

## Decisions

### One control call decides and acts

`BrowserWindowControl.close(window)` becomes `closePage(window, title): Promise<ClosePageOutcome>`, with the outcomes
`window-closed`, `tab-closed` and `left-open`. The control reads the tab strip, closes the window when it holds one tab,
invokes the close button of the one tab named `title` when it holds more, and closes nothing otherwise. Keeping the
whole decision in the control means one helper run per close on Windows and no tab objects crossing a process boundary.

`WebWindows.close` checks the window is still the owned, open window (handle and process id), takes it out of its sesh
and emits `changed` first, so the tab leaves the tab bar at once, then awaits `closePage` and returns the outcome.
`web:close` returns it; the renderer shows a notice on `left-open`. The window id is the only thing the renderer sends,
as today, so it can never name another window.

On systems where sesh cannot see other apps' windows (Linux today), a web window has no browser window reference, so
`WebWindows.close` never calls the control and returns `removed`: the tab is taken out and nothing is shown, as today.
The limited control's `closePage` resolves `left-open` should it ever be called.

### PowerShell with the .NET UI Automation client, not koffi

The tab strip is read by a short PowerShell script run with `-NoProfile -NonInteractive -EncodedCommand`, using
`System.Windows.Automation` from `UIAutomationClient`. The script text is fixed; the window handle reaches it through an
environment variable. It prints the tab names as one JSON line, then reads from its input the index of the tab to close
(or -1), presses that tab's close button and prints `closed` or `notfound`. The page title never reaches the script:
sesh chooses the tab in TypeScript (`choosePageTab`), so the matching is unit tested and shared with the fake control,
and one helper run both reads and closes.

- koffi is already used for window functions, but UI Automation is a COM interface: calling it through koffi means
  declaring vtables, VARIANTs and BSTRs by hand for a dozen methods, which is a lot of untestable code for one click.
- PowerShell 5.1 ships with every Windows sesh supports, and starting it with the UI Automation assembly takes about
  0.5 s here. A close is a single click whose tab already left the tab bar, so that wait is not seen; it only delays
  the notice in the rare `left-open` case.
- The script runs with a 10 s timeout; a timeout, a missing PowerShell or any error counts as `left-open`.

When the window holds one tab, sesh sends -1 and posts `WM_CLOSE` itself as before, after checking the handle still
names the same open window, so the common case does not depend on the browser's close button.

### Finding the tab

Tabs are the `TabItem` elements of the browser window, found by walking its control view without entering `Document`
elements, so ARIA tabs inside web pages are never counted.

The title sesh follows is the window title, and a tab's name is its page title, but neither is the bare page title:

- A tab's name can carry additions after " - ", such as Edge's "- Memory usage - 20.3 MB" or Chromium's
  "- Audio playing". A tab stands for its whole name and for its name cut before each " - ", so a page title that has
  " - " in it still matches whole.
- Edge titles a window holding several tabs "Boards and 3 more pages", in the user's language, so the words after the
  page title cannot be matched.

Compared without case, a tab whose name stands for the title exactly wins. Only when none does, a tab whose name
stands for the start of the title, followed by a space, matches. Either way exactly one tab must match; none or
several mean `notfound`. The match's close button is its last `Button` descendant with the Invoke pattern, as the close
button sits after the tab's other controls and its name is localised.

UI Automation reports process id 0 for Chromium windows, so the helper cannot check the window's process itself.
sesh checks the handle still names the same process's open window just before it sends the index, the last moment
before the button is pressed.

Known limit: a browser window's title is its selected tab's title, so after the user selects a tab of their own in the
window, the web tab shows that tab's title and its close button closes that tab. The web tab says which title it closes
in its tooltip, so this matches what the user sees.

### Afterwards, the window is not the sesh's

After `tab-closed` the window holds only the user's tabs, so it leaves the sesh like a closed window: no tag, no
stepping back, not saved for restore. After `left-open` it leaves the sesh the same way, and the notice says so.

### The fake control gains tabs

`FakeBrowserWindowControl` windows gain a list of tab titles (one, the page, when opened). End-to-end tests add tabs
through a new test request, `web:test-add-tab`, and can rename a tab so none matches. `closePage` follows the same three
rules, so the e2e tests check each outcome, the notice and the tooltip.

## Risks / Trade-offs

- A browser that changes how it publishes tabs to UI Automation makes every multi-tab close `left-open`. Nothing is lost:
  the window stays open and the notice says so. The hand check with real Edge covers today's builds.
- The single-tab case also needs the helper to count tabs. If PowerShell cannot run at all, single-tab windows are left
  open with the notice instead of closing; this is the safe side of the trade, as the approved design asks.
- Two tabs with the same title (the user duplicated the page) are `notfound`: sesh cannot tell which is its own.
