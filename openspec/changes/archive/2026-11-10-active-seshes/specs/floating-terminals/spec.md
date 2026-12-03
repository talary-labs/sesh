## ADDED Requirements

### Requirement: Float a sesh's terminal from its Active entry or the header

sesh SHALL let the user pull any open sesh's terminal out of the main window into a window of its own, from the sesh's
Active entry, from the header while the sesh is shown, and with a keyboard shortcut. The floating window SHALL take the
keyboard at once, so the user can carry on typing to the agent.

#### Scenario: Float from the Active entry

- **GIVEN** an open sesh whose terminal is in the main window
- **WHEN** the user chooses to float it from its Active entry
- **THEN** the sesh's terminal appears in a window of its own
- **AND** typing goes to its agent without a click

#### Scenario: Float from the header

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user chooses to float it from the header
- **THEN** that sesh's terminal appears in a window of its own

#### Scenario: Float with the keyboard

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user presses the float shortcut
- **THEN** that sesh's terminal appears in a window of its own

#### Scenario: Float a sesh that is not shown

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user floats B from its Active entry
- **THEN** B's terminal appears in its own window
- **AND** A stays shown in the main window

#### Scenario: Float a sesh whose conversation has ended

- **GIVEN** a sesh whose conversation has ended
- **WHEN** the user floats it
- **THEN** the floating window shows the conversation's last screen and that it has ended

### Requirement: Dock a floating terminal back from its Active entry, the header or its window

The user SHALL be able to dock a floating terminal back into the main window from the floating window, from the sesh's
Active entry and from the header while the sesh is shown. After docking, the floating window SHALL close and the main
window SHALL show that sesh with the keyboard on its conversation.

#### Scenario: Dock from the floating window

- **GIVEN** a sesh whose terminal floats
- **WHEN** the user chooses to dock it from the floating window
- **THEN** the floating window closes
- **AND** the main window shows the sesh with typing going to its agent

#### Scenario: Dock from the Active entry

- **GIVEN** a sesh whose terminal floats
- **WHEN** the user chooses to dock it from its Active entry
- **THEN** the terminal returns to the main window and the floating window closes

#### Scenario: Dock from the header

- **GIVEN** a sesh whose terminal floats is shown in the main window
- **WHEN** the user chooses to dock it from the header
- **THEN** the terminal returns to the main window and the floating window closes

### Requirement: An Active entry shows that its terminal floats

While a sesh's terminal floats, its Active entry SHALL stay in its place and SHALL show that the terminal is floating,
as well as whether its conversation is running or has ended. Showing that sesh in the main window SHALL say where its
terminal is and offer to dock it back.

#### Scenario: The Active entry marks a floating sesh

- **WHEN** the user floats a sesh's terminal
- **THEN** its Active entry stays where it was and shows that it is floating

#### Scenario: The main window while a sesh floats

- **GIVEN** a sesh whose terminal floats
- **WHEN** that sesh is shown in the main window
- **THEN** the main window says its terminal is in its own window and offers to dock it back

#### Scenario: The conversation ends while floating

- **GIVEN** a sesh whose terminal floats
- **WHEN** its conversation ends
- **THEN** the floating window shows that it has ended
- **AND** the Active entry shows both that it is floating and that it has ended

### Requirement: Switching to a floating sesh from the Active section brings its window forward

Switching to a sesh whose terminal floats, by clicking its Active entry or with the keyboard, SHALL bring its floating
window in front of other windows, on the screen it is on, and give it the keyboard. A minimised floating window SHALL be
restored.

#### Scenario: Click the Active entry

- **GIVEN** a sesh whose floating window is behind other windows
- **WHEN** the user clicks its Active entry
- **THEN** its floating window comes to the front and typing goes to its agent

#### Scenario: Click the Active entry while the list is hidden

- **GIVEN** the session list is hidden and a sesh's floating window is behind other windows
- **WHEN** the user clicks the sesh's Active entry
- **THEN** its floating window comes to the front

#### Scenario: Next sesh by keyboard

- **GIVEN** the next sesh's terminal floats
- **WHEN** the user presses the next-sesh shortcut
- **THEN** that sesh's floating window comes to the front

#### Scenario: A minimised floating window

- **GIVEN** a floating window that the user minimised
- **WHEN** the user switches to its sesh
- **THEN** the window is restored and comes to the front

### Requirement: Closing a floating sesh or sesh closes its floating window

Closing a sesh, from its Active entry or the header, SHALL also close its floating window, with the same confirmation
as closing a docked sesh. Closing sesh SHALL close every floating window, with the same confirmation as today, which
counts floating seshes' running conversations.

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
- **THEN** sesh asks for confirmation and says two conversations are running
- **AND** after confirmation the floating window closes along with the main window

## MODIFIED Requirements

### Requirement: Several seshes float at once

Any number of open seshes SHALL be able to float at the same time, each in its own window. Each floating window SHALL
show its sesh's name as its Active entry does, so the user can tell them apart on screen and in the system's window
list.

#### Scenario: Two floating seshes

- **GIVEN** seshes A and B are open
- **WHEN** the user floats both
- **THEN** each has its own window, named after its sesh, and both conversations keep running

#### Scenario: Switching leaves others in place

- **GIVEN** seshes A and B both float on different screens
- **WHEN** the user switches to A
- **THEN** A's window comes forward and B's window stays where it is

#### Scenario: The name follows the title

- **GIVEN** a floating sesh in "support"
- **WHEN** its conversation gets the title "Ticket 4821 refund"
- **THEN** its floating window's name shows "Ticket 4821 refund" and "support"

### Requirement: Floating again reuses the last place

While sesh keeps running, floating a sesh that has floated before SHALL put its window on the same screen, at the same
position and size as when it last docked back. A sesh floating for the first time SHALL get a sensible place that does
not cover the main window's header or session list.

#### Scenario: Float, dock, float again

- **GIVEN** the user floated a sesh, moved its window to the second screen, resized it, and docked it back
- **WHEN** the user floats that sesh again
- **THEN** its window opens on the second screen at the same place and size

#### Scenario: After sesh restarts

- **GIVEN** a sesh floated before sesh was closed and opened again
- **WHEN** the user floats it
- **THEN** it opens as if floating for the first time

## REMOVED Requirements

### Requirement: Float a sesh's terminal

**Reason**: The same behaviour with the sesh tabs replaced by Active entries and the header.

**Migration**: See "Float a sesh's terminal from its Active entry or the header".

### Requirement: Dock a floating terminal back

**Reason**: The same behaviour with the sesh tabs replaced by Active entries and the header.

**Migration**: See "Dock a floating terminal back from its Active entry, the header or its window".

### Requirement: A tab shows that its terminal floats

**Reason**: The same behaviour with the sesh tabs replaced by Active entries and the header.

**Migration**: See "An Active entry shows that its terminal floats".

### Requirement: Switching to a floating sesh brings its window forward

**Reason**: The same behaviour with the sesh tabs replaced by Active entries and the header.

**Migration**: See "Switching to a floating sesh from the Active section brings its window forward".

### Requirement: Closing a sesh or sesh closes its floating window

**Reason**: The same behaviour with the sesh tabs replaced by Active entries and the header.

**Migration**: See "Closing a floating sesh or sesh closes its floating window".
