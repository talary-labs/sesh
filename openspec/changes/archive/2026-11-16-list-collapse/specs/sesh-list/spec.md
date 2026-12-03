## ADDED Requirements

### Requirement: Collapse the whole list

The user SHALL be able to collapse the whole session list, Active section included, to a thin strip on the left of the
window, with a button at the top right of the list and with a keyboard shortcut. The strip SHALL show one button naming
the list and the number of open seshes; clicking it, or the same shortcut, SHALL expand the list again, as it was
before. The buttons' hover text SHALL say what they do and name the shortcut.

#### Scenario: Collapse

- **GIVEN** two open seshes and the list shown
- **WHEN** the user clicks "Collapse list"
- **THEN** the list is gone and a thin strip shows a "Session list" button with the count 2
- **AND** the shown sesh takes the room the list had

#### Scenario: Expand

- **GIVEN** the list is collapsed
- **WHEN** the user clicks the strip's button
- **THEN** the list is back with its width, panels and groups as before

#### Scenario: With the keyboard

- **GIVEN** the list is shown
- **WHEN** the user presses the collapse shortcut twice
- **THEN** the list collapses and then expands again

#### Scenario: Hidden down to Active, then collapsed

- **GIVEN** the user hid the list down to the Active section
- **WHEN** the user collapses the list and expands it again
- **THEN** only the Active section shows, as before

### Requirement: Working with a collapsed list

Bringing a part of the list into view another way, such as the search shortcut, SHALL expand the list first. Switching
seshes with the keyboard SHALL keep working while the list is collapsed, leaving it collapsed.

#### Scenario: The search shortcut

- **GIVEN** the list is collapsed
- **WHEN** the user presses the search shortcut
- **THEN** the list expands and the keyboard is in the search box

#### Scenario: Switching while collapsed

- **GIVEN** two open seshes and the list collapsed
- **WHEN** the user presses the next sesh shortcut
- **THEN** the other sesh is shown and the list stays collapsed

### Requirement: The collapsed list is kept

Whether the list is collapsed SHALL be kept when sesh is closed and opened again. A saved list layout from a version of
sesh before this SHALL show the list expanded.

#### Scenario: Kept across a restart

- **GIVEN** the user collapsed the list
- **WHEN** sesh is closed and opened again
- **THEN** the list is still collapsed to its strip

#### Scenario: A layout from before

- **GIVEN** a saved list layout from a version of sesh that could not collapse the list
- **WHEN** sesh starts
- **THEN** the list shows expanded, with its saved width, panels and what was hidden
