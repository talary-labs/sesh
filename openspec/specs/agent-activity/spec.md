# agent-activity Specification

## Purpose
What the agent of each open sesh is doing, shown on every row of that sesh in the list and on its conversation tab:
working, waiting for the user's answer or permission, or done with a turn the user has not looked at yet.

## Requirements

### Requirement: Working is shown while the agent works

While the agent of an open sesh works on a turn, sesh SHALL show a small spinning working icon for that sesh. The turn
starts when the user sends a message and lasts until the agent finishes, asks the user something, or is interrupted.

#### Scenario: The user sends a message

- **GIVEN** an open sesh whose agent is idle
- **WHEN** the user sends the agent a message
- **THEN** the sesh shows the working icon

#### Scenario: The agent carries on after an answer

- **GIVEN** a sesh showing the question icon
- **WHEN** the user answers and the agent carries on with its turn
- **THEN** the sesh shows the working icon again

### Requirement: A question is shown while the agent waits for the user

When the agent of an open sesh asks the user a question, or waits for the user's permission to do something, sesh SHALL
show a question icon for that sesh instead of any other activity icon. A turn that ends with a message whose last
sentence is a question SHALL count as a question, not as a finished turn. A turn that fails SHALL NOT count as a
question. The question icon SHALL stay until the agent carries on, the user sends a new message, or the conversation
ends. Looking at the sesh SHALL NOT clear it.

#### Scenario: The agent asks a question

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent asks the user to choose between options
- **THEN** the sesh shows the question icon

#### Scenario: The agent ends its turn with a question

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent ends its turn with the message "Option 2 fits. Do you want me to build it?"
- **THEN** the sesh shows the question icon, not the done icon

#### Scenario: A question earlier in the message

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent ends its turn with the message "Is it done? Yes. All tests pass."
- **THEN** the sesh shows the done icon

#### Scenario: The agent needs permission

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent waits for the user's permission to run a command
- **THEN** the sesh shows the question icon

#### Scenario: Looking does not answer

- **GIVEN** a sesh showing the question icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh still shows the question icon

### Requirement: Done is shown until the user looks

When the agent of an open sesh finishes a turn, sesh SHALL show a done icon for that sesh until the user looks at it.
The user looks at a sesh by switching to it, or by bringing sesh's window to the front while it shows that sesh. When the
user is looking at the sesh as the turn finishes, no done icon SHALL be shown. Once seen, the sesh SHALL show no activity
icon until the agent works again.

#### Scenario: A turn finishes in another sesh

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** the first sesh shows the done icon

#### Scenario: Switching clears Done

- **GIVEN** a sesh showing the done icon
- **WHEN** the user switches to that sesh
- **THEN** the sesh shows no activity icon

#### Scenario: Watching the turn finish

- **GIVEN** the user is looking at a sesh whose agent is working
- **WHEN** its agent finishes the turn
- **THEN** the sesh shows no activity icon

#### Scenario: A turn finishes in another pane

- **GIVEN** sesh's window is the active window and shows a split of A and B, and A has the keyboard
- **WHEN** B's agent finishes its turn
- **THEN** B shows no activity icon

#### Scenario: Joining the shown split clears Done

- **GIVEN** sesh A is shown, and sesh B shows the done icon
- **WHEN** the user makes a split of A and B
- **THEN** B shows no activity icon

#### Scenario: A turn finishes in a pane hidden by a maximised one

- **GIVEN** sesh's window is the active window and shows a split of A and B with A maximised
- **WHEN** B's agent finishes its turn
- **THEN** B shows the done icon, until the user shows B or shows all panes again

### Requirement: An interrupted turn stops showing Working

When the user interrupts the agent of an open sesh while it works or asks a question, sesh SHALL stop showing the
working or question icon for that sesh, and show no activity icon. If the agent carries on working, the working icon
SHALL show again.

#### Scenario: The user interrupts

- **GIVEN** a sesh showing the working icon
- **WHEN** the user interrupts the agent from its conversation
- **THEN** the sesh shows no activity icon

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
when nothing is left running. A watch, a task that only waits for news such as changes to a page, SHALL NOT be counted
as running. A new conversation in the sesh, or the end of its conversation, SHALL clear it.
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

#### Scenario: A named helper waits for work

- **GIVEN** a sesh whose agent asked for the helper "host" and gave it that name
- **WHEN** "host" finishes its task and waits for work, and nothing else runs
- **THEN** the sesh shows no background icon

#### Scenario: Only a watch is left

- **GIVEN** a sesh whose agent watches a page for changes and runs 1 helper agent
- **WHEN** the helper agent finishes
- **THEN** the sesh shows no background icon, and is not taken as working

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

### Requirement: A declared wait shows with the background work

While a sesh waits for something outside this PC that its agent declared, and its agent is free, sesh SHALL show the
background icon for it, counting the wait as one job, also when nothing else runs. The tooltip SHALL say what it waits
for and until when, and the list of background work SHALL show the wait as its own line, with a button to end it. The
sesh's menu in the list SHALL offer to end it too. The question, working and done icons SHALL still win over it, as
over other background work.

#### Scenario: The agent waits for a CI run

- **GIVEN** a sesh whose agent declared a wait for "CI run on GitHub" until 14:30
- **WHEN** the agent finishes its turn with nothing running
- **THEN** the sesh shows the background icon with the count 1
- **AND** its tooltip says Claude is free and waits for "CI run on GitHub" until 14:30

#### Scenario: The wait in the list

- **GIVEN** a sesh showing the background icon for a declared wait
- **WHEN** the user points at the icon
- **THEN** the list shows a line "Waiting for CI run on GitHub until 14:30" with a button to end the wait

#### Scenario: The user ends the wait

- **GIVEN** a sesh showing the background icon only for a declared wait
- **WHEN** the user ends the wait from the list
- **THEN** the sesh shows no activity icon, and the wait no longer keeps the PC awake

#### Scenario: The user ends the wait from the sesh's menu

- **GIVEN** a sesh that waits for something its agent declared
- **WHEN** the user opens the sesh's menu in the list and chooses to end the wait
- **THEN** the sesh no longer waits

#### Scenario: Working wins

- **GIVEN** a sesh showing the background icon for a declared wait
- **WHEN** the user sends the agent a message
- **THEN** the sesh shows the working icon

### Requirement: Code the agent left running counts as background work

Code the agent left running when its turn ended SHALL count as background work, as one of the other background tasks,
for as long as the agent lists it as running. It SHALL be listed with the background work, with what it does and how
long it has run.

#### Scenario: A turn ends with code still running

- **GIVEN** a sesh whose agent is working, with no background command running
- **WHEN** the agent finishes its turn and leaves code running that it described as "Poll the build"
- **THEN** the sesh shows the background icon with the count 1, and is taken as working
- **AND** its tooltip says "Claude is free. 1 background task is still running"
- **AND** the list of background work has a line "Poll the build" with how long it has run

#### Scenario: Code beside a background command

- **GIVEN** a sesh whose agent is working
- **WHEN** the agent finishes its turn with code and 1 background command still running
- **THEN** the sesh shows the background icon with the count 2
- **AND** its tooltip says "Claude is free. 1 background command and 1 other background task are still running"

#### Scenario: The code has ended

- **GIVEN** a sesh showing the background icon for code the agent left running, and nothing else
- **WHEN** the agent finishes a later turn and no longer lists the code as running
- **THEN** the sesh shows no background icon

### Requirement: A watch is listed as watching

The list of background work SHALL show a watch on a line of its own, with the word "watching" in place of how long it
has run. A watch and a helper waiting for work SHALL be listed while other work keeps the background icon shown, though
neither is counted as running.

#### Scenario: A watch beside running work

- **GIVEN** a sesh whose agent is free while it watches a page for changes and 1 helper agent still runs
- **WHEN** the user points at its background icon
- **THEN** the count shows 1, and the list shows "watching" on the line for the watch
