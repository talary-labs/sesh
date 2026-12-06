## MODIFIED Requirements

### Requirement: The PC stays awake while a chosen sesh works

While an open sesh chosen to keep the PC awake works, sesh SHALL keep the PC from going to sleep. A sesh is chosen by
its own switch, or by the setting, which chooses every sesh. A sesh works while its agent works on a turn, while its
background work runs, and while it waits for something outside this PC that its agent declared, until the wait ends. A
sesh waiting for the user's answer, or with a finished turn and nothing running or declared, SHALL NOT keep the PC
awake. Once no chosen sesh works, sesh SHALL let the PC sleep again.

#### Scenario: A chosen sesh works

- **GIVEN** the setting is off, and a sesh whose switch is on
- **WHEN** its agent works on a turn
- **THEN** the PC does not go to sleep

#### Scenario: Background work keeps it awake

- **GIVEN** a sesh whose switch is on
- **WHEN** its agent finishes its turn while a helper agent still runs
- **THEN** the PC still does not go to sleep, until the helper ends

#### Scenario: A declared wait keeps it awake

- **GIVEN** a sesh whose switch is on
- **WHEN** its agent declares a wait of 90 minutes for a CI run and finishes its turn with nothing running
- **THEN** the PC does not go to sleep, until the wait ends

#### Scenario: The wait ends

- **GIVEN** a sesh whose switch is on and which waits, with nothing else running
- **WHEN** the agent or the user ends the wait, or its time is up
- **THEN** the PC can sleep again

#### Scenario: Nothing works any more

- **GIVEN** a sesh whose switch is on and whose agent works
- **WHEN** the agent finishes its turn with nothing left running
- **THEN** the PC can sleep again

#### Scenario: A question is not work

- **GIVEN** a sesh whose switch is on
- **WHEN** its agent waits for the user's answer
- **THEN** the PC can sleep

#### Scenario: A sesh not chosen

- **GIVEN** the setting is off, and a sesh whose switch is off
- **WHEN** its agent works, or declares a wait
- **THEN** the PC can sleep as usual

#### Scenario: The setting chooses every sesh

- **GIVEN** the setting is on
- **WHEN** the agent of any open sesh works
- **THEN** the PC does not go to sleep

#### Scenario: The sesh window is closed

- **GIVEN** a sesh whose switch is on, and the sesh window closed with its seshes kept running
- **WHEN** its agent works, or waits after declaring a wait
- **THEN** the PC does not go to sleep

### Requirement: A silent sesh stops keeping the PC awake

A working sesh that shows no sign of life for 10 minutes (no change of what it does, no word from its agent, no output
in its terminals) SHALL stop keeping the PC awake, so a turn whose end was never reported cannot keep the PC awake for
ever. It SHALL keep the PC awake again as soon as it shows life. A declared wait is quiet by nature, so this SHALL NOT
apply to it: its own time limit ends it instead.

#### Scenario: A turn ends without word

- **GIVEN** the sesh window is closed and a chosen sesh works
- **WHEN** its turn ends on an error that reports nothing, and 10 minutes pass with no output
- **THEN** the PC can sleep again

#### Scenario: Long quiet work

- **GIVEN** a chosen sesh whose agent runs a long command that prints now and then
- **WHEN** more than 10 minutes pass in all
- **THEN** the PC stays awake, as the output shows the sesh still works

#### Scenario: A long quiet wait

- **GIVEN** a chosen sesh whose agent declared a wait of 90 minutes and finished its turn
- **WHEN** 30 minutes pass with no output
- **THEN** the PC stays awake, until the wait ends
