## MODIFIED Requirements

### Requirement: The background count follows the work

The background count SHALL go down as each job ends or a helper waits for work, and the background icon SHALL go away
when nothing is left running. A watch, a task that only waits for news such as changes to a page, SHALL NOT be counted
as running. A new conversation in the sesh, or the end of its conversation, SHALL clear it.
Background work starting or ending SHALL NOT notify the user.

#### Scenario: A helper agent finishes

- **GIVEN** a sesh showing the background icon for 2 helper agents and 1 background command
- **WHEN** one helper agent finishes
- **THEN** the count shows 2 and the tooltip says "Claude is free. 1 helper agent and 1 background command are still
  running"

#### Scenario: A background command ends

- **GIVEN** a sesh showing the background icon for 1 helper agent and 1 background command
- **WHEN** the background command ends
- **THEN** within a few seconds the count shows 1 and the tooltip says "Claude is free. 1 helper agent is still running"

#### Scenario: The last job ends

- **GIVEN** a sesh showing the background icon for 1 helper agent
- **WHEN** the helper agent finishes
- **THEN** the sesh shows no activity icon, and the user is not notified

#### Scenario: A new conversation

- **GIVEN** a sesh showing the background icon
- **WHEN** the user clears the conversation, starting a new one
- **THEN** the sesh shows no activity icon

#### Scenario: A named helper waits for work

- **GIVEN** a sesh whose agent asked for the helper "host" and gave it that name
- **WHEN** "host" finishes its task and waits for work, and nothing else runs
- **THEN** the sesh shows no background icon

#### Scenario: Only a watch is left

- **GIVEN** a sesh whose agent watches a page for changes and runs 1 helper agent
- **WHEN** the helper agent finishes
- **THEN** the sesh shows no background icon, and is not taken as working
