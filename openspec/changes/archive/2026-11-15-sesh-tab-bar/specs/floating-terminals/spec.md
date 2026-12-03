## RENAMED Requirements

- FROM: `### Requirement: Float a sesh's terminal from its Active entry or the header`
- TO: `### Requirement: Float a sesh's terminal from its Active entry or its tab`

- FROM: `### Requirement: Dock a floating terminal back from its Active entry, the header or its window`
- TO: `### Requirement: Dock a floating terminal back from its Active entry, its tab or its window`

## MODIFIED Requirements

### Requirement: Float a sesh's terminal from its Active entry or its tab

sesh SHALL let the user pull any open sesh's terminal out of the main window into a window of its own, from the sesh's
Active entry, from the float button on the conversation's tab while the sesh is shown, and with a keyboard shortcut.
The floating window SHALL take the keyboard at once, so the user can carry on typing to the agent.

#### Scenario: Float from the Active entry

- **GIVEN** an open sesh whose terminal is in the main window
- **WHEN** the user chooses to float it from its Active entry
- **THEN** the sesh's terminal appears in a window of its own
- **AND** typing goes to its agent without a click

#### Scenario: Float from the conversation's tab

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user clicks the float button on its conversation's tab
- **THEN** that sesh's terminal appears in a window of its own

#### Scenario: Float from the header

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user looks for a float button on the head bar
- **THEN** there is none; the float button is on the conversation's tab

#### Scenario: Float with the keyboard

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user presses the float shortcut
- **THEN** that sesh's terminal appears in a window of its own

#### Scenario: Float a sesh that is not shown

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user floats B from its Active entry
- **THEN** B's terminal appears in its own window
- **AND** A stays shown in the main window

#### Scenario: Float a sesh whose conversation has ended

- **GIVEN** a sesh whose conversation has ended
- **WHEN** the user floats it
- **THEN** the floating window shows the conversation's last screen and that it has ended

### Requirement: Dock a floating terminal back from its Active entry, its tab or its window

The user SHALL be able to dock a floating terminal back into the main window from the floating window, from the sesh's
Active entry and from the float button on the conversation's tab while the sesh is shown. After docking, the floating
window SHALL close and the main window SHALL show that sesh with the keyboard on its conversation.

#### Scenario: Dock from the floating window

- **GIVEN** a sesh whose terminal floats
- **WHEN** the user chooses to dock it from the floating window
- **THEN** the floating window closes
- **AND** the main window shows the sesh with typing going to its agent

#### Scenario: Dock from the Active entry

- **GIVEN** a sesh whose terminal floats
- **WHEN** the user chooses to dock it from its Active entry
- **THEN** the terminal returns to the main window and the floating window closes

#### Scenario: Dock from the header

- **GIVEN** a sesh whose terminal floats is shown in the main window
- **WHEN** the user looks for a dock button on the head bar
- **THEN** there is none; the float button on the conversation's tab docks it

#### Scenario: Dock from the conversation's tab

- **GIVEN** a sesh whose terminal floats is shown in the main window
- **WHEN** the user clicks the float button on its conversation's tab, which shows that it is on
- **THEN** the terminal returns to the main window and the floating window closes
