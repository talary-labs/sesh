## MODIFIED Requirements

### Requirement: Pinned folders are shown below the Active section

sesh SHALL show the user's pinned folders in the session list, by default below the Active section and above the folder
groups, in the order the user set. The user MAY move them elsewhere or make them a tab, as panels of the list allow.
sesh SHALL show only folders the user pinned, never a list of every repo or folder found on the machine. The pins SHALL
hide with the rest of the list when the user hides it. A search SHALL narrow each pin's entries like the folder groups,
and SHALL keep every pin in view, also those with no matching entry.

#### Scenario: Pins between the Active section and the folder groups

- **GIVEN** the user pinned "support", "vault" and "repos", one sesh is open, and the panels were never moved
- **WHEN** the user looks at the session list
- **THEN** the three pins appear below the Active section and above the folder groups, in that order

#### Scenario: Same folder name in two places

- **GIVEN** the user pinned two different folders both named "api"
- **WHEN** the user hovers over each pin
- **THEN** each shows its full folder path

#### Scenario: Pins stay visible while searching

- **GIVEN** the user has pins
- **WHEN** the user searches the session list
- **THEN** every pin is still shown, listing only its matching entries

#### Scenario: Pins hide with the list

- **GIVEN** the user has pins
- **WHEN** the user hides the session list
- **THEN** the pins are hidden and the Active section stays in view
