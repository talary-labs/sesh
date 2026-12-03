## ADDED Requirements

### Requirement: Pinned folders are shown below the Active section

sesh SHALL show the user's pinned folders in the session list below the Active section and above the folder groups, in
the order the user set. Each pin SHALL show the folder's name, and its full path on hover. sesh SHALL show only folders
the user pinned, never a list of every repo or folder found on the machine. The pins SHALL hide with the rest of the
list when the user hides it.

#### Scenario: Pins between the Active section and the folder groups

- **GIVEN** the user pinned "support", "vault" and "repos", and one sesh is open
- **WHEN** the user looks at the session list
- **THEN** the three pins appear below the Active section and above the folder groups, in that order

#### Scenario: Same folder name in two places

- **GIVEN** the user pinned two different folders both named "api"
- **WHEN** the user hovers over each pin
- **THEN** each shows its full folder path

#### Scenario: Pins stay visible while searching

- **GIVEN** the user has pins
- **WHEN** the user searches the session list
- **THEN** the pins are still shown above the folder groups

#### Scenario: Pins hide with the list

- **GIVEN** the user has pins
- **WHEN** the user hides the session list
- **THEN** the pins are hidden and the Active section stays in view

## REMOVED Requirements

### Requirement: Pinned folders are shown at the top of the session list

**Reason**: The Active section now sits at the top of the session list, above the pins, and the pins hide with the list.

**Migration**: See "Pinned folders are shown below the Active section".
