# Spec Delta

## MODIFIED Requirements

### Requirement: Done is shown until the user looks

When the agent of an open sesh finishes a turn, sesh SHALL show a done icon for that sesh until the user looks at it.
The user looks at a sesh by switching to it, or by bringing sesh's window to the front while it shows that sesh. When the
user is looking at the sesh as the turn finishes, no done icon SHALL be shown. Once seen, the sesh SHALL show no activity
icon until the agent works again.

#### Scenario: A turn finishes in another sesh

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh shows the done icon

#### Scenario: Switching clears Done

- **GIVEN** a sesh showing the done icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh shows no activity icon

#### Scenario: Watching the turn finish

- **GIVEN** the user is looking at a sesh whose agent is working
- **WHEN** its agent finishes the turn
- **THEN** the sesh shows no activity icon

#### Scenario: A turn finishes in another pane

- **GIVEN** sesh's window is the active window and shows a split of A and B, and A has the keyboard
- **WHEN** B's agent finishes its turn
- **THEN** B shows no activity icon

#### Scenario: Joining the shown split clears Done

- **GIVEN** sesh A is shown, and sesh B shows the done icon
- **WHEN** the user makes a split of A and B
- **THEN** B shows no activity icon

#### Scenario: A turn finishes in a pane hidden by a maximised one

- **GIVEN** sesh's window is the active window and shows a split of A and B with A maximised
- **WHEN** B's agent finishes its turn
- **THEN** B shows the done icon, until the user shows B or shows all panes again
