## ADDED Requirements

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
