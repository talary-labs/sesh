## MODIFIED Requirements

### Requirement: Closing a floating sesh or sesh closes its floating window

Closing a sesh, from its Active entry or the header, SHALL also close its floating window, with the same confirmation
as closing a docked sesh. Closing sesh SHALL close every floating window along with the main window, without asking,
and the floating seshes' conversations SHALL keep running.

#### Scenario: Close a floating sesh

- **GIVEN** a sesh whose conversation is running in a floating window
- **WHEN** the user closes it from its Active entry and confirms
- **THEN** the conversation ends, the conversation is kept, and the Active entry and floating window are both gone

#### Scenario: Cancel closing

- **GIVEN** a sesh whose conversation is running in a floating window
- **WHEN** the user closes it from its Active entry and then cancels
- **THEN** the Active entry and the floating window both stay and the conversation keeps running

#### Scenario: Close sesh with floating seshes

- **GIVEN** two seshes running, one floating and one docked
- **WHEN** the user closes sesh
- **THEN** the floating window closes along with the main window, without a question
- **AND** both conversations keep running
