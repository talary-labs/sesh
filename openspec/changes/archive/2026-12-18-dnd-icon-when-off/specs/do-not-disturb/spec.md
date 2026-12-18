## MODIFIED Requirements

### Requirement: The button shows that it is on and how long is left

While Do not disturb is on, its button SHALL look on and SHALL show the time left, or that it stays on until turned
off. The button for all seshes SHALL also show its name while it is on, and only its icon while it is off. The time
left SHALL be kept up to date at least once a minute. The button of a sesh that Do not disturb for all seshes covers
SHALL say so when pointed at. Every button and every choice in the drop-down SHALL have a tooltip that says what it
does.

#### Scenario: Time left

- **GIVEN** Do not disturb was turned on for 1 hour, 15 minutes ago
- **WHEN** the user looks at the button
- **THEN** it looks on and shows that 45 minutes are left

#### Scenario: Until turned off

- **GIVEN** Do not disturb is on until the user turns it off
- **WHEN** the user looks at the button
- **THEN** it looks on and shows no time

#### Scenario: Off shows the icon only

- **GIVEN** Do not disturb is off for all seshes
- **WHEN** the user looks at the top bar
- **THEN** the Do not disturb button shows its icon without its name
- **AND** pointing at it says what it does
