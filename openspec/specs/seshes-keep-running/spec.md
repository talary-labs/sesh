# seshes-keep-running Specification

## Purpose
Seshes keep running when sesh closes or restarts, and sesh reconnects to them on its next start, so quitting or
updating sesh never costs the user work in progress. Covers what the agent did meanwhile, opening pages while sesh is
closed, the part of sesh that runs the seshes stopping, and a newer sesh meeting older running seshes.

## Requirements

### Requirement: Seshes keep running when sesh closes

Closing or restarting sesh SHALL NOT stop any sesh's conversation or terminals, unless the user chose to stop them
when closing. Each keeps running, and keeps the output it writes, until the user closes or stops that sesh, the
conversation or shell ends by itself, or the computer restarts or the user signs out.

#### Scenario: A long task carries on

- **GIVEN** a sesh whose agent is working on a long task
- **WHEN** the user closes sesh and keeps the seshes running
- **THEN** the agent keeps working on the task

#### Scenario: A command in a terminal carries on

- **GIVEN** a sesh with Terminal 1 running a command
- **WHEN** the user restarts sesh
- **THEN** the command was not stopped

### Requirement: sesh reconnects to running seshes on start

When sesh starts, every sesh whose conversation is still running SHALL come back connected to it, showing its output so
far (including what came while sesh was closed) and then live output, and taking typing, pasting and resizing as
before. Its terminal tabs that still run SHALL come back the same way. Such a sesh SHALL NOT be resumed or started
again, whether or not restoring is turned on.

#### Scenario: Output that came while sesh was closed

- **GIVEN** a sesh whose agent was writing a long reply when the user closed sesh
- **WHEN** the user starts sesh again after the reply finished
- **THEN** the sesh shows the whole reply
- **AND** the user can type the next message to the same conversation

#### Scenario: A terminal comes back with its output

- **GIVEN** a sesh with Terminal 1 showing the output of a command
- **WHEN** sesh is restarted
- **THEN** Terminal 1 is back with that output and the same shell, ready for the next command

#### Scenario: The window size follows

- **GIVEN** a running sesh that sesh reconnected to
- **WHEN** the user makes the window larger
- **THEN** the conversation uses the new size

### Requirement: What the agent did while sesh was closed shows correctly

A sesh sesh reconnects to SHALL show what its agent is doing now: working, waiting for an answer or permission, or
finished a turn the user has not looked at. Its title SHALL follow the conversation it holds now, also when the
conversation was cleared and replaced while sesh was closed. sesh SHALL NOT give desktop notifications, or add to the
notification history, for anything that happened while it was closed.

#### Scenario: A turn finished while sesh was closed

- **GIVEN** a sesh whose agent was working when the user closed sesh
- **WHEN** the agent finishes its turn and the user then starts sesh
- **THEN** the sesh shows that it finished a turn the user has not looked at
- **AND** no desktop notification is given for it

#### Scenario: Still working

- **GIVEN** a sesh whose agent is still working when sesh starts
- **WHEN** the agent finishes its turn while the user looks at another sesh
- **THEN** sesh gives the usual desktop notification

### Requirement: Closing a sesh still stops it

Closing a sesh in sesh SHALL stop its conversation and its terminals, as before, and they SHALL NOT come back on the
next start.

#### Scenario: Closed, then restarted

- **GIVEN** two running seshes, A and B
- **WHEN** the user closes A and restarts sesh
- **THEN** only B comes back, still running
- **AND** nothing of A is running

### Requirement: Opening pages while sesh is closed

While sesh is closed, a page or Markdown file that a sesh's agent or tool asks sesh to open SHALL open the normal way,
outside sesh, and the agent SHALL be told that sesh is not running. A bookmark SHALL NOT open, and the agent SHALL be
told sesh is not running. Once sesh is running again, the same running conversation SHALL open pages in its sesh as
before, without being restarted.

#### Scenario: A page while sesh is closed

- **GIVEN** a running sesh and sesh is closed
- **WHEN** the agent opens a page
- **THEN** the page opens in the normal browser
- **AND** the agent is told that sesh is not running

#### Scenario: Back in the sesh

- **GIVEN** a running sesh whose agent opened a page while sesh was closed
- **WHEN** sesh starts again and the agent opens another page
- **THEN** the page opens in the sesh, as before

### Requirement: Seshes that stop unexpectedly can be resumed

When the seshes stop because the part of sesh that runs them stopped unexpectedly, each open sesh SHALL show that its
conversation stopped and why, SHALL be counted as stopped unexpectedly for notifications, and SHALL offer to resume it
in place with one click. Resuming SHALL bring back its conversation with its history and its terminal tabs, as
restoring does. Starting and opening seshes SHALL keep working.

#### Scenario: The seshes stop

- **GIVEN** two running seshes
- **WHEN** the part of sesh that runs them stops unexpectedly
- **THEN** both seshes show that their conversations stopped, and why
- **AND** each offers to resume it

#### Scenario: Resume one

- **GIVEN** a sesh that stopped this way
- **WHEN** the user chooses to resume it
- **THEN** its conversation runs again with its earlier messages

### Requirement: A newer sesh and running seshes

When sesh starts after an update and seshes from before the update are still running, sesh SHALL reconnect to them if
it can work with them. When nothing is running, sesh SHALL use its own new version of the part that runs seshes,
without asking. When seshes run that the new sesh cannot work with, sesh SHALL say so and let the user choose between
restarting them (each is stopped and then resumed with its history) and quitting sesh, which leaves them running.

#### Scenario: Nothing running after an update

- **GIVEN** sesh was updated and no sesh is running
- **WHEN** sesh starts
- **THEN** it starts and opens seshes as usual, without asking anything

#### Scenario: Running seshes that cannot be reconnected

- **GIVEN** sesh was updated in a way that cannot work with the seshes still running
- **WHEN** sesh starts
- **THEN** it says the running seshes are from an older version of sesh
- **AND** offers to restart them or to quit

### Requirement: One sesh at a time

Starting sesh while it already runs SHALL NOT start a second one: the running sesh's window SHALL come forward instead,
so its seshes are never taken up by two at once.

#### Scenario: Started twice

- **GIVEN** sesh is running with two seshes open
- **WHEN** the user starts sesh again
- **THEN** no second sesh window opens
- **AND** the running sesh's window comes to the front with both seshes as they were

### Requirement: sesh says when its data is kept outside the user's own folder

On Windows, when sesh keeps its data in a folder outside the user's own folder, where other people who use the computer
may read it, sesh SHALL say so when it starts, with the folder and why it matters: the data holds what lets sesh reach
the running seshes. sesh SHALL NOT say so when the folder is inside the user's own folder, however its path is spelled.

#### Scenario: Data on a shared drive

- **GIVEN** sesh is set to keep its data in a folder on a drive that other users can read
- **WHEN** sesh starts
- **THEN** sesh says its data is outside the user's own folder, with the folder, and to make sure only the user can read
  it

#### Scenario: A short spelling of the user's own folder

- **GIVEN** sesh keeps its data inside the user's own folder, given by a shortened spelling of a folder name
- **WHEN** sesh starts
- **THEN** sesh shows no such notice
