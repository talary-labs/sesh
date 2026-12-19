## ADDED Requirements

### Requirement: A pane dragged into Active works as its Active entry

The user SHALL be able to drag a pane by its header into the Active section, and a drop there SHALL do what a drop of
that sesh's Active entry does. On another split's group the sesh SHALL join that split as its last pane. On the entry
of a sesh in no split the two SHALL become a split. On the place marked to take it out, or in the Active section on no
entry, the sesh SHALL leave its split and be on its own. On its own group a drop SHALL change nothing.

#### Scenario: Onto another group

- **GIVEN** a split of A, B and C is shown, and a group of D and E is in the Active section
- **WHEN** the user drags C's pane header onto the group of D and E and drops it
- **THEN** the shown split holds A and B, and the other split holds D, E and C

#### Scenario: Onto the place to take it out

- **GIVEN** a split of A, B and C is shown
- **WHEN** the user drags C's pane header onto the place marked to take it out of the split and drops it
- **THEN** A and B show as a split of two, and C is an entry on its own

#### Scenario: Onto empty space in Active

- **GIVEN** a split of A and B is shown
- **WHEN** the user drags B's pane header into the Active section and drops it on no entry
- **THEN** there is no split, and A and B are entries on their own

#### Scenario: Onto a sesh in no split

- **GIVEN** a split of A, B and C is shown, and a sesh D is in no split
- **WHEN** the user drags C's pane header onto D's Active entry and drops it
- **THEN** D and C are a split of two, and A and B are a split of two

#### Scenario: Onto its own group

- **GIVEN** a split of A and B is shown
- **WHEN** the user drags A's pane header onto the group of A and B and drops it
- **THEN** nothing changes

#### Scenario: Onto a full group

- **GIVEN** a split of A and B is shown, and a group of six seshes is in the Active section
- **WHEN** the user drags A's pane header over the group of six
- **THEN** the group says that a split holds six seshes at most, and a drop changes nothing
