# floating-terminals Specification

## Purpose
Letting any sesh's terminal leave sesh's main window for a window of its own, on any screen, and dock back again, while
its conversation carries on untouched and the sesh's Active entry stays the way to find it.

## Requirements

### Requirement: The conversation carries on when its terminal moves

When a sesh's terminal floats or docks back, its conversation SHALL keep running. Its current screen, its scroll-back
history and anything the agent writes during the move SHALL be kept, and any text the user has typed but not sent SHALL
stay in place.

#### Scenario: The agent is working when it floats

- **GIVEN** the agent in a sesh is writing a long reply
- **WHEN** the user floats the sesh's terminal
- **THEN** the reply carries on in the floating window with no gap or repeat

#### Scenario: History survives a round trip

- **GIVEN** a sesh with a long conversation
- **WHEN** the user floats its terminal and then docks it back
- **THEN** the user can scroll back through the whole conversation as before

#### Scenario: A half-typed message

- **GIVEN** the user has typed a message to the agent but not sent it
- **WHEN** the user floats the terminal
- **THEN** the typed text is still there in the floating window

### Requirement: Move and resize a floating window

A floating window SHALL be moved, resized, maximised and minimised like any other window, on any connected screen. The
conversation SHALL reflow to the window's size, and its text SHALL stay sharp on screens with different scaling.

#### Scenario: Move to another screen

- **GIVEN** a floating window on the main screen
- **WHEN** the user drags it to a second screen
- **THEN** it shows there with sharp text

#### Scenario: Screens with different scaling

- **GIVEN** two screens with different display scaling
- **WHEN** the user moves a floating window from one to the other
- **THEN** the text stays sharp and the agent's panels still line up

#### Scenario: Resize

- **GIVEN** a floating window
- **WHEN** the user makes it narrower
- **THEN** the conversation reflows to the new width and the agent is told the new size

### Requirement: Closing a floating window docks it back

Closing a floating window in the usual way for a window SHALL dock its terminal back into the main window. It SHALL NOT
end the conversation and SHALL NOT ask for confirmation.

#### Scenario: Close the floating window

- **GIVEN** a sesh whose conversation is running in a floating window
- **WHEN** the user closes the floating window
- **THEN** the conversation keeps running
- **AND** the sesh's terminal is back in the main window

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

### Requirement: The terminal works the same in a floating window

Everything sesh guarantees for a sesh's terminal in the main window SHALL hold in a floating window: rendering, font and
size, zoom, copy and paste, links, and keys reaching the agent. A change of font or size SHALL reach floating windows at
once.

#### Scenario: Copy and paste

- **GIVEN** a sesh in a floating window
- **WHEN** the user selects text and presses Ctrl+C, then presses Ctrl+V
- **THEN** the text is copied and then pasted to the agent as it would be in the main window

#### Scenario: Interrupt from a floating window

- **GIVEN** nothing is selected in a floating window and the agent is working
- **WHEN** the user presses Ctrl+C
- **THEN** the agent receives the interrupt

#### Scenario: Font change reaches floating windows

- **GIVEN** one sesh floats and another is in the main window
- **WHEN** the user picks a different font
- **THEN** both show the new font straight away

#### Scenario: Zoom in a floating window

- **GIVEN** a floating window has the keyboard
- **WHEN** the user presses the zoom-in shortcut
- **THEN** the text in that floating window gets bigger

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

### Requirement: A floating window stays on a screen that is there

A floating window SHALL always be on a connected screen. When the screen it is on is disconnected, sesh SHALL move it to
a connected screen. When the last place of a sesh is on a screen that is gone, floating it again SHALL open it on a
connected screen.

#### Scenario: A screen is unplugged

- **GIVEN** a floating window on the second screen
- **WHEN** the second screen is disconnected
- **THEN** the floating window moves to a connected screen and its conversation keeps running

#### Scenario: Last place on a missing screen

- **GIVEN** a sesh last floated on a screen that has since been disconnected
- **WHEN** the user floats it again
- **THEN** its window opens on a connected screen

### Requirement: Float a sesh's terminal from its Active entry or its tab

sesh SHALL let the user pull any open sesh's terminal out of the main window into a window of its own, from the sesh's
Active entry, from the float button on the conversation's tab while the sesh is shown, and with a keyboard shortcut.
The floating window SHALL take the keyboard at once, so the user can carry on typing to the agent.

#### Scenario: Float from the Active entry

- **GIVEN** an open sesh whose terminal is in the main window
- **WHEN** the user chooses to float it from its Active entry
- **THEN** the sesh's terminal appears in a window of its own
- **AND** typing goes to its agent without a click

#### Scenario: Float from the conversation's tab

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user clicks the float button on its conversation's tab
- **THEN** that sesh's terminal appears in a window of its own

#### Scenario: Float from the header

- **GIVEN** a sesh is shown in the main window
- **WHEN** the user looks for a float button on the head bar
- **THEN** there is none; the float button is on the conversation's tab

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

### Requirement: Dock a floating terminal back from its Active entry, its tab or its window

The user SHALL be able to dock a floating terminal back into the main window from the floating window, from the sesh's
Active entry and from the float button on the conversation's tab while the sesh is shown. After docking, the floating
window SHALL close and the main window SHALL show that sesh with the keyboard on its conversation.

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
- **WHEN** the user looks for a dock button on the head bar
- **THEN** there is none; the float button on the conversation's tab docks it

#### Scenario: Dock from the conversation's tab

- **GIVEN** a sesh whose terminal floats is shown in the main window
- **WHEN** the user clicks the float button on its conversation's tab, which shows that it is on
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
as closing a docked sesh. Closing sesh SHALL close every floating window along with the main window, after the same
question as closing sesh with seshes running, which counts floating seshes too.

#### Scenario: Close a floating sesh

- **GIVEN** a sesh whose conversation is running in a floating window
- **WHEN** the user closes it from its Active entry and confirms
- **THEN** the conversation ends, the conversation is kept, and the Active entry and floating window are both gone

#### Scenario: Cancel closing

- **GIVEN** a sesh whose conversation is running in a floating window
- **WHEN** the user closes it from its Active entry and then cancels
- **THEN** the Active entry and the floating window both stay and the conversation keeps running

#### Scenario: Close sesh with floating seshes

- **GIVEN** two seshes running, one floating and one docked, and the choice to keep seshes running remembered
- **WHEN** the user closes sesh
- **THEN** the floating window closes along with the main window, without a question
- **AND** both conversations keep running

### Requirement: Resume an ended conversation from its floating window

A floating window whose conversation has ended SHALL offer to resume the conversation, as the main window does.

#### Scenario: Resume from the floating window

- **GIVEN** a sesh whose terminal floats and whose conversation has ended
- **WHEN** the user chooses to resume the conversation in the floating window
- **THEN** the conversation runs again in that floating window
