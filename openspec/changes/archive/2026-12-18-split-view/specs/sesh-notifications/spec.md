# Spec Delta

## MODIFIED Requirements

### Requirement: No notification for the sesh the user is looking at

sesh SHALL NOT show a notification, nor add one to the history, for a sesh the user is looking at when the moment
happens. The user looks at a sesh when sesh's window showing it is the active window. When that window shows a split,
the user looks at every sesh of the split that is in view, whichever pane has the keyboard. A pane hidden while
another is maximised is not looked at.

#### Scenario: A turn finishes in the shown sesh

- **GIVEN** the user is looking at a sesh
- **WHEN** its agent finishes its turn
- **THEN** no desktop notification is shown and the history gets no new entry

#### Scenario: sesh is in the background

- **GIVEN** sesh's window shows a sesh, but another program's window is active
- **WHEN** the agent of the shown sesh finishes its turn
- **THEN** a desktop notification is shown

#### Scenario: A turn finishes in another pane

- **GIVEN** sesh's window is the active window and shows a split of A and B, and A has the keyboard
- **WHEN** B's agent finishes its turn
- **THEN** no desktop notification is shown and the history gets no new entry

#### Scenario: A split in the background

- **GIVEN** sesh's window shows a split of A and B, but another program's window is active
- **WHEN** B's agent finishes its turn
- **THEN** a desktop notification is shown for B

#### Scenario: A sesh outside the shown split

- **GIVEN** sesh's window is the active window and shows a split of A and B, and sesh C is open in no split
- **WHEN** C's agent finishes its turn
- **THEN** a desktop notification is shown for C

#### Scenario: A turn finishes in a pane hidden by a maximised one

- **GIVEN** sesh's window is the active window and shows a split of A and B with A maximised
- **WHEN** B's agent finishes its turn
- **THEN** a desktop notification is shown for B
