## MODIFIED Requirements

### Requirement: A sesh shows when its conversation ends

When the conversation in a sesh ends, because the user quit the agent or the agent stopped, the sesh SHALL stay open and
show that the conversation has ended, so the user can read what was there. The sesh SHALL offer to resume the
conversation in place. Resuming SHALL keep the sesh's other tabs as they are.

#### Scenario: The user quits the agent

- **GIVEN** a sesh with a running conversation
- **WHEN** the user quits the agent from inside the conversation
- **THEN** the sesh stays open, shows the conversation's last screen, and shows that it has ended

#### Scenario: The agent stops unexpectedly

- **GIVEN** a sesh with a running conversation
- **WHEN** the agent stops on its own
- **THEN** the sesh shows that the conversation ended unexpectedly

#### Scenario: The user resumes an ended conversation

- **GIVEN** a sesh whose conversation has ended, with another terminal open
- **WHEN** the user chooses to resume the conversation
- **THEN** the same conversation runs again in the sesh with its history
- **AND** the other terminal is still open and running

#### Scenario: The ended conversation runs elsewhere

- **GIVEN** a sesh whose conversation has ended, and the user then resumed that conversation outside sesh
- **WHEN** the user chooses to resume the conversation in the sesh
- **THEN** sesh says the conversation runs outside sesh and leaves the sesh as it was
