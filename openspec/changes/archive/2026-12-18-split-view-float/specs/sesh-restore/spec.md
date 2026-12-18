# Spec Delta

## ADDED Requirements

### Requirement: Floating splits come back where they were

When sesh starts and restoring is on, every split that floated in a window of its own when sesh last stopped SHALL
float again on the same screen, at the same place and size, maximised if it was, with the keyboard in the pane that had
it. A split that was docked SHALL come back docked, and SHALL float at its last place when the user floats it again.
The main window SHALL show the sesh it showed. A window whose screen is gone SHALL open fully on a screen that is
connected.

#### Scenario: A floating split after a restart

- **GIVEN** a split of A and B floated on the second screen with the keyboard in B's pane, and the main window showed C
- **WHEN** sesh is restarted with the same screens connected
- **THEN** the split's window opens on the second screen at the same place and size, with the keyboard in B's pane
- **AND** the main window shows C

#### Scenario: Two floating splits

- **GIVEN** two splits floated, each in its own window
- **WHEN** sesh is restarted
- **THEN** both windows open again, each with its own seshes at its own place

#### Scenario: A docked split's last place

- **GIVEN** a split that the user floated, moved and docked back before sesh stopped
- **WHEN** sesh is restarted and the user floats the split
- **THEN** its window opens at the place it had

#### Scenario: A floating split that does not come back whole

- **GIVEN** a floating split of A and B, and B's record has been removed since
- **WHEN** sesh is restarted
- **THEN** A comes back as a sesh on its own in the main window, and no split window opens

#### Scenario: The screen is gone

- **GIVEN** a split floated on the second screen, and that screen is not connected when sesh starts
- **WHEN** sesh is restarted
- **THEN** the split's window opens fully on a connected screen
