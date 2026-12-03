## MODIFIED Requirements

### Requirement: A running conversation resumes where it left off

A restored sesh whose conversation was running when sesh stopped, and is not running any more (for example after the
computer restarted), SHALL hold that same conversation again, resumed with its history in the sesh's folder, so the user
can carry on from the last message. A conversation in which no message was ever sent SHALL start afresh. A conversation
still running SHALL be reconnected to instead (see seshes-keep-running).

#### Scenario: Carry on after a restart

- **GIVEN** a sesh whose conversation was running when the machine restarted
- **WHEN** sesh starts
- **THEN** the sesh shows the same conversation with its earlier messages
- **AND** the user can send the next message to it

#### Scenario: A replaced conversation

- **GIVEN** a sesh whose first conversation was cleared and replaced by a second one
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh resumes the second conversation, not the first

#### Scenario: Nothing was said yet

- **GIVEN** a sesh was started and no message was sent in it
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh comes back with its conversation ready for a first message
- **AND** it does not say that anything is wrong

### Requirement: Terminal tabs come back

A restored sesh whose conversation is not running any more SHALL get back its terminal tabs, in the same order and with
the same names, each running a new shell of the same kind in the sesh's folder, and SHALL show the tab it showed. Their
earlier output SHALL NOT be claimed to come back. A missing kind of shell SHALL be replaced by the default one, and a tab
whose shell cannot start SHALL be left out. A sesh still running SHALL get back only its terminal tabs still running.

#### Scenario: Two terminals

- **GIVEN** a sesh had its conversation and two terminal tabs, Terminal 1 and Terminal 2, with Terminal 2 shown
- **WHEN** the machine restarts and sesh starts
- **THEN** the sesh has its conversation, Terminal 1 and Terminal 2, in that order
- **AND** Terminal 2 is shown, with a shell ready in the sesh's folder

#### Scenario: A terminal that was closed

- **GIVEN** a sesh had two terminal tabs and the user closed one of them
- **WHEN** sesh is restarted
- **THEN** only the other terminal tab comes back

#### Scenario: A shell that ended while sesh was closed

- **GIVEN** a running sesh with Terminal 1 and Terminal 2, and sesh is closed
- **WHEN** the shell in Terminal 2 ends and sesh starts again
- **THEN** the sesh comes back with its conversation and Terminal 1 only

### Requirement: Restoring can be turned off

sesh SHALL have a setting to turn restoring off, and restoring SHALL be on by default. With restoring off, sesh SHALL
start with no seshes open except those still running, which it SHALL reconnect to, SHALL leave any web windows still
open in the browser as they are, and the seshes that were open SHALL be in the session list, so the user can open them
later. The setting's help SHALL say that running seshes always come back.

#### Scenario: Restoring turned off

- **GIVEN** restoring is turned off and two seshes were open when sesh last stopped, neither still running
- **WHEN** sesh starts
- **THEN** no sesh is open and sesh shows how to start one
- **AND** the two seshes are in the session list
- **AND** web windows still open in the browser are left as they are

#### Scenario: Restoring turned off with a running sesh

- **GIVEN** restoring is turned off and a sesh is still running when sesh starts
- **WHEN** sesh starts
- **THEN** that sesh is open and connected to its running conversation

#### Scenario: Turned back on

- **GIVEN** restoring is turned off
- **WHEN** the user turns it on, opens two seshes and restarts sesh
- **THEN** the two seshes come back
