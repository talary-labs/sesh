## MODIFIED Requirements

### Requirement: Clicking an open sesh switches to it

Clicking any row of an open sesh, in the Active section, under Pinned, under Conversations or under Hidden, SHALL show that
sesh. It SHALL NOT open a second entry for it or start a second copy of its conversation.

#### Scenario: Switch from the list

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B in the Active section
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one Active entry for B

#### Scenario: Switch from its folder group

- **GIVEN** two open seshes, A shown and B behind it, with B in the folder "support"
- **WHEN** the user clicks B in the "support" group under Conversations
- **THEN** B is shown and typing goes to B's agent
- **AND** there is still only one Active entry for B
