## Why

The Notifications panel lists every sesh's notifications together, and the unread count on the Notifications button
counts them all. When the owner works in one sesh and wants to see only what that sesh said, finished or asked, they
have to read past the others. A count beside each sesh's Mute bell was considered and turned down, as it would crowd
the top bar.

## What Changes

- A switch at the top of the Notifications panel, "This sesh only", shown as one icon that lights up while it is on,
  with a tooltip saying what it does.
- While it is on, the panel lists only the shown sesh's notifications, and the panel title names that sesh. The unread
  count, in the panel and on the Notifications button in the top bar, counts only the shown sesh's unread
  notifications.
- With no sesh shown, the switch looks off, cannot be pressed, and its tooltip says why. The panel then lists every
  notification.
- The choice is kept across restarts.
- Mark all done and Clear done act only on the notifications listed.
- Muting a sesh stays as it is.
- Help explains the switch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-notifications`: the history panel can be narrowed to the shown sesh, with its unread count, and marking all
  done and clearing act on what is listed.

## Out of scope

- A count of unread notifications beside each sesh, in the top bar or in the list.
- Narrowing to another sesh than the shown one, or to a folder.
- Changes to desktop notifications, Mute or quiet mode.

## Impact

The Notifications panel and the Notifications button in the top bar, the saved settings, Help, and the end-to-end
notification tests.
