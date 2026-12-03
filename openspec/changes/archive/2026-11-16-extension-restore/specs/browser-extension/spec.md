## ADDED Requirements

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
