## ADDED Requirements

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

## MODIFIED Requirements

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
