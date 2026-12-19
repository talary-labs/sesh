# agent-opens-markdown Specification

## Purpose

A Markdown file the agent or a tool in a sesh opens becomes a Markdown tab of that sesh: how the agent asks for it,
the setting that decides whether it opens, asks first or opens outside sesh, and what happens during Do not disturb.

## Requirements

### Requirement: The agent opens a Markdown file in its own sesh

The agent in a sesh, and a tool started from the sesh, SHALL be able to open a Markdown file, named by its full path or
by a path relative to where the agent or tool runs. The file SHALL open as a Markdown tab of that sesh, exactly as if the
owner had opened it, and the agent SHALL be told that it opened.

#### Scenario: The agent opens its plan

- **GIVEN** "Markdown files the agent opens" is "Always open in sesh", and the agent wrote "plan.md" in the sesh's
  folder
- **WHEN** the agent opens "plan.md"
- **THEN** a Markdown tab for "plan.md" opens in the sesh and is shown
- **AND** the agent is told the file opened in the sesh

#### Scenario: A sesh that is not shown

- **GIVEN** seshes A and B are open, and A is shown
- **WHEN** the agent in sesh B opens a Markdown file
- **THEN** the Markdown tab opens in sesh B, not in sesh A
- **AND** sesh A stays shown, with its tab unchanged

#### Scenario: Already open

- **GIVEN** sesh A has a Markdown tab for "plan.md", and its conversation is shown
- **WHEN** the agent in sesh A opens "plan.md" again
- **THEN** no second tab opens, the "plan.md" tab is shown
- **AND** the agent is told the file was already open

### Requirement: The agent knows how to open a Markdown file

Every conversation in a sesh SHALL be told that it can open a Markdown file in its sesh for the owner to read, and how.
A conversation that is cleared, replaced or resumed SHALL be told again.

#### Scenario: A new conversation

- **WHEN** the owner starts a sesh
- **THEN** its conversation is told how to open a Markdown file in the sesh, as well as a web page

### Requirement: Setting for Markdown files the agent opens

sesh SHALL have a setting "Markdown files the agent opens" with three choices, each explained where it is chosen:

- "Always open in sesh": files open as Markdown tabs of the sesh. This is the default.
- "Ask first": the sesh asks the owner before opening each file.
- "Never open in sesh": files open the normal way, in the program the computer uses for Markdown files, outside sesh.

The choice SHALL be separate from "Pages the agent opens" and SHALL apply to every sesh at once.

#### Scenario: The default

- **GIVEN** the owner never changed the setting
- **WHEN** the agent opens a Markdown file
- **THEN** the file opens as a Markdown tab of the sesh

#### Scenario: Never open in sesh

- **GIVEN** "Markdown files the agent opens" is "Never open in sesh"
- **WHEN** the agent opens a Markdown file
- **THEN** the file opens in the program the computer uses for Markdown files
- **AND** the sesh's tabs are unchanged
- **AND** the agent is told the file opened outside sesh

#### Scenario: Separate from pages

- **GIVEN** "Pages the agent opens" is "Never open in sesh" and "Markdown files the agent opens" is "Always open in
  sesh"
- **WHEN** the agent opens a Markdown file
- **THEN** the file opens as a Markdown tab of the sesh

### Requirement: The Markdown setting takes effect at once and is kept

A change to "Markdown files the agent opens" SHALL apply to the next file the agent opens, and SHALL be kept for next
time.

#### Scenario: A change applies to the next file

- **GIVEN** "Markdown files the agent opens" is "Always open in sesh"
- **WHEN** the owner changes it to "Ask first" and the agent then opens a Markdown file
- **THEN** the sesh asks the owner before opening it

#### Scenario: The choice is kept

- **GIVEN** the owner chose "Ask first" for Markdown files
- **WHEN** sesh is closed and opened again
- **THEN** "Markdown files the agent opens" is still "Ask first"

### Requirement: Ask before opening a Markdown file

With "Ask first", a Markdown file the agent or a tool opens SHALL NOT open until the owner says so. The sesh SHALL show
the request, naming the file, with a choice to open it in the sesh or dismiss it, in the same place as requests to open
web pages. The agent SHALL be told the owner was asked, and SHALL NOT be kept waiting. Requests SHALL stay until
answered or until the sesh is closed.

#### Scenario: The owner opens it

- **GIVEN** "Markdown files the agent opens" is "Ask first"
- **WHEN** the agent opens "plan.md"
- **THEN** no tab opens yet, and the sesh shows the request naming "plan.md"
- **AND** the agent is told the owner was asked
- **WHEN** the owner chooses to open it
- **THEN** a Markdown tab for "plan.md" opens in the sesh and is shown, and the request goes away

#### Scenario: The owner dismisses it

- **GIVEN** the sesh shows a request to open a Markdown file
- **WHEN** the owner dismisses it
- **THEN** the request goes away and no tab opens

#### Scenario: Closing the sesh

- **GIVEN** a sesh shows a request to open a Markdown file
- **WHEN** the owner closes the sesh
- **THEN** the request is dropped and no tab opens

### Requirement: The agent is told when a Markdown file cannot open

When the agent asks to open something that is not an existing Markdown file, sesh SHALL open nothing and SHALL tell the
agent why in plain words.

#### Scenario: No such file

- **WHEN** the agent asks to open "missing.md", which does not exist
- **THEN** no tab opens
- **AND** the agent is told the file was not found, with its full path

#### Scenario: Not a Markdown file

- **WHEN** the agent asks to open a program file as Markdown
- **THEN** nothing opens
- **AND** the agent is told only Markdown files open in the viewer

### Requirement: Markdown files still open when the sesh cannot take them

When the agent or a tool opens a Markdown file and its sesh is no longer open, or sesh is not running, the file SHALL
open the normal way, in the program the computer uses for Markdown files, rather than not at all.

#### Scenario: sesh is not running

- **GIVEN** a tool started from a sesh keeps running after sesh was closed
- **WHEN** the tool opens a Markdown file
- **THEN** the file opens in the program the computer uses for Markdown files

### Requirement: A Markdown file opens in the background during Do not disturb

While Do not disturb is on for a sesh, a Markdown file its agent or a tool opens SHALL get its tab in the sesh without
the sesh showing that tab: the tab the user sees stays shown and keeps the keyboard. A file that is already open SHALL
stay as it is. The agent SHALL be told the file opened in the background. Where the file would open outside sesh (the
setting says so, or the sesh is not open in sesh's window), sesh SHALL NOT open it then: it SHALL hold the file as a
question for the user, with an entry in the notification history, and tell the agent so.

#### Scenario: A file opens behind the conversation

- **GIVEN** Do not disturb is on for a sesh that shows its conversation
- **WHEN** its agent opens a Markdown file
- **THEN** the sesh has a new tab for the file
- **AND** the sesh still shows its conversation

#### Scenario: A file that would open outside sesh

- **GIVEN** Do not disturb is on for a sesh, and the user's settings open the agent's Markdown files outside sesh
- **WHEN** its agent opens a Markdown file
- **THEN** no program opens the file
- **AND** the sesh asks the user whether to open it, and the agent is told so

#### Scenario: A file already open

- **GIVEN** Do not disturb is on for a sesh that has a Markdown file open in a tab it does not show
- **WHEN** its agent opens that file again
- **THEN** the sesh still shows the tab it showed before
