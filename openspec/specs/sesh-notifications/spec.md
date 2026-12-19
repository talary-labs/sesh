# sesh-notifications Specification

## Purpose

When a sesh the user is not looking at needs them (a finished turn, a question, a permission, an unexpected end), sesh
shows a desktop notification that names the sesh and previews what the agent said, and keeps a history of them. Do not
disturb, which holds notifications back, has its own spec.

## Requirements

### Requirement: A desktop notification when a sesh needs the user

sesh SHALL show a desktop notification when the agent of an open sesh finishes a turn, when it asks the user a question
or waits for the user's permission, and when the sesh's conversation ends unexpectedly. Each of these moments SHALL
give one notification, even when the agent reports the same question more than once. A conversation the user ends
(by closing the sesh, quitting sesh or ending the agent normally) SHALL give none.

#### Scenario: A turn finishes in another sesh

- **GIVEN** two open seshes, and the user is looking at the second
- **WHEN** the agent of the first finishes its turn
- **THEN** a desktop notification says that the first sesh finished its turn

#### Scenario: The agent needs permission

- **GIVEN** an open sesh the user is not looking at, whose agent is working
- **WHEN** the agent waits for the user's permission to run a command
- **THEN** one desktop notification says that the sesh needs permission

#### Scenario: The conversation ends unexpectedly

- **GIVEN** an open sesh the user is not looking at
- **WHEN** its conversation stops with an error
- **THEN** a desktop notification says that the sesh's conversation ended unexpectedly

#### Scenario: The user ends the conversation

- **GIVEN** an open sesh
- **WHEN** the user ends its conversation normally, or closes the sesh
- **THEN** no notification is shown

### Requirement: The notification names the sesh and previews what the agent said

Each notification SHALL name its sesh by title and folder, say what happened (finished, asks, needs permission, ended),
and show a preview of what the agent last said or asked: its last message for a finished turn, the question for a
question, and what it wants to do for a permission. The preview SHALL be at most a few hundred characters, cut at the
end with a mark that shows it was cut. When no text is available, the notification SHALL still say what happened.

#### Scenario: The preview of a finished turn

- **GIVEN** a sesh whose agent ends its turn with "All 42 tests pass. Shall I commit?"
- **WHEN** the notification for that turn is shown
- **THEN** it names the sesh's title and folder, says the sesh finished its turn, and shows "All 42 tests pass. Shall
  I commit?"

#### Scenario: The preview of a question

- **GIVEN** a sesh whose agent asks "Which database should I use?"
- **WHEN** the notification for that question is shown
- **THEN** it shows "Which database should I use?"

#### Scenario: A long message is cut

- **GIVEN** a sesh whose agent ends its turn with a message of several thousand characters
- **WHEN** the notification for that turn is shown
- **THEN** it shows the start of the message, a few hundred characters at most, ending with a mark that shows it was cut

### Requirement: What the agent says is shown as plain text

sesh SHALL show the agent's text in notifications and in the history as plain text only. Formatting, markup and links
in it SHALL be shown as the characters they are, and SHALL NOT open anything when clicked.

#### Scenario: A message with markup and a link

- **GIVEN** a sesh whose agent ends its turn with a message holding markup and a web address
- **WHEN** the notification and its history entry are shown
- **THEN** both show the message's characters as text, and clicking the address opens nothing

### Requirement: One click goes to the sesh

Clicking a desktop notification SHALL switch to its sesh and bring the sesh's windows forward, as switching to the sesh
from the list does, and SHALL mark the notification read.

#### Scenario: The user clicks a notification

- **GIVEN** a desktop notification for a sesh, and sesh behind another program's window
- **WHEN** the user clicks the notification
- **THEN** sesh comes to the front showing that sesh, with the sesh's floating and web windows brought forward

### Requirement: No notification for the sesh the user is looking at

sesh SHALL NOT show a notification, nor add one to the history, for a sesh the user is looking at when the moment
happens. The user looks at a sesh when sesh's window showing it is the active window. When that window shows a split,
the user looks at every sesh of the split that is in view, whichever pane has the keyboard. A pane hidden while
another is maximised is not looked at.

#### Scenario: A turn finishes in the shown sesh

- **GIVEN** the user is looking at a sesh
- **WHEN** its agent finishes its turn
- **THEN** no desktop notification is shown and the history gets no new entry

#### Scenario: sesh is in the background

- **GIVEN** sesh's window shows a sesh, but another program's window is active
- **WHEN** the agent of the shown sesh finishes its turn
- **THEN** a desktop notification is shown

#### Scenario: A turn finishes in another pane

- **GIVEN** sesh's window is the active window and shows a split of A and B, and A has the keyboard
- **WHEN** B's agent finishes its turn
- **THEN** no desktop notification is shown and the history gets no new entry

#### Scenario: A split in the background

- **GIVEN** sesh's window shows a split of A and B, but another program's window is active
- **WHEN** B's agent finishes its turn
- **THEN** a desktop notification is shown for B

#### Scenario: A sesh outside the shown split

- **GIVEN** sesh's window is the active window and shows a split of A and B, and sesh C is open in no split
- **WHEN** C's agent finishes its turn
- **THEN** a desktop notification is shown for C

#### Scenario: A turn finishes in a pane hidden by a maximised one

- **GIVEN** sesh's window is the active window and shows a split of A and B with A maximised
- **WHEN** B's agent finishes its turn
- **THEN** a desktop notification is shown for B

### Requirement: Notification history

sesh SHALL keep a history of its notifications, shown in a panel opened from a Notifications button. The panel SHALL
list the notifications newest first, each with its sesh's title and folder, what happened, when, and the preview. The
history SHALL be kept across restarts, SHALL include the notifications given while sesh was closed, and SHALL keep at
least the most recent two hundred notifications.

#### Scenario: Looking through what was missed

- **GIVEN** three notifications from two seshes
- **WHEN** the user opens the notifications panel
- **THEN** the panel lists the three, newest first, each with its sesh, time and preview

#### Scenario: The history is kept

- **GIVEN** a history with notifications
- **WHEN** sesh restarts
- **THEN** the panel lists the same notifications

#### Scenario: Given while sesh was closed

- **GIVEN** a sesh finished a turn while sesh was closed, and a desktop notification said so
- **WHEN** sesh starts
- **THEN** the panel lists that notification, unread

#### Scenario: An empty history

- **GIVEN** no notifications yet
- **WHEN** the user opens the notifications panel
- **THEN** the panel says that notifications appear there when a sesh needs the user

### Requirement: Going to a sesh from the history

Clicking a notification in the panel SHALL go to its sesh as clicking the desktop notification does, and mark it read.
When the sesh is no longer open, sesh SHALL open it again, as opening it from the session list does.

#### Scenario: Clicking an entry

- **GIVEN** the panel lists a notification for an open sesh
- **WHEN** the user clicks it
- **THEN** the panel closes and sesh shows that sesh with its windows brought forward

#### Scenario: Clicking an entry of a closed sesh

- **GIVEN** the panel lists a notification for a sesh that has since been closed
- **WHEN** the user clicks it
- **THEN** sesh opens the sesh again and shows it

### Requirement: Unread notifications are counted

The Notifications button SHALL show how many notifications are unread, and show no count when none are. While "This
sesh only" is on and a sesh is shown, the count SHALL count only that sesh's unread notifications. A notification SHALL
become read when the user clicks it, marks it done, or looks at its sesh.

#### Scenario: New notifications are counted

- **GIVEN** no unread notifications
- **WHEN** two seshes the user is not looking at finish their turns
- **THEN** the Notifications button shows 2

#### Scenario: Looking at the sesh reads its notifications

- **GIVEN** two unread notifications from one sesh
- **WHEN** the user switches to that sesh
- **THEN** both are read and the count goes down by two

#### Scenario: Counting the shown sesh only

- **GIVEN** "This sesh only" is on, and another sesh than the shown one has an unread notification
- **WHEN** the user looks at the Notifications button
- **THEN** it shows no count

### Requirement: Marking done and clearing

The user SHALL be able to mark one notification done, mark every listed notification done, and clear the listed done
notifications from the history. While the panel lists only the shown sesh's notifications, marking all done and
clearing SHALL leave other seshes' notifications as they are. Done notifications SHALL be shown as done until cleared.

#### Scenario: Mark one done

- **GIVEN** the panel lists an unread notification
- **WHEN** the user marks it done
- **THEN** it is shown as done, it is read, and the count goes down by one

#### Scenario: Clear the done ones

- **GIVEN** a history with done and not done notifications
- **WHEN** the user clears the done ones
- **THEN** only the notifications not done stay in the history, also after a restart

#### Scenario: Mark all done and clear for the shown sesh only

- **GIVEN** "This sesh only" is on, and both the shown sesh and another sesh have notifications not done
- **WHEN** the user marks all done and then clears the done ones
- **THEN** the shown sesh's notifications are gone from the history, and the other sesh's are still there, not done

### Requirement: The history can show the shown sesh only

The notifications panel SHALL have a "This sesh only" switch at its top. While the switch is on and a sesh is shown,
the panel SHALL list only that sesh's notifications and its title SHALL name that sesh. The switch SHALL show whether it
is on, and SHALL say what it does when pointed at. The user's choice SHALL be kept across restarts. When no sesh is
shown, the switch SHALL look off, SHALL not be pressable, SHALL say why when pointed at, and the panel SHALL list every
notification.

#### Scenario: Turning the switch on

- **GIVEN** a history with notifications from two seshes, and the user is looking at the first sesh
- **WHEN** the user turns on "This sesh only" in the notifications panel
- **THEN** the panel lists only the first sesh's notifications, and its title names the first sesh

#### Scenario: Switching sesh while the switch is on

- **GIVEN** "This sesh only" is on
- **WHEN** the user switches to another sesh and opens the notifications panel
- **THEN** the panel lists only that sesh's notifications and its title names it

#### Scenario: No notifications for the shown sesh

- **GIVEN** "This sesh only" is on, and the shown sesh has no notifications
- **WHEN** the user opens the notifications panel
- **THEN** the panel says that this sesh has no notifications, and how to see every sesh's

#### Scenario: No sesh shown

- **GIVEN** "This sesh only" is on, and no sesh is open
- **WHEN** the user opens the notifications panel
- **THEN** the switch looks off and cannot be pressed, its tooltip says it needs a shown sesh, and the panel lists every
  notification

#### Scenario: The choice is kept

- **GIVEN** the user turned on "This sesh only"
- **WHEN** sesh restarts
- **THEN** "This sesh only" is still on
