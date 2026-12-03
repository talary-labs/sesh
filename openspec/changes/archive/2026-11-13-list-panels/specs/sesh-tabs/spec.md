## MODIFIED Requirements

### Requirement: Open seshes are listed in the Active section

sesh SHALL list every open sesh as one entry in an Active section, in the order the seshes were opened, with a newly
opened sesh at the end. The Active section SHALL be at the top of the session list unless the user moved its panel.
When the user has the Active section grouped by folder, the groups SHALL be in the order their first sesh was opened,
and the seshes in each group in the order they were opened. sesh SHALL NOT show a row of sesh tabs along the top of the
window. When no sesh is open, the Active section SHALL say so and how to open one.

#### Scenario: Three open seshes

- **GIVEN** the user opened seshes A, B and C, in that order, and never moved the panels
- **WHEN** the user looks at the session list
- **THEN** the Active section shows A, B and C, in that order, at the top of the list
- **AND** there are no sesh tabs along the top of the window

#### Scenario: A sesh is opened

- **GIVEN** seshes A and B are open
- **WHEN** the user opens sesh C
- **THEN** C appears at the end of the Active section, after B

#### Scenario: Grouped by folder

- **GIVEN** the Active section is grouped by folder, and the user opened A in "support", B in "vault" and C in
  "support", in that order
- **WHEN** the user looks at the session list
- **THEN** the Active section shows the group "support" holding A and C, then the group "vault" holding B

#### Scenario: Nothing open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the session list
- **THEN** the Active section says no sesh is open and how to start one or reopen one from the list
