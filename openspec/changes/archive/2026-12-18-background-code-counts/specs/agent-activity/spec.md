## ADDED Requirements

### Requirement: Code the agent left running counts as background work

Code the agent left running when its turn ended SHALL count as background work, as one of the other background tasks,
for as long as the agent lists it as running. It SHALL be listed with the background work, with what it does and how
long it has run.

#### Scenario: A turn ends with code still running

- **GIVEN** a sesh whose agent is working, with no background command running
- **WHEN** the agent finishes its turn and leaves code running that it described as "Poll the build"
- **THEN** the sesh shows the background icon with the count 1, and is taken as working
- **AND** its tooltip says "Claude is free. 1 background task is still running"
- **AND** the list of background work has a line "Poll the build" with how long it has run

#### Scenario: Code beside a background command

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent finishes its turn with code and 1 background command still running
- **THEN** the sesh shows the background icon with the count 2
- **AND** its tooltip says "Claude is free. 1 background command and 1 other background task are still running"

#### Scenario: The code has ended

- **GIVEN** a sesh showing the background icon for code the agent left running, and nothing else
- **WHEN** the agent finishes a later turn and no longer lists the code as running
- **THEN** the sesh shows no background icon
