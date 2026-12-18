# Spec Delta

## ADDED Requirements

### Requirement: A split has one place in the Active section

The seshes of one split SHALL be next to each other in the Active section, in the order of their panes, at the place
their sesh with the newest activity would have. The rest of the order SHALL follow activity as before. When the Active
section is grouped by folder, the splits SHALL come first, newest activity first, and the folder groups SHALL hold the
seshes that are in no split. A search SHALL show the seshes of a split that match, still as a group.

#### Scenario: A split stays together

- **GIVEN** the Active section is a flat list showing D, C, B and A, in that order
- **WHEN** the user makes a split with A at the left and C at the right
- **THEN** the Active section shows D, then A and C together, then B

#### Scenario: A message moves the whole split

- **GIVEN** a split of A and C, and the Active section shows D, then A and C together, then B
- **WHEN** the user sends a message to C's agent
- **THEN** the Active section shows A and C together, then D, then B

#### Scenario: Grouped by folder

- **GIVEN** a split of A in "support" and B in "vault", a sesh C in "support" in no split, and the Active section is
  grouped by folder
- **WHEN** the user looks at the Active section
- **THEN** it shows the split of A and B first, then the group "support" holding C
- **AND** there is no "vault" group, as B is in the split

#### Scenario: A sesh leaves its split

- **GIVEN** a split of A and C shown together in the Active section
- **WHEN** the user takes C out of the split
- **THEN** A and C are each at the place their own activity gives them

#### Scenario: A search matches one sesh of a split

- **GIVEN** a split of "Fix login" and "Write docs"
- **WHEN** the user searches the list for "login"
- **THEN** the Active section shows the split's group holding "Fix login" only
