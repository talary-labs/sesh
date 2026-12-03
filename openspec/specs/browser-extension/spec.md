# browser-extension Specification

## Purpose
sesh's own browser extension for Edge and Chrome: each sesh's pages live in its own tab group, and the sesh's tab bar lists, selects and closes exactly those tabs.

## Requirements

### Requirement: Install sesh's browser extension

sesh SHALL ship a browser extension for Edge and Chrome. Settings SHALL explain how to install it (loading it unpacked
from a folder sesh names) and SHALL offer to open that folder and copy its path. sesh SHALL make itself reachable by the
extension for the current user, without administrator rights. The extension SHALL send sesh only the tabs and tab
groups of each browser window (their addresses, titles and group names) and their changes, never page contents.

#### Scenario: Installing

- **GIVEN** the extension is not installed
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says it is not connected, explains how to load it unpacked, and offers to open
  its folder and copy the folder's path

#### Scenario: Connected

- **GIVEN** the user loaded the extension in Edge and sesh is running
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says it is connected in Microsoft Edge

### Requirement: A sesh's pages open in its own tab group

While the extension is connected in the browser a page opens in, sesh SHALL open a sesh's page in that sesh's tab
group: as a new tab of the sesh's group when it has one in that browser, else in a new window, in a new group.

#### Scenario: The first page

- **GIVEN** the extension is connected in Edge, and the sesh "support" has no web pages
- **WHEN** the user opens Miro in the sesh
- **THEN** Miro opens in a new Edge window, in a tab group named "support" in the sesh's colour

#### Scenario: The next page

- **GIVEN** the sesh "support" has a tab group with Miro in it
- **WHEN** the user opens Notion in the sesh
- **THEN** Notion opens as a new tab in the same group

### Requirement: A sesh's groups are named after it

A sesh's groups SHALL be named after the sesh and coloured with the browser's group colour nearest the sesh's colour,
and SHALL follow the sesh's name. When sesh starts again while the browser kept running, a group named after exactly one
open sesh SHALL be that sesh's again.

#### Scenario: Two seshes

- **GIVEN** the extension is connected in Edge
- **WHEN** the user opens a page in the sesh "support" and another in the sesh "billing"
- **THEN** each page is in a group named after its own sesh, in that sesh's colour

#### Scenario: sesh starts again

- **GIVEN** the sesh "support" has a group in Edge, and sesh closes while Edge keeps running
- **WHEN** sesh starts again with "support" open
- **THEN** the "support" group's tabs show in the sesh's tab bar again

### Requirement: A sesh's tab bar lists exactly the tabs in its groups

While the extension is connected, a sesh's tab bar SHALL list one web tab for each browser tab in the sesh's groups,
wherever those groups are, in the browser's order, each by its page title (its address until it has one), and SHALL
follow tabs opening, closing, moving and changing title. A tab the user drags into a sesh's group SHALL join the sesh;
a tab dragged out of it SHALL leave the sesh. Tabs in no group or in other groups SHALL NOT show.

#### Scenario: A tab dragged into the group

- **GIVEN** the sesh "support" has a group with Miro, and the user has their own Inbox tab in the same window
- **WHEN** the user drags the Inbox tab into the "support" group
- **THEN** the sesh's tab bar shows Miro and Inbox

#### Scenario: A tab dragged out of the group

- **GIVEN** the sesh "support" has a group with Miro and Notion
- **WHEN** the user drags Notion out of the group
- **THEN** the sesh's tab bar shows only Miro

#### Scenario: The user's own tabs

- **GIVEN** the sesh "support" has a group with Miro, and the same window holds the user's own tabs
- **WHEN** the user looks at the sesh
- **THEN** the tab bar shows only Miro

### Requirement: Without the extension, windows show as before

Without the extension, or while it is not connected in a browser, each web window of a sesh in that browser SHALL show
as one web tab, as before. Windows sesh opened while the extension was not connected SHALL keep showing that way.

#### Scenario: The extension is not connected

- **GIVEN** the extension is not installed, and a sesh owns an Edge window with a Miro tab and a Notion tab
- **WHEN** the user looks at the sesh
- **THEN** the tab bar shows one web tab for that window, titled after its selected tab

#### Scenario: The extension goes away

- **GIVEN** the sesh "support" has a group with Miro and Notion in a window sesh opened
- **WHEN** the extension is turned off
- **THEN** the sesh's tab bar shows that window as one web tab

### Requirement: Select and close one browser tab

While the extension is connected, clicking a web tab that stands for a browser tab SHALL select that tab in the browser
and bring its window forward. Its close button SHALL close exactly that browser tab, and say so in its tooltip; when it
was the window's last tab, the browser closes the window as it does for its own close button.

#### Scenario: Select a tab

- **GIVEN** the sesh's group holds a Miro tab and a Notion tab, Miro selected
- **WHEN** the user clicks the Notion web tab
- **THEN** Edge selects the Notion tab and the window comes forward

#### Scenario: Close one tab

- **GIVEN** the sesh's group holds a Miro tab and a Notion tab
- **WHEN** the user clicks the close button on the Notion web tab
- **THEN** only the Notion browser tab closes, and the tab bar shows the Miro tab

### Requirement: Showing a sesh collapses the other seshes' groups

While the extension is connected, showing a sesh SHALL collapse the tab groups of every other sesh and expand the shown
sesh's groups, in every window of that browser. Groups that belong to no sesh SHALL be left as they are. This SHALL NOT
bring any browser window forward or take the keyboard from sesh, beyond what switching sesh already does. A group that
cannot be collapsed or expanded SHALL be left as it is, with no message.

#### Scenario: Switching sesh

- **GIVEN** an Edge window holds the group of the sesh "support", open, and the group of the sesh "billing", collapsed
- **WHEN** the user shows "billing" in sesh
- **THEN** the "support" group collapses and the "billing" group expands, and sesh keeps the keyboard

#### Scenario: The owner's own groups

- **GIVEN** an Edge window holds the group of the sesh "support" and a group "Reading" the owner made
- **WHEN** the user shows another sesh
- **THEN** the "support" group collapses and the "Reading" group stays as it is

### Requirement: Move a page to a sesh from the browser

While the extension is connected, right-clicking a web page (an http or https address) in the browser SHALL offer
"Move to sesh", listing every open sesh by name. Picking a sesh SHALL move that page's tab into the sesh's group in the
same window, making a group for the sesh there, named and coloured after it, when it has none in that window. The tab
SHALL then show in that sesh's tab bar, and leave the tab bar of a sesh it was in before.

#### Scenario: Into a group in the same window

- **GIVEN** an Edge window holds the group of the sesh "support" and the owner's own Inbox tab
- **WHEN** the user right-clicks the Inbox page and picks Move to sesh, then "support"
- **THEN** the Inbox tab moves into the "support" group and shows in the sesh's tab bar

#### Scenario: A window without the sesh's group

- **GIVEN** the sesh "support" has no group in the Edge window holding the owner's own Inbox tab
- **WHEN** the user moves the Inbox page to "support"
- **THEN** a new group named "support", in the sesh's colour, holds the Inbox tab in that window, and the tab shows in
  the sesh's tab bar

#### Scenario: From one sesh to another

- **GIVEN** the sesh "support" has a group holding Miro, and the sesh "billing" is open
- **WHEN** the user moves the Miro page to "billing"
- **THEN** Miro leaves the "support" tab bar and shows in the "billing" tab bar

### Requirement: The Move to sesh list follows the seshes

The Move to sesh list SHALL follow seshes opening, closing and being renamed. Two open seshes of the same name SHALL
show their folders' names beside it. Pages that are not web pages SHALL NOT
offer it.

#### Scenario: The list follows the seshes

- **GIVEN** the seshes "support" and "billing" are open
- **WHEN** the user renames "billing" to "invoices" and closes "support"
- **THEN** Move to sesh lists only "invoices"

#### Scenario: Not a web page

- **GIVEN** the extension is connected and a sesh is open
- **WHEN** the user right-clicks the browser's own settings page
- **THEN** the menu has no Move to sesh

#### Scenario: Two seshes of the same name

- **GIVEN** two open seshes are both named "Refund", one in the folder "support" and one in "billing"
- **WHEN** the user right-clicks a web page and opens Move to sesh
- **THEN** the list shows "Refund (support)" and "Refund (billing)"

### Requirement: A sesh's groups come back after the browser restarts

While the extension is connected, sesh SHALL keep each open sesh's group tabs (their pages and order). When the browser
comes back without a sesh's groups and the sesh is open, sesh SHALL bring each of its groups back in a new window, in a
group named and coloured after the sesh, with its tabs in their order, each on the page it was on. A tab the browser
still lists as recently closed SHALL come back with its history; other tabs SHALL come back without history.

#### Scenario: Pages moved on

- **GIVEN** the sesh "support" has a group with Miro and a Notion tab the owner navigated to a second Notion page
- **WHEN** the PC restarts, and the owner starts Edge and sesh with "support" open
- **THEN** a new Edge window holds a "support" group with Miro and the second Notion page, in that order, and both show
  in the sesh's tab bar

#### Scenario: A recently closed tab

- **GIVEN** Edge still lists the sesh's Miro tab as recently closed
- **WHEN** the group comes back
- **THEN** the Miro tab comes back with its back and forward history

### Requirement: The browser's own restore is not doubled

When the browser brings a sesh's group back by itself, sesh SHALL take that group for the sesh and SHALL NOT open the
sesh's pages again. Without the extension, a sesh's windows SHALL come back as before, each on its first page.

#### Scenario: The browser reopens its last session

- **GIVEN** the sesh "support" has a group in Edge, and Edge reopens its last session when it starts
- **WHEN** Edge and sesh start again with "support" open
- **THEN** the group Edge reopened is the sesh's, and no second window opens

#### Scenario: The extension is not there

- **GIVEN** the sesh "support" owned an Edge window opened through the extension, and the extension is now removed
- **WHEN** Edge and sesh start again with "support" open
- **THEN** the window opens again on its first page, as before

### Requirement: The extension connects on Linux

On Linux, sesh SHALL make itself reachable by its extension in Edge, Chrome and Chromium for the current user, without
administrator rights and without any extra program to install. Settings SHALL show whether it is connected, as on
Windows. On systems other than Windows and Linux, Settings SHALL say the extension is not supported there yet.

#### Scenario: Connected on Linux

- **GIVEN** sesh runs on Linux and the user loaded the extension in Chrome
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says it is connected in Google Chrome

#### Scenario: Another system

- **GIVEN** sesh runs on a system other than Windows or Linux
- **WHEN** the user opens Settings
- **THEN** the Browser extension section says the extension works on Windows and Linux only for now
