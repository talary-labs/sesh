## ADDED Requirements

### Requirement: Resume an ended conversation from its floating window

A floating window whose conversation has ended SHALL offer to resume the conversation, as the main window does.

#### Scenario: Resume from the floating window

- **GIVEN** a sesh whose terminal floats and whose conversation has ended
- **WHEN** the user chooses to resume the conversation in the floating window
- **THEN** the conversation runs again in that floating window
