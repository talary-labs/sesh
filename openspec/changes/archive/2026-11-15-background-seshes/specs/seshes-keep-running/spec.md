## MODIFIED Requirements

### Requirement: Seshes keep running when sesh closes

Closing or restarting sesh SHALL NOT stop any sesh's conversation or terminals, unless the user chose to stop them
when closing. Each keeps running, and keeps the output it writes, until the user closes or stops that sesh, the
conversation or shell ends by itself, or the computer restarts or the user signs out.

#### Scenario: A long task carries on

- **GIVEN** a sesh whose agent is working on a long task
- **WHEN** the user closes sesh and keeps the seshes running
- **THEN** the agent keeps working on the task

#### Scenario: A command in a terminal carries on

- **GIVEN** a sesh with Terminal 1 running a command
- **WHEN** the user restarts sesh
- **THEN** the command was not stopped
