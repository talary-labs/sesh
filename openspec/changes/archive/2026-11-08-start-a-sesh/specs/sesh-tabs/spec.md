# Spec Delta

## Purpose

Having several seshes open at once in sesh's window: how each is named, how the user moves between them, and what
closing a sesh or sesh itself does to their conversations.

## ADDED Requirements

### Requirement: Several seshes open at once

sesh SHALL hold several open seshes at the same time, each as its own tab, and every open sesh's conversation SHALL keep
running while another sesh is shown.

#### Scenario: Work carries on in the background

- **GIVEN** two open seshes, A and B
- **WHEN** the agent in A is working and the user switches to B
- **THEN** the agent in A carries on working
- **AND** switching back to A shows everything A's agent wrote meanwhile

#### Scenario: Two seshes in the same folder

- **GIVEN** a sesh already open in a folder
- **WHEN** the user starts another sesh in the same folder
- **THEN** both are open as separate seshes, each with its own conversation

### Requirement: A tab names its sesh

Each tab SHALL show the sesh's folder name. Once the conversation has a title, the tab SHALL show that title together
with the folder name. The full folder path SHALL be visible on hover.

#### Scenario: A new sesh

- **WHEN** a sesh is started in a folder named "support"
- **THEN** its tab reads "support"

#### Scenario: The conversation gets a title

- **GIVEN** a sesh in "support"
- **WHEN** its conversation gets the title "Ticket 4821 refund"
- **THEN** its tab shows "Ticket 4821 refund" and "support"

#### Scenario: Same folder name in two places

- **GIVEN** seshes in two different folders both named "api"
- **WHEN** the user hovers over each tab
- **THEN** each shows its full folder path

### Requirement: Switch between seshes

The user SHALL be able to switch to any open sesh by clicking its tab or with the keyboard, including moving to the next
and previous sesh. The shown sesh SHALL take the keyboard at once, so the user can type to its agent without clicking.

#### Scenario: Next sesh by keyboard

- **GIVEN** three open seshes with the first shown
- **WHEN** the user presses the next-sesh shortcut
- **THEN** the second sesh is shown and typing goes to its agent

### Requirement: A tab shows its sesh's state

Each tab SHALL show whether its conversation is running or has ended, so the user can tell at a glance without opening
the sesh.

#### Scenario: An ended conversation

- **GIVEN** two open seshes
- **WHEN** the conversation in the sesh not shown ends
- **THEN** its tab shows that it has ended

### Requirement: Close a sesh

Closing a sesh's tab SHALL end its conversation if it is still running and remove the tab. The conversation itself SHALL
be kept, so it can be opened again later. If the conversation is still running, sesh SHALL ask before closing.

#### Scenario: Closing a running sesh

- **GIVEN** a sesh whose conversation is running
- **WHEN** the user closes its tab
- **THEN** sesh asks for confirmation
- **AND** after confirmation the conversation ends and the tab is removed

#### Scenario: Closing an ended sesh

- **GIVEN** a sesh whose conversation has ended
- **WHEN** the user closes its tab
- **THEN** the tab is removed without asking

#### Scenario: The conversation is kept

- **GIVEN** a sesh was closed
- **WHEN** the user resumes its conversation from a plain terminal
- **THEN** the conversation opens with its full history

### Requirement: Close sesh

Closing sesh while any conversation is running SHALL ask first and say how many are running. After confirmation every
running conversation SHALL end and every conversation SHALL be kept.

#### Scenario: Two running seshes

- **GIVEN** two seshes with running conversations
- **WHEN** the user closes sesh
- **THEN** sesh asks for confirmation and says two conversations are running

#### Scenario: Nothing running

- **GIVEN** no sesh has a running conversation
- **WHEN** the user closes sesh
- **THEN** sesh closes without asking

### Requirement: Nothing open yet

When no sesh is open, sesh SHALL show a way to start one, so the first step is obvious.

#### Scenario: First start

- **WHEN** sesh starts with no open seshes
- **THEN** it shows how to start a sesh in a folder
