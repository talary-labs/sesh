## MODIFIED Requirements

### Requirement: Open seshes are listed in the Active section

sesh SHALL list every open sesh as one entry in an Active section, newest activity first. A sesh's activity SHALL be
the newest of the last message the user or its agent wrote in its conversations and when the user started or reopened
it; switching to a sesh SHALL NOT count. The Active section SHALL be at the top of the session list unless the user
moved its panel. When the user has the Active section grouped by folder, the groups SHALL be in the order of their
most recent sesh, and the seshes in each group newest activity first. sesh SHALL NOT show a row of sesh tabs along the
top of the window. When no sesh is open, the Active section SHALL say so and how to open one.

#### Scenario: Three open seshes

- **GIVEN** the user started seshes A, B and C, in that order, and wrote nothing since
- **WHEN** the user looks at the session list
- **THEN** the Active section shows C, B and A, in that order, at the top of the list
- **AND** there are no sesh tabs along the top of the window

#### Scenario: A sesh is opened

- **GIVEN** seshes A and B are open
- **WHEN** the user opens sesh C
- **THEN** C appears at the top of the Active section

#### Scenario: A message moves a sesh up

- **GIVEN** seshes A and B are open, B above A
- **WHEN** the user sends a message to A's agent
- **THEN** A moves above B

#### Scenario: Switching is not activity

- **GIVEN** seshes A and B are open, B above A
- **WHEN** the user switches to A without writing anything
- **THEN** B stays above A

#### Scenario: Grouped by folder

- **GIVEN** the Active section is grouped by folder, and the user started A in "support", B in "vault" and C in
  "support", in that order, and wrote nothing since
- **WHEN** the user looks at the session list
- **THEN** the Active section shows the group "support" holding C then A, then the group "vault" holding B

#### Scenario: Nothing open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the session list
- **THEN** the Active section says no sesh is open and how to start one or reopen one from the list

## ADDED Requirements

### Requirement: The Active order holds still while in use

While the pointer is over the Active section, or the keyboard is in it, its entries SHALL NOT change places, so the
user does not click or step onto a row that moved. A sesh opened meanwhile SHALL still show: at the top, or at the top
of its folder's group when grouped by folder. When the pointer and the keyboard have both left, the order SHALL catch
up.
The next and previous sesh shortcuts SHALL follow the order the Active section shows.

#### Scenario: Pointing at the list while an agent writes

- **GIVEN** seshes A and B are open, B above A, and the pointer is over the Active section
- **WHEN** A's agent writes a message
- **THEN** B stays above A while the pointer stays
- **AND** A moves above B once the pointer leaves the Active section

#### Scenario: Moving with the arrow keys while an agent writes

- **GIVEN** seshes A and B are open, B above A, the keyboard is on B's entry and the pointer is elsewhere
- **WHEN** A's agent writes a message
- **THEN** B stays above A and keeps the keyboard

#### Scenario: Next sesh follows what is shown

- **GIVEN** the Active section shows C, B and A, and B is shown
- **WHEN** the user presses the next sesh shortcut
- **THEN** A is shown
