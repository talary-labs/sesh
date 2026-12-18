# do-not-disturb Specification

## Purpose

Do not disturb keeps sesh from interrupting the user, for all seshes or for one: no desktop notification, no window
that comes to the front by itself, and pages and files that open in the background. It can end by itself after a set
time, and then shows what arrived meanwhile.

## Requirements

### Requirement: Do not disturb for all seshes

sesh SHALL have a Do not disturb button at the top right of its main window. One click SHALL turn Do not disturb on for
all seshes, for the time the user chose last there, or until they turn it off when they never chose. While it is on,
one click SHALL turn it off. It SHALL cover every sesh, also one opened after it was turned on. Whether it is on, and
until when, SHALL be kept across restarts.

#### Scenario: One click turns it on

- **GIVEN** Do not disturb is off, and the user last chose 1 hour for all seshes
- **WHEN** the user clicks the Do not disturb button
- **THEN** Do not disturb is on for all seshes, for 1 hour

#### Scenario: One click turns it off

- **GIVEN** Do not disturb is on for all seshes
- **WHEN** the user clicks the Do not disturb button
- **THEN** Do not disturb is off for all seshes

#### Scenario: Kept across a restart

- **GIVEN** Do not disturb is on for all seshes until the user turns it off
- **WHEN** sesh restarts
- **THEN** Do not disturb is still on for all seshes

### Requirement: Choosing how long

Beside the Do not disturb button, a drop-down SHALL offer 15 minutes, 30 minutes, 1 hour, 2 hours, 4 hours, 1 day and
"Until I turn it off". Choosing one SHALL turn Do not disturb on for that long, counted from the choice, also when it
was on already, and sesh SHALL remember the choice for the next single click, across restarts. The drop-down SHALL mark
the remembered choice, and while Do not disturb is on it SHALL also offer "Turn off".

#### Scenario: Choosing a time

- **GIVEN** Do not disturb is off
- **WHEN** the user chooses 30 minutes from the drop-down
- **THEN** Do not disturb is on for 30 minutes
- **AND** the next single click that turns it on uses 30 minutes

#### Scenario: Choosing again while it is on

- **GIVEN** Do not disturb has been on for 20 of its 30 minutes
- **WHEN** the user chooses 2 hours from the drop-down
- **THEN** Do not disturb is on for 2 hours from now

#### Scenario: Turn off from the drop-down

- **GIVEN** Do not disturb is on
- **WHEN** the user opens the drop-down
- **THEN** it offers "Turn off", and choosing it turns Do not disturb off

### Requirement: Do not disturb for one sesh

The shown sesh SHALL have its own Do not disturb button with the same drop-down, in the head bar. It SHALL work as the
one for all seshes but cover only that sesh. sesh SHALL remember the last choice of time made on a sesh's button, one
choice for every sesh's button, apart from the choice for all seshes. A sesh SHALL keep its Do not disturb when it is
closed and opened again, and across restarts.

#### Scenario: Only that sesh

- **GIVEN** two open seshes, and Do not disturb on for the first only
- **WHEN** the agents of both finish a turn while the user looks at neither
- **THEN** a desktop notification is shown for the second sesh, and none for the first

#### Scenario: Its own remembered time

- **GIVEN** the user last chose 4 hours for all seshes, and 15 minutes on a sesh's own button
- **WHEN** the user clicks the Do not disturb button of another sesh
- **THEN** Do not disturb is on for that sesh for 15 minutes

### Requirement: The button shows that it is on and how long is left

While Do not disturb is on, its button SHALL look on and SHALL show the time left, or that it stays on until turned
off. The button for all seshes SHALL also show its name while it is on, and only its icon while it is off. The time
left SHALL be kept up to date at least once a minute. The button of a sesh that Do not disturb for all seshes covers
SHALL say so when pointed at. Every button and every choice in the drop-down SHALL have a tooltip that says what it
does.

#### Scenario: Time left

- **GIVEN** Do not disturb was turned on for 1 hour, 15 minutes ago
- **WHEN** the user looks at the button
- **THEN** it looks on and shows that 45 minutes are left

#### Scenario: Until turned off

- **GIVEN** Do not disturb is on until the user turns it off
- **WHEN** the user looks at the button
- **THEN** it looks on and shows no time

#### Scenario: Off shows the icon only

- **GIVEN** Do not disturb is off for all seshes
- **WHEN** the user looks at the top bar
- **THEN** the Do not disturb button shows its icon without its name
- **AND** pointing at it says what it does

### Requirement: No desktop notifications during Do not disturb

While Do not disturb is on for a sesh, sesh SHALL show no desktop notification for it. The moment SHALL still be added
to the notification history, by the same rules as without Do not disturb.

#### Scenario: A turn finishes during Do not disturb

- **GIVEN** Do not disturb is on for all seshes
- **WHEN** the agent of a sesh the user is not looking at finishes its turn
- **THEN** no desktop notification is shown, and the history gets an entry for it

### Requirement: No window comes forward by itself during Do not disturb

While Do not disturb is on for a sesh, sesh SHALL NOT bring that sesh's windows, or its web windows, to the front, and
SHALL NOT give them the keyboard, unless the user asked for it. What the user does on purpose SHALL work as without Do
not disturb: choosing a sesh in the list, clicking a notification or an entry of the notification history, choosing a
sesh from the icon by the clock, using a keyboard shortcut, clicking a tab of a web page, and opening a page, a file or
a bookmark themselves.

#### Scenario: The user switches sesh

- **GIVEN** Do not disturb is on for all seshes
- **WHEN** the user clicks another sesh in the list
- **THEN** sesh shows that sesh and brings its windows forward, as without Do not disturb

### Requirement: Pages the agent opens during Do not disturb open in the background

While Do not disturb is on for a sesh, a page its agent or a tool opens SHALL still open as a page of the sesh, without
coming to the front and without taking the keyboard: in a sesh's tab group as a tab that is not selected, and
otherwise in a browser window kept minimised. The agent SHALL be told the page opened in the background. Where sesh
cannot open a page without it coming to the front, sesh SHALL NOT open it then: it SHALL hold the page as a question in
the sesh, as with "Ask first", and tell the agent so. A page or link the user opens SHALL open as without Do not
disturb.

#### Scenario: A page opens in the sesh's tab group

- **GIVEN** Do not disturb is on for a sesh whose pages are in a tab group
- **WHEN** its agent opens a page
- **THEN** the page is a new tab of that group, the tab selected before is still selected, and the browser's window
  does not come to the front
- **AND** the agent is told the page opened in the background

#### Scenario: A page opens in a new window

- **GIVEN** Do not disturb is on for a sesh with no web pages
- **WHEN** its agent opens a page
- **THEN** the page opens in a minimised browser window that belongs to the sesh
- **AND** the window that had the keyboard still has it

#### Scenario: A page that cannot open in the background

- **GIVEN** Do not disturb is on for a sesh, and the user's settings open the agent's pages outside sesh
- **WHEN** its agent opens a page
- **THEN** no page opens
- **AND** the sesh asks the user whether to open it, and the agent is told so

#### Scenario: An older browser extension

- **GIVEN** Do not disturb is on for a sesh, and the browser runs a version of sesh's extension from before Do not
  disturb
- **WHEN** its agent opens a page
- **THEN** no page opens, and the sesh asks the user whether to open it
- **AND** sesh tells the user, once, that the browser must load the newer extension

#### Scenario: A link the user clicks

- **GIVEN** Do not disturb is on for a sesh
- **WHEN** the user clicks a link in its conversation
- **THEN** the page opens and comes to the front, as without Do not disturb

### Requirement: What opened in the background is in the notification history

Each page or Markdown file opened in the background, and each one held as a question, during Do not disturb SHALL get
an entry in the notification history that names its sesh and the page or file. No desktop notification SHALL be shown
for it.

#### Scenario: A page opened in the background is listed

- **GIVEN** Do not disturb is on for a sesh
- **WHEN** its agent opens a page, which opens in the background
- **THEN** the notification history has an unread entry for that sesh that names the page

### Requirement: A timed Do not disturb ends by itself

A Do not disturb turned on for a set time SHALL end when that time has passed, without the user doing anything. One
whose time passed while sesh was closed SHALL have ended when sesh starts.

#### Scenario: The time runs out

- **GIVEN** Do not disturb was turned on for 15 minutes
- **WHEN** 15 minutes have passed
- **THEN** Do not disturb is off and its button looks off
- **AND** the next sesh that needs the user gets a desktop notification

#### Scenario: The time ran out while sesh was closed

- **GIVEN** Do not disturb was turned on for 15 minutes, and sesh was closed and started again an hour later
- **WHEN** sesh has started
- **THEN** Do not disturb is off

### Requirement: What arrived meanwhile is shown as one list when Do not disturb ends

When Do not disturb ends for a sesh, by its timer or by the user's hand, and the sesh is no longer covered by another
Do not disturb, sesh SHALL show one list, titled "While Do not disturb was on", of the unread notification history
entries that arrived for the seshes it covered while it was on, those given while sesh was closed included. A page or
file that opened in the background, or is held, SHALL be listed also when the user has looked at its sesh. Each entry
SHALL go to its sesh on click, as an entry of the notification history does. With nothing to list, no list SHALL be
shown. Showing the list SHALL NOT bring sesh to the front or take the keyboard. When sesh is not in front, sesh SHALL
show one desktop notification that says Do not disturb ended and how many things arrived; clicking it SHALL bring sesh
to the front.

#### Scenario: The list after a meeting

- **GIVEN** Do not disturb was on for all seshes, and meanwhile two seshes finished a turn and an agent opened a page in
  the background
- **WHEN** the user turns Do not disturb off
- **THEN** sesh shows a list "While Do not disturb was on" with those three entries
- **WHEN** the user clicks one
- **THEN** the list closes and sesh shows that entry's sesh

#### Scenario: Nothing arrived

- **GIVEN** Do not disturb was on, and nothing arrived meanwhile
- **WHEN** it ends
- **THEN** no list is shown

#### Scenario: Already seen

- **GIVEN** Do not disturb was on, a sesh finished a turn meanwhile, and the user has looked at that sesh since
- **WHEN** Do not disturb ends
- **THEN** no list is shown

#### Scenario: A page opened behind the sesh the user looks at

- **GIVEN** Do not disturb is on, and the agent of the sesh the user is looking at opened a page in the background
- **WHEN** Do not disturb ends
- **THEN** the list shows the entry for that page

#### Scenario: Ending while sesh is behind another program

- **GIVEN** Do not disturb is on for 15 minutes, a sesh finished a turn meanwhile, and another program's window is in
  front
- **WHEN** the 15 minutes have passed
- **THEN** sesh stays behind, and one desktop notification says Do not disturb ended and that 1 thing arrived

#### Scenario: Still covered by the other one

- **GIVEN** Do not disturb is on for all seshes and for one sesh
- **WHEN** the one for that sesh ends
- **THEN** no list is shown for it until Do not disturb for all seshes ends too

### Requirement: Quiet mode and mute carry over

When sesh starts with data from a version that had quiet mode and mute, quiet mode that was on SHALL become Do not
disturb for all seshes, and each muted sesh SHALL have Do not disturb on for itself, both until the user turns them
off. Saved data from that version SHALL still load.

#### Scenario: Quiet mode was on

- **GIVEN** quiet mode was on when an older sesh last ran
- **WHEN** this sesh starts
- **THEN** Do not disturb is on for all seshes, until the user turns it off

#### Scenario: A sesh was muted

- **GIVEN** a sesh was muted in an older sesh
- **WHEN** this sesh starts
- **THEN** Do not disturb is on for that sesh, until the user turns it off
