# Spec Delta

## ADDED Requirements

### Requirement: Splits come back

When sesh starts and restoring is on, every split that existed when sesh last stopped SHALL come back with the same
seshes in the same panes, the same layout and pane sizes, and maximised if a pane was. When the shown sesh was in a
split, that split SHALL be shown, with the keyboard in the pane that had it. A sesh that comes back without its
conversation SHALL still be in its pane, which says why.

#### Scenario: A split of three after a reboot

- **GIVEN** a split showed A and B as two columns with C across the bottom, A's pane had one third of the width, and B
  had the keyboard
- **WHEN** the machine restarts and the user starts sesh
- **THEN** the split shows A and B as two columns with C across the bottom
- **AND** A's pane has one third of the width
- **AND** B's pane has the keyboard

#### Scenario: A split that was not shown

- **GIVEN** a split of A and B existed, and a sesh C in no split was shown
- **WHEN** sesh is restarted
- **THEN** C is shown
- **AND** A and B show as a group in the Active section, and switching to A shows the split

#### Scenario: A sesh of a split does not come back

- **GIVEN** a split of A, B and C existed, and C's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A and B come back as a split of two

#### Scenario: Only one sesh of a split comes back

- **GIVEN** a split of A and B existed, and B's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A comes back as a sesh on its own

#### Scenario: A sesh that could not be restored

- **GIVEN** a split of A and B existed, and A's conversation cannot be found on restart
- **WHEN** sesh is restarted
- **THEN** the split of A and B comes back, and A's pane says why A could not be restored

#### Scenario: Restoring turned off

- **GIVEN** restoring is turned off, and a split of A and B existed when sesh last stopped, neither still running
- **WHEN** sesh starts
- **THEN** no sesh is open and no split exists

#### Scenario: A maximised pane

- **GIVEN** a split of A, B and C existed with B maximised
- **WHEN** sesh is restarted
- **THEN** B's pane fills the place of the split, and its header says "Maximised, 2 of 3"
- **AND** showing all panes again shows A, B and C with the layout and sizes they had
