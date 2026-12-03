## MODIFIED Requirements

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
