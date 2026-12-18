# Spec Delta

## MODIFIED Requirements

### Requirement: A page already open is brought forward

When the agent or a tool opens a page whose address is the one a window of the same sesh was opened on, and that window
is still open, sesh SHALL bring that window forward instead of opening a second one, and the agent SHALL be told it was
already open. While Do not disturb is on for the sesh, sesh SHALL NOT bring the window forward nor select its tab; the
agent SHALL still be told it was already open.

#### Scenario: The same page twice

- **GIVEN** the agent opened an ExoCode review page in its sesh
- **WHEN** the agent opens the same address again
- **THEN** no second window opens
- **AND** the sesh's window on that page comes forward
- **AND** the agent is told the page was already open

#### Scenario: The same page twice during Do not disturb

- **GIVEN** the agent opened a page in its sesh, and Do not disturb is on for that sesh
- **WHEN** the agent opens the same address again
- **THEN** no second window opens and no window comes forward
- **AND** the agent is told the page was already open
