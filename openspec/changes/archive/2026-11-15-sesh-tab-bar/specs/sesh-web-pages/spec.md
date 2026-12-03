## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Close a web window from its tab

Each web tab SHALL have a close button whose name and tooltip say that it closes the whole browser window, with every
tab in it. Closing it SHALL close that browser window and remove the tab at once. Where the system does not let sesh
close other apps' windows, the tab SHALL be removed and the window left as it is.

#### Scenario: Close a page

- **GIVEN** a sesh owns a Miro window and a Notion window
- **WHEN** the user clicks the close button on the Miro tab, which says it closes the browser window
- **THEN** the Miro browser window closes, with any other browser tabs the user opened in it
- **AND** the tab bar shows only the Notion tab

## REMOVED Requirements

### Requirement: Forget a web window

**Reason**: The web windows panel is gone, and the owner asked for one action on a web tab: closing it closes the window.
Taking a window out of its sesh while leaving it open is no longer offered.

**Migration**: Close the web tab to close the window. To keep a page, save it as a bookmark from the box that opens web
pages.
