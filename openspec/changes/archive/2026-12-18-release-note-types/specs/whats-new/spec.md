## ADDED Requirements

### Requirement: Every entry shows its type

Every entry of the release notes SHALL have exactly one type: Feature, Improvement or Fix. What's new SHALL show the
type in words at the start of each entry in the list and beside the title of the chosen note, and people who cannot
see the screen SHALL hear it with the entry. The three types SHALL be told apart by their words, not by colour alone.
An entry with no type, or a type that is none of the three, SHALL NOT be shown.

#### Scenario: The types in the list

- **GIVEN** release notes with a feature, an improvement and a fix
- **WHEN** the user opens What's new
- **THEN** each entry in the list starts with "Feature", "Improvement" or "Fix", as its note is

#### Scenario: The type beside the title

- **GIVEN** What's new is open
- **WHEN** the user chooses an entry that is a fix
- **THEN** its note shows "Fix" beside its title

#### Scenario: An entry with an unknown type

- **GIVEN** release notes in which one entry has a type that is none of the three
- **WHEN** the user opens What's new
- **THEN** that entry is not in the list, and the others are

### Requirement: Fixes are listed, with or without a picture

The release notes SHALL list fixes as well as features and improvements. What's new SHALL show a note that has no
picture as it shows any other note: its title and its text.

#### Scenario: A fix with no picture

- **GIVEN** release notes with a fix whose note is a title and a few sentences
- **WHEN** the user chooses it in What's new
- **THEN** its title and its text show, and nothing is shown as missing
