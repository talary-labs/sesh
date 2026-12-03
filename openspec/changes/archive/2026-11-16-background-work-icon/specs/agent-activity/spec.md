## ADDED Requirements

### Requirement: Background work is shown while the agent is free

When the agent of an open sesh is free but work it started in the background still runs, sesh SHALL show a background
icon for that sesh, calmer than the working icon, with the number of background jobs still running beside it. Its
tooltip SHALL say that the agent is free and how many of each kind of work still run (helper agents, background
commands, other background tasks), naming only the kinds that run.

#### Scenario: A turn ends with work still running

- **GIVEN** the user is looking at a sesh whose agent is working
- **WHEN** the agent finishes its turn with 2 helper agents and 1 background command still running
- **THEN** the sesh shows the background icon with the count 3
- **AND** its tooltip says "Claude is free. 2 helper agents and 1 background command are still running"

### Requirement: The background count follows the work

The background count SHALL go down as each job ends or a helper waits for work, and the background icon SHALL go away
when nothing is left running. A new conversation in the sesh, or the end of its conversation, SHALL clear it.
Background work starting or ending SHALL NOT notify the user.

#### Scenario: A helper agent finishes

- **GIVEN** a sesh showing the background icon for 2 helper agents and 1 background command
- **WHEN** one helper agent finishes
- **THEN** the count shows 2 and the tooltip says "Claude is free. 1 helper agent and 1 background command are still
  running"

#### Scenario: A background command ends

- **GIVEN** a sesh showing the background icon for 1 helper agent and 1 background command
- **WHEN** the background command ends
- **THEN** within a few seconds the count shows 1 and the tooltip says "Claude is free. 1 helper agent is still running"

#### Scenario: The last job ends

- **GIVEN** a sesh showing the background icon for 1 helper agent
- **WHEN** the helper agent finishes
- **THEN** the sesh shows no activity icon, and the user is not notified

#### Scenario: A new conversation

- **GIVEN** a sesh showing the background icon
- **WHEN** the user clears the conversation, starting a new one
- **THEN** the sesh shows no activity icon

### Requirement: The background work is listed on demand

When the user points at the background icon, or reaches the row or tab holding it with the keyboard, sesh SHALL show a
small list of the background work: a line for the agent, one line per helper agent or other background task (its name,
what it does, how long it has run, or "idle" for a helper waiting for work), and how many background shells run. It
SHALL go away when the pointer or focus leaves, or on Esc. Screen readers SHALL read it as the row's description.

#### Scenario: Pointing at the background icon

- **GIVEN** a sesh whose agent is free while the helper "host", asked to "Build the host" 5 minutes ago, and 1
  background command still run
- **WHEN** the user points at its background icon
- **THEN** a list shows a line for Claude, a line "host  Build the host  5m 0s" and a line "1 shell"

#### Scenario: A helper waits for work

- **GIVEN** a sesh showing the background icon with the count 2 for the helper "host" and 1 background command
- **WHEN** "host" finishes what it was asked and waits for more
- **THEN** the count shows 1 and the list shows "idle" on the line for "host"

#### Scenario: Only idle helpers are left

- **GIVEN** a sesh whose only background work is the helper "host", waiting for work
- **THEN** the sesh shows no activity icon

### Requirement: A helper's own work does not show the agent as working

While the agent of an open sesh is free, the work of its helpers SHALL NOT show the working icon. A helper asking the
user a question or for permission SHALL show the question icon, and once the user answers, the sesh SHALL show what it
showed before the question.

#### Scenario: A helper runs a command

- **GIVEN** a sesh whose agent is free while a helper agent runs in the background
- **WHEN** the helper runs a command
- **THEN** the sesh keeps showing the background icon

#### Scenario: A helper asks for permission

- **GIVEN** a sesh whose agent is free while a helper agent runs in the background
- **WHEN** the helper asks for permission to run a command, and the user allows it
- **THEN** the sesh shows the question icon until the user answers, then the background icon again

### Requirement: Activities show in order of importance

When more than one activity applies to a sesh, sesh SHALL show only the most important one, in this order: question,
working, done, background.

#### Scenario: Working over background work

- **GIVEN** a sesh showing the background icon
- **WHEN** the user sends the agent a message
- **THEN** the sesh shows the working icon
- **AND** once the agent finishes its turn while the user looks, with the work still running, the sesh shows the
  background icon again

#### Scenario: Done over background work

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn with a helper agent still running
- **THEN** the first sesh shows the done icon
- **AND** once the user switches to it, it shows the background icon

## MODIFIED Requirements

### Requirement: Activity shows on the sesh's entry and its conversation tab

The activity icon of an open sesh SHALL show on every row of that sesh in the session list and on its conversation tab,
with a tooltip saying what it means. A sesh whose conversation is not running (ended, or not restored) SHALL show no
activity icon. The icons SHALL be small and still, apart from the slow spin of the working and background icons, so the
list stays calm.

#### Scenario: Shown on the entry and the tab

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh's Active entry shows the done icon in place of its running mark
- **AND** once the user switches to it, its conversation tab shows no activity icon

#### Scenario: Shown on every row of the sesh

- **GIVEN** an open sesh in the pinned folder "support", so it shows in the Active section and under Pinned
- **WHEN** its agent works on a turn
- **THEN** both rows show the working icon

#### Scenario: Background work on every row and the tab

- **GIVEN** an open sesh in a folder group
- **WHEN** its agent is free with a helper agent still running
- **THEN** its Active entry, its row in the folder group and its conversation tab all show the background icon

#### Scenario: Tooltip

- **GIVEN** a sesh showing the question icon
- **WHEN** the user rests the pointer on the icon's entry
- **THEN** the tooltip says the agent is waiting for an answer or permission

#### Scenario: The conversation ends

- **GIVEN** a sesh showing the working icon
- **WHEN** its conversation ends
- **THEN** the sesh shows that its conversation ended, and no activity icon

#### Scenario: A sesh opens

- **WHEN** the user starts, reopens or restores a sesh
- **THEN** it shows no activity icon until its agent works
