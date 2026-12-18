# Spec Delta

## MODIFIED Requirements

### Requirement: A header names the shown sesh

The top of sesh's window SHALL show a head bar for the shown sesh only: its title and folder, its colour, whether its
conversation is running or has ended, and small buttons with tooltips, among them Do not disturb for this sesh and
close. New sesh, Do not disturb for all seshes, Notifications, Settings and Help SHALL be at its right end, and are all
it offers when no sesh is open. Buttons that open, float or dock a tab SHALL NOT be on the head bar.

#### Scenario: Switching changes the header

- **GIVEN** seshes A and B are open, A is shown
- **WHEN** the user switches to B
- **THEN** the header shows B's title, folder and colour, and nothing of A

#### Scenario: Close from the header

- **GIVEN** a sesh whose conversation has ended is shown
- **WHEN** the user closes it from the header
- **THEN** the sesh is closed, exactly as closing it from its Active entry

#### Scenario: Only the sesh's own buttons

- **GIVEN** a sesh is shown
- **WHEN** the user looks at the head bar
- **THEN** it shows the Do not disturb and close buttons for the sesh, then New sesh, Do not disturb, Notifications,
  Settings and Help
- **AND** it shows no button to open a terminal, a Markdown file, a web page or a bookmark, and none to float or dock

#### Scenario: No sesh open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the header
- **THEN** it offers New sesh, Do not disturb, Notifications, Settings and Help, and no sesh name or sesh buttons
