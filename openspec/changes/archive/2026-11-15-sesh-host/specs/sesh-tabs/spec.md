## MODIFIED Requirements

### Requirement: Close sesh

Closing sesh SHALL NOT ask first, as it stops no conversation: every running conversation SHALL keep running until the
user closes its sesh, and every conversation SHALL be kept.

#### Scenario: Two running seshes

- **GIVEN** two seshes with running conversations
- **WHEN** the user closes sesh
- **THEN** sesh closes without asking
- **AND** both conversations keep running

#### Scenario: Nothing running

- **GIVEN** no sesh has a running conversation
- **WHEN** the user closes sesh
- **THEN** sesh closes without asking
