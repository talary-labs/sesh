## MODIFIED Requirements

### Requirement: Restoring starts nothing the user had ended or closed

Restoring SHALL NOT start a conversation the user had ended, and SHALL NOT bring back a sesh the user had closed. A sesh
whose conversation had ended but which was still open SHALL come back saying that its conversation had ended, and the
user SHALL be able to resume the conversation in it or close it.

#### Scenario: A closed sesh stays closed

- **GIVEN** the user closed sesh A and left sesh B open
- **WHEN** sesh is restarted
- **THEN** only B comes back
- **AND** A is in the session list as before

#### Scenario: An ended conversation stays ended

- **GIVEN** a sesh whose conversation the user had quit, with the sesh still open
- **WHEN** sesh is restarted
- **THEN** the sesh comes back saying that its conversation had ended
- **AND** no conversation is running in it

#### Scenario: Resume a conversation that had ended before the restart

- **GIVEN** a sesh that came back saying that its conversation had ended
- **WHEN** the user chooses to resume the conversation
- **THEN** the same conversation runs again in the sesh with its history
