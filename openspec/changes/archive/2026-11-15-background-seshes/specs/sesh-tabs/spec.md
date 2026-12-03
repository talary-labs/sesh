## MODIFIED Requirements

### Requirement: Close sesh

Closing the sesh window while seshes run SHALL ask, the first time, whether to keep them running or stop them, saying
how many run and where to find them while sesh is closed, with "Remember my choice". A remembered choice SHALL apply
without asking and SHALL be changeable in Settings. Keeping them SHALL leave every conversation running; stopping them
SHALL stop every conversation and terminal, and the seshes SHALL come back resumed, with their history, when sesh
starts. With nothing running, sesh SHALL close without asking. Every conversation SHALL be kept either way.

#### Scenario: Two running seshes

- **GIVEN** two seshes with running conversations, and no remembered choice
- **WHEN** the user closes sesh
- **THEN** sesh asks whether to keep the two seshes running or stop them
- **WHEN** the user chooses to keep them
- **THEN** sesh closes and both conversations keep running

#### Scenario: Remembered

- **GIVEN** the user chose to keep seshes running and to remember the choice
- **WHEN** the user closes sesh with a sesh running
- **THEN** sesh closes without asking and the sesh keeps running

#### Scenario: Stop them

- **GIVEN** two seshes with running conversations
- **WHEN** the user closes sesh and chooses to stop them
- **THEN** both conversations stop
- **AND** both seshes come back with their conversations resumed when sesh starts

#### Scenario: Nothing running

- **GIVEN** no sesh has a running conversation
- **WHEN** the user closes sesh
- **THEN** sesh closes without asking

#### Scenario: No notification area

- **GIVEN** a desktop that shows no icons by the clock
- **WHEN** sesh asks whether to keep seshes running
- **THEN** the question says how to stop them later: open sesh and close or stop them there
