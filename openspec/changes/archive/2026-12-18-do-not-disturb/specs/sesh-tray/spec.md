# Spec Delta

## MODIFIED Requirements

### Requirement: Notifications while sesh is closed

While sesh is closed, a sesh that finishes a turn, asks something, needs permission or stops unexpectedly SHALL still
give a desktop notification, by the same rules as when sesh is open. While Do not disturb is on for the sesh, no
desktop notification SHALL be given; once a timed Do not disturb has run out, notifications SHALL be given again, also
while sesh stays closed. Clicking a notification SHALL open sesh on that sesh. When sesh opens, these notifications
SHALL be in the Notifications panel, and none SHALL be given twice.

#### Scenario: A turn finishes while sesh is closed

- **GIVEN** sesh is closed and a sesh's agent works on a task
- **WHEN** the agent finishes its turn
- **THEN** a desktop notification says so
- **WHEN** the user clicks it
- **THEN** sesh opens on that sesh

#### Scenario: Not given twice

- **GIVEN** a notification came while sesh was closed
- **WHEN** sesh opens
- **THEN** the Notifications panel lists it once, unread
- **AND** no second desktop notification is given for it

#### Scenario: Do not disturb while sesh is closed

- **GIVEN** Do not disturb is on for all seshes, and sesh is closed
- **WHEN** a sesh's agent finishes its turn
- **THEN** no desktop notification is given
- **AND** when sesh opens, the Notifications panel lists that turn, unread

#### Scenario: Do not disturb runs out while sesh is closed

- **GIVEN** Do not disturb was on for a set time, and sesh was closed before that time ran out
- **WHEN** a sesh's agent finishes its turn after that time
- **THEN** a desktop notification says so
