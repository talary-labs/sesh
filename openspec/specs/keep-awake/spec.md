# keep-awake Specification

## Purpose
Keeping the PC from sleeping while seshes work, chosen for every sesh by a setting or for one sesh by its own switch, also while the sesh window is closed.

## Requirements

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

### Requirement: The screen stays on only where it must

Keeping the PC awake SHALL let the screen turn off as usual, except on a PC whose standby starts when the screen turns
off (Modern Standby), where the screen SHALL stay on while a chosen sesh works, so the seshes keep running. It SHALL
NOT change what closing a laptop lid or pressing the power button does.

#### Scenario: The screen turns off

- **GIVEN** a PC without Modern Standby, and a chosen sesh works
- **WHEN** the screen's time to turn off passes
- **THEN** the screen turns off as usual, and the PC keeps running

#### Scenario: Modern Standby

- **GIVEN** a PC with Modern Standby, and a chosen sesh works
- **WHEN** the screen's time to turn off passes
- **THEN** the screen stays on and the seshes keep running
- **AND** once no chosen sesh works, the screen turns off and the PC goes to standby as usual

### Requirement: Each sesh has a keep-awake switch

Each open sesh SHALL show an on/off switch beside its name to keep the PC awake while it works. The switch SHALL keep
one icon that lights up when on, and its tooltip SHALL say what it does and whether it is on. The choice SHALL be kept
with the sesh, also after sesh restarts. While the setting is on, the switch SHALL show as on and say that the setting
keeps every sesh awake.

#### Scenario: Turning it on

- **GIVEN** an open sesh whose switch is off, and the setting off
- **WHEN** the user clicks the switch
- **THEN** the switch lights up, and its tooltip says the PC stays awake while this sesh works

#### Scenario: The choice is kept

- **GIVEN** a sesh whose switch is on
- **WHEN** sesh restarts and the sesh opens again
- **THEN** its switch is still on

#### Scenario: The setting is on

- **GIVEN** the setting is on
- **WHEN** the user rests the pointer on a sesh's switch
- **THEN** the switch shows as on, and the tooltip says the setting keeps every sesh awake

### Requirement: A setting keeps every sesh awake

The settings SHALL have an option to keep the PC awake while any sesh works, off by default. It SHALL explain what
counts as work, what happens to the screen (it stays on with Modern Standby, it can turn off otherwise), and that each
sesh can be chosen on its own while it is off.

#### Scenario: The setting explains itself

- **WHEN** the user opens the settings
- **THEN** the keep-awake option says what counts as work, when the screen stays on, and that each sesh's switch
  chooses it alone
