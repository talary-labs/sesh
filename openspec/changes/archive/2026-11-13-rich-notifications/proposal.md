## Why

The owner runs several seshes at once and works in other programs while the agents work. Today a sesh only shows that
it needs the owner inside sesh's own window (the working, question and done icons). When sesh is behind another window,
nothing tells the owner that an agent has finished, is waiting for an answer, or has stopped. The owner relies on rich
desktop notifications for exactly this in another tool, and wants the same in sesh: enough text to decide whether to go
and look, and one click to get there.

## What Changes

- A desktop notification when the agent of a sesh finishes a turn, asks a question or needs permission, or when its
  conversation ends unexpectedly.
- The notification names the sesh (its title and folder) and shows a preview of what the agent said or asked, a few
  hundred characters at most, as plain text.
- Clicking the notification switches to that sesh and brings its windows forward, as switching seshes does today.
- A notification history inside sesh: a panel listing recent notifications newest first, each with its sesh, time and
  preview. The owner can click one to go to its sesh, mark one done, mark all done and clear the done ones. The
  panel's button shows how many are unread. The history is kept across restarts.
- Not noisy:
  - no notification for the sesh the owner is looking at;
  - each sesh can be muted, which stops its desktop notifications;
  - a quiet mode setting stops all desktop notifications.
  The history still records notifications from muted seshes and in quiet mode, so nothing is lost.
- The working, question and done icons in the list and on the tabs stay as they are; notifications follow the same
  moments.

## Out of scope

- Notifications on the phone (Android). The phone story is Remote Control, later.
- Answering the agent from the notification itself (buttons or a reply box in the notification).
- Sounds chosen by sesh, and notification rules per kind (for example only questions).
- Notifications for a sesh's tools, terminals or web pages.

## Capabilities

### New Capabilities

- `sesh-notifications`: desktop notifications when a sesh needs the owner, the notification history panel, muting a
  sesh and quiet mode.

### Modified Capabilities

None.

## Impact

- The owner gets desktop notifications from sesh. On Windows these need sesh's Start menu shortcut to carry sesh's
  application identity; the design says how that is set up.
- A new setting (quiet mode), a new button in the top bar (Notifications), and a mute switch for the shown sesh.
- A new file in sesh's data folder keeps the notification history.
