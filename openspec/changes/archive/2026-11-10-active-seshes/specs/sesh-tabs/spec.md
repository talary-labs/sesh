## ADDED Requirements

### Requirement: Open seshes are listed in the Active section

sesh SHALL list every open sesh as one entry in an Active section at the top of the session list, in the order the
seshes were opened, with a newly opened sesh at the end. sesh SHALL NOT show a row of sesh tabs along the top of the
window. When no sesh is open, the Active section SHALL say so and how to open one.

#### Scenario: Three open seshes

- **GIVEN** the user opened seshes A, B and C, in that order
- **WHEN** the user looks at the session list
- **THEN** the Active section shows A, B and C, in that order, at the top of the list
- **AND** there are no sesh tabs along the top of the window

#### Scenario: A sesh is opened

- **GIVEN** seshes A and B are open
- **WHEN** the user opens sesh C
- **THEN** C appears at the end of the Active section, after B

#### Scenario: Nothing open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the session list
- **THEN** the Active section says no sesh is open and how to start one or reopen one from the list

### Requirement: A header names the shown sesh

The top of sesh's window SHALL show a header for the shown sesh only: its title and folder, its colour, whether its
conversation is running or has ended, and buttons to float or dock its terminal and to close it. The header SHALL also
offer New sesh, Settings and Help. When no sesh is open, the header SHALL offer only New sesh, Settings and Help.

#### Scenario: Switching changes the header

- **GIVEN** seshes A and B are open, A is shown
- **WHEN** the user switches to B
- **THEN** the header shows B's title, folder and colour, and nothing of A

#### Scenario: Close from the header

- **GIVEN** a sesh whose conversation has ended is shown
- **WHEN** the user closes it from the header
- **THEN** the sesh is closed, exactly as closing it from its Active entry

#### Scenario: No sesh open

- **GIVEN** no sesh is open
- **WHEN** the user looks at the header
- **THEN** it offers New sesh, Settings and Help, and no sesh name or sesh buttons

## MODIFIED Requirements

### Requirement: Several seshes open at once

sesh SHALL hold several open seshes at the same time, each with its own entry in the Active section, and every open
sesh's conversation SHALL keep running while another sesh is shown.

#### Scenario: Work carries on in the background

- **GIVEN** two open seshes, A and B
- **WHEN** the agent in A is working and the user switches to B
- **THEN** the agent in A carries on working
- **AND** switching back to A shows everything A's agent wrote meanwhile

#### Scenario: Two seshes in the same folder

- **GIVEN** a sesh already open in a folder
- **WHEN** the user starts another sesh in the same folder
- **THEN** both are open as separate seshes, each with its own entry in the Active section and its own conversation

### Requirement: An Active entry names its sesh

Each Active entry SHALL show the sesh's folder name. Once the conversation has a title, the entry SHALL show that title
together with the folder name. The full folder path SHALL be visible on hover.

#### Scenario: A new sesh

- **WHEN** a sesh is started in a folder named "support"
- **THEN** its Active entry reads "support"

#### Scenario: The conversation gets a title

- **GIVEN** a sesh in "support"
- **WHEN** its conversation gets the title "Ticket 4821 refund"
- **THEN** its Active entry shows "Ticket 4821 refund" and "support"

#### Scenario: Same folder name in two places

- **GIVEN** seshes in two different folders both named "api"
- **WHEN** the user hovers over each Active entry
- **THEN** each shows its full folder path

### Requirement: Switch between seshes

The user SHALL be able to switch to any open sesh by clicking its Active entry or with the keyboard, including moving
to the next and previous sesh in the order of the Active section. The shown sesh SHALL be marked in the Active section
and SHALL take the keyboard at once, so the user can type to its agent without clicking.

#### Scenario: Click an Active entry

- **GIVEN** two open seshes, A shown and B behind it
- **WHEN** the user clicks B's Active entry
- **THEN** B is shown, its entry is marked as shown, and typing goes to its agent

#### Scenario: Next sesh by keyboard

- **GIVEN** three open seshes with the first in the Active section shown
- **WHEN** the user presses the next-sesh shortcut
- **THEN** the second sesh in the Active section is shown and typing goes to its agent

#### Scenario: Previous sesh from the first

- **GIVEN** three open seshes with the first in the Active section shown
- **WHEN** the user presses the previous-sesh shortcut
- **THEN** the last sesh in the Active section is shown

### Requirement: An Active entry shows its sesh's state

Each Active entry SHALL show whether its conversation is running or has ended, so the user can tell at a glance without
opening the sesh.

#### Scenario: An ended conversation

- **GIVEN** two open seshes
- **WHEN** the conversation in the sesh not shown ends
- **THEN** its Active entry shows that it has ended

### Requirement: Close a sesh

The user SHALL be able to close a sesh from its Active entry and from the header. Closing SHALL end its conversation if
it is still running, remove its Active entry and put the sesh back in its folder group in the list. The conversation
itself SHALL be kept, so it can be opened again later. If the conversation is still running, sesh SHALL ask first.

#### Scenario: Closing a running sesh

- **GIVEN** a sesh whose conversation is running
- **WHEN** the user closes it from its Active entry
- **THEN** sesh asks for confirmation
- **AND** after confirmation the conversation ends and the Active entry is removed

#### Scenario: Closing an ended sesh

- **GIVEN** a sesh whose conversation has ended
- **WHEN** the user closes it from its Active entry
- **THEN** the Active entry is removed without asking

#### Scenario: Back in its folder group

- **GIVEN** an open sesh in "support"
- **WHEN** the user closes it
- **THEN** it is listed under "support" as a closed sesh

#### Scenario: Closing the shown sesh

- **GIVEN** seshes A, B and C are open, in that order, and B is shown
- **WHEN** the user closes B
- **THEN** another open sesh is shown and takes the keyboard

#### Scenario: The conversation is kept

- **GIVEN** a sesh was closed
- **WHEN** the user resumes its conversation from a plain terminal
- **THEN** the conversation opens with its full history

### Requirement: Nothing open yet

When no sesh is open, sesh SHALL show a way to start one, so the first step is obvious.

#### Scenario: First start

- **WHEN** sesh starts with no open seshes
- **THEN** it shows how to start a sesh in a folder

#### Scenario: The last sesh is closed

- **GIVEN** one open sesh
- **WHEN** the user closes it
- **THEN** sesh shows how to start a sesh, and the Active section says no sesh is open

## RENAMED Requirements

- FROM: `### Requirement: A tab names its sesh`
- TO: `### Requirement: An Active entry names its sesh`

- FROM: `### Requirement: A tab shows its sesh's state`
- TO: `### Requirement: An Active entry shows its sesh's state`
