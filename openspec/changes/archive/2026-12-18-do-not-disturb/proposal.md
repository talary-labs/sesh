# Proposal

## Why

The owner shares their screen in meetings. While they do, an agent replies and sesh shows a desktop notification, or a
page the agent opens comes to the front, in view of everyone. Today the owner can only silence desktop notifications
(quiet mode, or mute per sesh), must remember to turn that off again, and nothing stops a page from taking the screen.

## What Changes

- A new "Do not disturb", for all seshes or for one sesh, replaces quiet mode and mute. **BREAKING** for the words
  only: what was quiet mode is now Do not disturb for all seshes, what was mute is Do not disturb for one sesh, and
  both carry over as "on until I turn it off".
- One click on the Do not disturb button at the top right of the window turns it on for all seshes, with the time
  chosen last. A drop-down beside it offers 15 minutes, 30 minutes, 1 hour, 2 hours, 4 hours, 1 day and "Until I turn
  it off". The shown sesh has the same button for itself, with its own remembered time.
- While it is on for a sesh: no desktop notification, also while sesh is closed. No window of sesh comes to the front
  or takes the keyboard by itself. Pages and Markdown files the agent opens still open, but in the background.
  Whatever the user does on purpose works as before.
- The button shows that Do not disturb is on and how long is left. A timed one ends by itself.
- When it ends, sesh shows one list of what arrived meanwhile, each entry a way to its sesh.

Out of scope: a schedule (such as every weekday morning), turning it on by itself when a meeting or a screen share
starts, following the system's own focus or do-not-disturb mode, and silencing sounds of other programs.

## Capabilities

### New Capabilities

- `do-not-disturb`: turning Do not disturb on and off for all seshes or one sesh, its timer, what it holds back, and
  the list shown when it ends.

### Modified Capabilities

- `sesh-notifications`: the requirements for muting a sesh and for quiet mode are removed; Do not disturb replaces them.
- `agent-opens-pages`: a page that is already open is not brought forward while Do not disturb is on for its sesh.
- `agent-opens-markdown`: a file that is already open is not shown while Do not disturb is on for its sesh.
- `sesh-tray`: notifications while sesh is closed follow Do not disturb, and its end time, instead of mute and quiet
  mode.
- `sesh-tabs`: the head bar shows a Do not disturb button for the sesh in place of mute, and one for all seshes.

## Impact

- Notifications, the windows that show seshes, web windows, the browser extension, the agent's open requests, the
  background part that runs while sesh is closed, settings and the saved sesh records.
- Saved data: the quiet mode setting and each sesh's mute are read once and carried over.
- The browser extension gets a new version; an older one still works but selects the pages it opens.
