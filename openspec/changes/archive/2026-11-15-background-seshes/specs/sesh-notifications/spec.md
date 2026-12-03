## MODIFIED Requirements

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
