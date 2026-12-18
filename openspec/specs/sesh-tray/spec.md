# sesh-tray Specification

## Purpose
The sesh icon by the clock: what runs in the background, what it costs in memory, and a way to open or stop it,
with notifications that keep coming while sesh is closed.

## Requirements

### Requirement: The sesh icon by the clock

While any sesh runs, and while sesh is open, a sesh icon SHALL show in the system's notification area. It SHALL show a
small dot while a sesh waits for an answer or permission, or finished a turn the user has not looked at. Its tooltip
SHALL say how many seshes run. Clicking it SHALL open sesh; where the system opens the menu on any click, "Open sesh"
SHALL be the menu's first item. When nothing runs and sesh is closed, the icon SHALL go.

#### Scenario: Running in the background

- **GIVEN** two seshes run and sesh is closed
- **THEN** the sesh icon shows by the clock, saying two seshes run

#### Scenario: Something needs the user

- **GIVEN** sesh is closed and a sesh's agent asks a question
- **THEN** the icon shows a dot

#### Scenario: Open sesh from the icon

- **GIVEN** sesh is closed and seshes run
- **WHEN** the user clicks the icon
- **THEN** sesh opens with its seshes

### Requirement: The icon's menu lists the running seshes

The icon's menu SHALL start with how many seshes run and the memory they use together. Then it SHALL list each running
sesh with what its agent is doing (working, waiting for the user, finished a turn not yet seen, or helpers still at
work), its title, its folder and its memory, each with "Open" and "Stop this sesh". Then it SHALL offer "Open sesh",
"Stop all seshes" and "Quit sesh". Where the system cannot show pictures in menus, the agent's activity SHALL be a text
mark.

#### Scenario: The menu

- **GIVEN** sesh A works on a task in folder "api" and sesh B waits for an answer in folder "vault"
- **WHEN** the user opens the icon's menu
- **THEN** it says two seshes run and their memory together
- **AND** lists A as working in "api" and B as waiting in "vault", each with its memory

#### Scenario: Open one sesh

- **WHEN** the user chooses "Open" on sesh B
- **THEN** sesh opens, showing B

### Requirement: Stopping seshes from the icon

"Stop this sesh" SHALL stop that sesh's conversation and terminals. "Stop all seshes" SHALL stop every sesh. "Quit sesh"
SHALL stop every sesh and close sesh, and SHALL ask first when an agent is working. A stopped sesh SHALL stay among the
open seshes, saying it was stopped and offering to resume it; if sesh is closed, it SHALL be resumed, with its history,
the next time sesh opens.

#### Scenario: Stop one while sesh is open

- **GIVEN** sesh is open with sesh A running
- **WHEN** the user chooses "Stop this sesh" on A in the icon's menu
- **THEN** A's conversation and terminals stop
- **AND** A says it was stopped and offers to resume it

#### Scenario: Stop one while sesh is closed

- **GIVEN** sesh is closed and sesh A runs
- **WHEN** the user stops A from the icon and later opens sesh
- **THEN** A comes back with its conversation resumed

#### Scenario: Quit while an agent works

- **GIVEN** an agent is working on a turn
- **WHEN** the user chooses "Quit sesh"
- **THEN** sesh asks first
- **AND** only on confirmation stops every sesh and closes

### Requirement: Memory per sesh

sesh SHALL show the memory each running sesh uses: its conversation and terminals and every program they started (such
as shells and tool servers), not its web windows. It SHALL show in the icon's menu and in the tooltip of the sesh's row
in the Active panel, and SHALL stand out above about 2 GB. It SHALL be brought up to date every few seconds without
slowing the computer.

#### Scenario: A sesh grows large

- **GIVEN** a sesh whose programs use 2.5 GB
- **THEN** its row's tooltip and its entry in the icon's menu show 2.5 GB, marked as large

### Requirement: Notifications while sesh is closed

While sesh is closed, a sesh that finishes a turn, asks something, needs permission or stops unexpectedly SHALL still
give a desktop notification, by the same rules as when sesh is open. While Do not disturb is on for the sesh, no
desktop notification SHALL be given; once a timed Do not disturb has run out, notifications SHALL be given again, also
while sesh stays closed. Clicking a notification SHALL open sesh on that sesh. When sesh opens, these notifications
SHALL be in the Notifications panel, and none SHALL be given twice.

#### Scenario: A turn finishes while sesh is closed

- **GIVEN** sesh is closed and a sesh's agent works on a task
- **WHEN** the agent finishes its turn
- **THEN** a desktop notification says so
- **WHEN** the user clicks it
- **THEN** sesh opens on that sesh

#### Scenario: Not given twice

- **GIVEN** a notification came while sesh was closed
- **WHEN** sesh opens
- **THEN** the Notifications panel lists it once, unread
- **AND** no second desktop notification is given for it

#### Scenario: Do not disturb while sesh is closed

- **GIVEN** Do not disturb is on for all seshes, and sesh is closed
- **WHEN** a sesh's agent finishes its turn
- **THEN** no desktop notification is given
- **AND** when sesh opens, the Notifications panel lists that turn, unread

#### Scenario: Do not disturb runs out while sesh is closed

- **GIVEN** Do not disturb was on for a set time, and sesh was closed before that time ran out
- **WHEN** a sesh's agent finishes its turn after that time
- **THEN** a desktop notification says so

### Requirement: An update for the background part

When sesh kept using an older background part because seshes were running, sesh and the icon's menu SHALL say that an
update is waiting and offer "Restart sesh host", which stops every sesh and resumes each with its history.

#### Scenario: Restart after an update

- **GIVEN** sesh was updated while seshes ran
- **WHEN** the user chooses "Restart sesh host"
- **THEN** every sesh stops and is resumed with its history
- **AND** the update note goes
