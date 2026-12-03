## ADDED Requirements

### Requirement: A name the user gives shows at once

When the user gives the conversation in an open sesh a name, sesh SHALL show that name as the sesh's title within a few
seconds, also when no message has been sent yet. The name SHALL show wherever the sesh's title shows. A name the user
gives SHALL win over a title the agent made up. The sesh SHALL keep the name after its conversation ends and after sesh
restarts.

#### Scenario: Renamed before the first message

- **GIVEN** an open sesh in a folder named "dev" whose conversation has no messages yet
- **WHEN** the user names the conversation "Release notes"
- **THEN** within a few seconds its Active entry and the header show "Release notes" and "dev"

#### Scenario: Renamed after the agent gave a title

- **GIVEN** an open sesh whose conversation the agent titled "Nightly export failure"
- **WHEN** the user names the conversation "Export bug 512"
- **THEN** the sesh shows "Export bug 512", and it does not go back to "Nightly export failure"

#### Scenario: The name outlives the conversation

- **GIVEN** an open sesh the user named "Release notes" before sending a message
- **WHEN** the user closes the sesh and then restarts sesh
- **THEN** its entry in the list still shows "Release notes"
