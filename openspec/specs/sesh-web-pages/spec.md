# sesh-web-pages Specification

## Purpose
Letting a sesh own the web pages that go with its task, opened in the owner's normal Edge with all their logins, so
switching to a sesh brings its pages forward and puts the other seshes' pages out of the way.

## Requirements

### Requirement: Open a web page for a sesh

From a sesh, the user SHALL be able to type or paste a web address into the box that also searches bookmarks, and have
it open in a new window of their normal browser (the one chosen in "Browser for web pages") that belongs to that sesh.
When the typed text is a web address, the box SHALL offer to open it as its top result. The window SHALL use the user's
own browser profile, with their logins, company sign-in and password managers.

#### Scenario: Open a page

- **GIVEN** a sesh is shown
- **WHEN** the user pastes the address of a Deskly ticket into the box and presses Enter
- **THEN** a new window of the chosen browser opens on that ticket
- **AND** the page appears as a web tab of the sesh

#### Scenario: Open a page by shortcut

- **GIVEN** a sesh is shown and its terminal has the keyboard
- **WHEN** the user presses the web page shortcut, types "notion.so" and presses Enter
- **THEN** a new window opens on notion.so and the page appears as a web tab of the sesh

#### Scenario: Already signed in

- **GIVEN** the user is signed in to Azure DevOps with their company account in their normal Edge
- **WHEN** they open an Azure DevOps page for a sesh
- **THEN** the page opens signed in, without asking them to sign in again

#### Scenario: Password manager available

- **GIVEN** the user's password manager is installed in their normal Edge
- **WHEN** they open a sign-in page for a sesh
- **THEN** the password manager offers to fill it, as it does in any Edge window

#### Scenario: Address typed without its beginning

- **WHEN** the user types "notion.so" and confirms
- **THEN** the page opens as a secure web address for notion.so

#### Scenario: Not a web address

- **GIVEN** no bookmark matches "refund for 4821"
- **WHEN** the user types "refund for 4821" and presses Enter
- **THEN** sesh says it is not a web address
- **AND** no window is opened

#### Scenario: Edge is already open

- **GIVEN** Edge is already open with the user's own windows
- **WHEN** the user opens a page for a sesh
- **THEN** the page opens in a new window of its own
- **AND** the user's other Edge windows are left as they were

#### Scenario: The same page in two seshes

- **GIVEN** two seshes, A and B
- **WHEN** the user opens the same address for A and then for B
- **THEN** each sesh owns its own window for that page

### Requirement: The browser must be available

When the chosen browser is not installed, a page SHALL open in Edge, or in another supported browser when Edge is not
installed either, and the box that opens web pages SHALL name the browser pages will open in. When no supported browser
is installed, or the browser cannot be started, sesh SHALL say so in plain words, naming the browser, and SHALL NOT add
anything to the sesh's list. Everything else in sesh SHALL keep working.

#### Scenario: Edge not installed

- **GIVEN** no supported browser is installed (none of Edge, Chrome, Brave, Vivaldi and Opera), and the user never
  changed the setting
- **WHEN** the user opens a web page for a sesh
- **THEN** sesh says Microsoft Edge was not found and how to install it
- **AND** the sesh's list of web windows is unchanged

#### Scenario: Edge not installed, Chrome is

- **GIVEN** Edge is not installed and Chrome is, and the user never changed the setting
- **WHEN** the user opens the box that opens web pages and opens a page
- **THEN** the box says pages open in Chrome
- **AND** the page opens in a new Chrome window that belongs to the sesh

#### Scenario: The chosen browser does not start

- **GIVEN** the user chose Chrome, and Chrome fails to open a window
- **WHEN** the user opens a web page for a sesh
- **THEN** sesh says Chrome did not open a window
- **AND** the sesh's list of web windows is unchanged

### Requirement: A sesh lists its web windows

Each sesh SHALL show the web windows it owns as tabs in its tab bar, each by its window title; these web tabs are the
sesh's list of web windows. A web tab SHALL be marked as an outside window, say in its tooltip which browser it is in,
and have no float button. The tabs SHALL follow title changes. Until a window has a title, its tab SHALL show the
address it was opened on.

#### Scenario: Titles in the list

- **GIVEN** a sesh owns a Notion window and a Miro window
- **WHEN** the user looks at the sesh
- **THEN** the tab bar shows both windows by their titles, each marked as an outside window

#### Scenario: The title changes

- **GIVEN** a sesh owns a window on a Deskly ticket list
- **WHEN** the user opens a ticket in that window
- **THEN** the window's tab shows the new title

#### Scenario: Hiding the panel

- **GIVEN** an earlier version of sesh kept a sesh's web windows panel hidden
- **WHEN** the user opens that sesh
- **THEN** its web pages show as tabs like any other sesh's, and nothing can be hidden

#### Scenario: No web windows yet

- **WHEN** the user looks at a sesh that owns no web windows
- **THEN** the tab bar shows no web tabs, and the "+" menu offers to open a web page

### Requirement: A web window shows which sesh it belongs to

Every web window that belongs to a sesh SHALL carry a visible tag naming its sesh (title, or folder until there is a
title) in the sesh's colour. The tag SHALL stay with its window when the window moves, is resized, minimised or
restored, and SHALL go away when the window leaves the sesh. The tag SHALL get out of the way while the pointer is
near it, so it never hides what is under it. Edge windows that belong to no sesh SHALL get no tag.

#### Scenario: Telling two seshes' windows apart

- **GIVEN** sesh "Ticket 4821" and sesh "Release 2.14" each own an Edge window
- **WHEN** the user looks at the two Edge windows side by side
- **THEN** each shows a tag with its own sesh's name and colour

#### Scenario: The tag follows its window

- **GIVEN** a web window with its tag
- **WHEN** the user drags the window to another screen and minimises it
- **THEN** the tag moves with it and is hidden while it is minimised

#### Scenario: The tag gets out of the way

- **GIVEN** a web window with its tag over the window's tabs
- **WHEN** the user moves the pointer to the tab under the tag
- **THEN** the tag fades out and the tab can be seen and clicked
- **AND** the tag comes back when the pointer moves away

#### Scenario: The title arrives later

- **GIVEN** a web window of a sesh whose conversation has no title yet
- **WHEN** the conversation gets the title "Ticket 4821 refund"
- **THEN** the tag changes from the folder name to "Ticket 4821 refund"

### Requirement: Each sesh has its own colour

Each sesh SHALL have a colour, shown on its Active entry, on the header while it is shown, on its entry in its folder
group once it is closed, and on the tags of its web windows, so the user can match a web window to its sesh at a
glance. Seshes open at the same time SHALL get colours that are easy to tell apart, and a sesh SHALL keep its colour
while it exists.

#### Scenario: Matching by colour

- **GIVEN** three open seshes
- **WHEN** the user looks at the Active section and at the web windows' tags
- **THEN** each sesh's Active entry and its windows' tags share one colour, different from the other two seshes

#### Scenario: The shown sesh's colour

- **GIVEN** a sesh is shown
- **WHEN** the user looks at the header
- **THEN** the header shows the same colour as the sesh's Active entry and its windows' tags

### Requirement: Bring a web window forward

The user SHALL be able to bring any of a sesh's web windows forward by clicking its tab. The window SHALL come forward on
the screen and in the place where it was, and SHALL be restored first if it was minimised. The tab shown inside sesh
SHALL stay as it was.

#### Scenario: A window behind others

- **GIVEN** a sesh's Notion window is hidden behind other windows on the second screen
- **WHEN** the user clicks its tab
- **THEN** the Notion window comes to the front on the second screen, in the same place
- **AND** the sesh keeps showing the tab it showed before

#### Scenario: A minimised window

- **GIVEN** one of a sesh's windows is minimised
- **WHEN** the user clicks its tab
- **THEN** the window is restored to where it was and comes to the front

#### Scenario: Its screen is gone

- **GIVEN** a sesh's window was on a screen that has since been disconnected
- **WHEN** the user clicks its tab
- **THEN** the window comes to the front on a screen that is still connected

### Requirement: A window closed in Edge leaves the sesh

When the user closes one of a sesh's windows in Edge, the window SHALL disappear from the sesh's list, without the user
doing anything in sesh.

#### Scenario: Close a window in Edge

- **GIVEN** a sesh owns two web windows
- **WHEN** the user closes one of them in Edge
- **THEN** the sesh's list shows only the other window

#### Scenario: Edge is quit

- **GIVEN** a sesh owns two web windows
- **WHEN** the user quits Edge altogether
- **THEN** the sesh's list shows no web windows

### Requirement: Switching to a sesh brings its web windows forward

When the user switches to a sesh, all of that sesh's web windows SHALL come forward, each on the screen and in the place
where it was, including windows that were minimised. The keyboard SHALL stay with the sesh's conversation.

#### Scenario: Windows on two screens

- **GIVEN** sesh A owns a window on the first screen and a window on the second screen
- **WHEN** the user switches to sesh A
- **THEN** both windows come forward, each on its own screen in the place where it was

#### Scenario: Windows that were stepped back

- **GIVEN** sesh A's windows were minimised when the user switched to sesh B
- **WHEN** the user switches back to sesh A
- **THEN** sesh A's windows are restored to where they were

#### Scenario: Typing still goes to the conversation

- **GIVEN** sesh A owns web windows
- **WHEN** the user switches to sesh A with the keyboard
- **THEN** sesh A's windows come forward
- **AND** typing goes to sesh A's conversation

#### Scenario: A window moved by the user

- **GIVEN** the user moved one of sesh A's windows to the second screen
- **WHEN** the user switches to sesh B and back to sesh A
- **THEN** that window comes forward on the second screen, where the user left it

### Requirement: Other seshes' web windows step back

When the user switches to a sesh, the web windows of every other open sesh SHALL be minimised, so only the shown sesh's
windows stay in view. This SHALL also happen when the shown sesh owns no web windows. When the shown sesh is in a
split, the other seshes of that split are shown too: their web windows SHALL NOT be minimised, and the windows of every
open sesh outside the split SHALL be. A pane hidden while another is maximised is not shown.

#### Scenario: Switching from A to B

- **GIVEN** sesh A and sesh B each own web windows, and A is shown
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised
- **AND** sesh B's windows come forward

#### Scenario: A sesh with no web windows

- **GIVEN** sesh A owns web windows and sesh B owns none
- **WHEN** the user switches to sesh B
- **THEN** sesh A's windows are minimised

#### Scenario: Switching to a split

- **GIVEN** a split of A and B, and a sesh C in no split, each owning web windows, with C shown
- **WHEN** the user switches to A
- **THEN** C's windows are minimised
- **AND** A's and B's windows are in view

#### Scenario: Moving between panes

- **GIVEN** a split of A and B is shown, each owning web windows, and A has the keyboard
- **WHEN** the user gives B's pane the keyboard
- **THEN** A's windows are not minimised

### Requirement: Setting to keep other seshes' windows in view

The user SHALL be able to turn off the stepping back of other seshes' windows. With it off, switching to a sesh SHALL
still bring its windows forward, and SHALL leave every other sesh's windows where they are. The choice SHALL be kept for
next time.

#### Scenario: Stepping back turned off

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** the user switches from sesh A to sesh B
- **THEN** sesh B's windows come forward
- **AND** sesh A's windows are not minimised

#### Scenario: The choice is kept

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** sesh is closed and opened again
- **THEN** stepping back is still off

### Requirement: Other browser windows are never touched

sesh SHALL only bring forward, minimise or move browser windows it opened for a sesh and that are still in a sesh's
list. Every other window of every browser SHALL be left exactly as the user has it.

#### Scenario: Everyday browsing

- **GIVEN** the user has their own Edge window open for everyday browsing
- **WHEN** the user switches between seshes
- **THEN** that window is never minimised, moved or brought forward by sesh

#### Scenario: A tab dragged out

- **GIVEN** a sesh owns an Edge window with two tabs
- **WHEN** the user drags one tab out of it into a new Edge window
- **THEN** the new window does not belong to any sesh
- **AND** the sesh still owns the original window

#### Scenario: The user's own windows in another browser

- **GIVEN** a sesh owns Chrome windows, and the user has their own Brave and Chrome windows open
- **WHEN** the user switches between seshes
- **THEN** the user's own Brave and Chrome windows are never minimised, moved or brought forward by sesh

### Requirement: Web windows outlive their sesh

A sesh's web windows SHALL stay open in Edge when the sesh is closed or when sesh quits. Closing a sesh SHALL NOT close,
minimise or move its web windows. While a sesh is closed, its windows SHALL have no tag and SHALL NOT be stepped back or
brought forward. When a closed sesh is reopened while sesh is still running, its windows that are still open SHALL
belong to it again.

#### Scenario: Closing a sesh

- **GIVEN** a sesh owns two web windows
- **WHEN** the user closes the sesh
- **THEN** both windows stay open in Edge where they were
- **AND** neither shows a tag

#### Scenario: Reopening a closed sesh

- **GIVEN** a closed sesh owned two web windows, and the user has since closed one of them in Edge
- **WHEN** the user reopens the sesh without restarting sesh
- **THEN** the window still open is in the sesh's list again, with its tag
- **AND** the closed one is not

#### Scenario: Quitting sesh

- **GIVEN** open seshes own web windows
- **WHEN** the user closes sesh
- **THEN** every one of those windows stays open in Edge

### Requirement: Systems that do not allow bringing windows forward

Where the system does not let one app bring another app's windows forward or minimise them, sesh SHALL still open web
pages in Edge and list a sesh's windows there.

#### Scenario: Pages still open and are listed

- **GIVEN** sesh runs on a system that does not let it bring other apps' windows forward
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in a new Edge window
- **AND** the window appears in the sesh's list

### Requirement: Choose the browser for web pages

Settings SHALL have a "Browser for web pages" choice, listing only the supported browsers installed on the computer:
Microsoft Edge, Google Chrome, Brave, Vivaldi and Opera. The default SHALL be Edge. A line beside it SHALL say what it
does. The choice SHALL apply to the next page opened, and SHALL be kept for next time.

#### Scenario: Only installed browsers are listed

- **GIVEN** Edge and Chrome are installed, and Brave, Vivaldi and Opera are not
- **WHEN** the user opens Settings
- **THEN** "Browser for web pages" lists Microsoft Edge and Google Chrome, and nothing else

#### Scenario: The default

- **GIVEN** the user has never changed "Browser for web pages"
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in Edge

#### Scenario: Choosing Chrome

- **GIVEN** the user chose Google Chrome in "Browser for web pages"
- **WHEN** the user opens a web page for a sesh
- **THEN** the page opens in a new Chrome window that belongs to the sesh

#### Scenario: The chosen browser was uninstalled

- **GIVEN** the user chose Brave, and Brave has since been uninstalled
- **WHEN** the user opens Settings
- **THEN** "Browser for web pages" says Brave is no longer installed and pages open in Edge
- **AND** a web page opened for a sesh opens in Edge

### Requirement: Every supported browser works like Edge

A web window in any supported browser SHALL behave exactly as an Edge window does: it is listed in its sesh, tagged with
its sesh, brought forward and stepped back with its sesh, floats on the screens where it was, leaves the sesh when it is
closed in its browser, and outlives its sesh.

#### Scenario: A Chrome window steps back

- **GIVEN** sesh A owns a Chrome window and sesh B is shown
- **WHEN** the user switches from sesh A to sesh B
- **THEN** sesh A's Chrome window is minimised
- **AND** it comes forward in its old place when the user switches back to sesh A

#### Scenario: A Vivaldi window closed in Vivaldi

- **GIVEN** a sesh owns a Vivaldi window
- **WHEN** the user closes that window in Vivaldi
- **THEN** it leaves the sesh's list

### Requirement: A sesh holds windows of several browsers

A sesh SHALL be able to own windows of different browsers at the same time, and SHALL treat them all as its own. Its
list SHALL say which browser each window is in.

#### Scenario: Edge and Chrome in one sesh

- **GIVEN** a sesh owns an Edge window, and the agent opened a page in Chrome for it
- **WHEN** the user looks at the sesh's list of web windows
- **THEN** it lists both windows, each saying its browser
- **AND** switching away from the sesh steps both windows back

#### Scenario: Changing the setting keeps open windows

- **GIVEN** a sesh owns an Edge window
- **WHEN** the user changes "Browser for web pages" to Opera
- **THEN** the Edge window stays in the sesh
- **AND** the next page opened for the sesh opens in Opera

### Requirement: Browser profiles are left to the browser

sesh SHALL NOT choose a browser profile. Each browser SHALL open a sesh's page in the profile it would use for a new
window opened by hand, with that profile's logins, and the list SHALL show the page's title without the profile name.

#### Scenario: The last used profile

- **GIVEN** the user's Chrome has a "Work" profile and a "Personal" profile, and "Work" was used last
- **WHEN** a page is opened in Chrome for a sesh
- **THEN** it opens in the "Work" profile, signed in as that profile is
- **AND** the sesh's list shows the page's title without "Work"

### Requirement: Close a web window from its tab

Each web tab SHALL have a close button whose name and tooltip say that it closes the page's browser tab. Closing it
SHALL remove the web tab at once. When the page is the only tab in its browser window, the window SHALL close. When the
window holds other tabs, only the tab showing the page's title SHALL close; the window SHALL stay open with the other
tabs and SHALL no longer belong to the sesh. When sesh cannot find that tab, or cannot read the window's tabs, it SHALL
close nothing, take the window out of the sesh, and show a notice that the window was left open because it may hold
other tabs. Where the system does not let sesh close other apps' windows, the tab SHALL be removed and the window left
as it is.

#### Scenario: Close a page

- **GIVEN** a sesh owns a Miro window and a Notion window, and the Miro window holds only the Miro page
- **WHEN** the user clicks the close button on the Miro tab, which says it closes the page's tab
- **THEN** the Miro browser window closes
- **AND** the tab bar shows only the Notion tab

#### Scenario: Close a page whose window holds the user's tabs

- **GIVEN** a sesh owns a Miro window, and the user opened two more tabs in it
- **WHEN** the user clicks the close button on the Miro tab
- **THEN** only the Miro browser tab closes
- **AND** the window stays open with the user's two tabs
- **AND** the sesh no longer lists the window, and switching seshes no longer moves it

#### Scenario: The page's tab cannot be found

- **GIVEN** a sesh owns a Miro window that holds other tabs, and none of its tabs shows the title the Miro tab shows
- **WHEN** the user clicks the close button on the Miro tab
- **THEN** no browser tab or window closes
- **AND** the Miro tab leaves the tab bar
- **AND** a notice says the window was left open because it may hold other tabs

### Requirement: Web windows follow the pane with the keyboard

When a split is shown, the web windows of the sesh whose pane has the keyboard SHALL come forward, as switching to a
sesh brings its windows forward. Giving another pane the keyboard SHALL bring that sesh's web windows forward, in front
of the web windows of the split's other seshes, and the keyboard SHALL stay in the pane. Where the user's browser shows
each sesh's pages as a named group of tabs, the groups of every sesh in the shown split SHALL be open.

#### Scenario: The other pane's windows come forward

- **GIVEN** a split of A and B is shown, A has the keyboard, and a web window of A covers a web window of B
- **WHEN** the user clicks in B's pane
- **THEN** B's web window comes in front of A's
- **AND** typing goes to B's agent

#### Scenario: A sesh joins the shown split

- **GIVEN** sesh A is shown, and sesh B's web windows are minimised
- **WHEN** the user makes a split of A and B
- **THEN** B's web windows come back into view

#### Scenario: A sesh leaves the shown split

- **GIVEN** a split of A and B is shown, each owning web windows, and A has the keyboard
- **WHEN** the user takes B out of the split
- **THEN** B's web windows are minimised, as those of any sesh that is not shown

#### Scenario: Windows kept in view by the setting

- **GIVEN** the user turned off stepping back other seshes' windows
- **WHEN** the user takes B out of the shown split
- **THEN** B's web windows are not minimised

#### Scenario: A pane is maximised

- **GIVEN** a split of A and B is shown, each owning web windows
- **WHEN** the user maximises A
- **THEN** B's web windows are minimised, as those of any sesh that is not in view
- **AND** they come back into view when the user shows all panes again
