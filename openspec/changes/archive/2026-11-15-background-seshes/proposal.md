## Why

Since `sesh-host`, seshes keep running when the sesh window closes, but nothing shows that they do. The owner cannot see
what still runs, how much memory it takes, or stop it without opening sesh again. A sesh that finishes or asks a
question while sesh is closed goes unnoticed, and closing sesh gives no choice between keeping the work and stopping it.

## What Changes

- Closing the sesh window while seshes run asks, the first time, whether to keep them running or stop them, with
  "Remember my choice". The choice can be changed in Settings. With nothing running, sesh closes without asking.
- A sesh icon by the clock while seshes run or sesh is open. It shows a dot when a sesh asks something or finished a turn
  the owner has not seen. Clicking it opens sesh. Its menu shows how many seshes run and their memory, then each running
  sesh with what its agent does, its title, folder and memory, to open or stop it. It also offers Open sesh, Stop all
  seshes, and Quit sesh (which stops all seshes, and asks first when an agent is working).
- Each sesh's memory: what its conversation and terminals use, including the programs they started. It shows in the
  icon's menu and in the sesh's row in the Active panel, and stands out when it is large.
- Desktop notifications keep coming while sesh is closed, and a click opens sesh on that sesh. They are added to the
  Notifications panel when sesh opens again, and are not given twice.
- Stopping a sesh from the icon stops its work; the sesh comes back resumed, with its history, the next time it shows.
- When a newer sesh had to keep using an older background part (because seshes were running), the icon and sesh offer
  to restart it, which stops and resumes the seshes.
- On a desktop with no notification area, seshes still keep running, and the close question says how to stop them.

## Out of scope

- Phone notifications, and actions inside a notification.
- Memory of web windows and of sesh itself.
- Starting sesh with the computer.

## Capabilities

### New Capabilities

- `sesh-tray`: the icon by the clock, its menu, memory per sesh, and notifications while sesh is closed.

### Modified Capabilities

- `sesh-tabs`: closing sesh asks once whether to keep running seshes or stop them.
- `floating-terminals`: closing sesh with floating seshes follows the same question.
- `seshes-keep-running`: the seshes keep running only when the owner chose so; stopping them resumes them later.
- `sesh-notifications`: notifications while sesh is closed join the history.

## Impact

The owner always knows what runs in the background and what it costs, and can stop it from the icon. A new setting,
"When sesh closes with seshes running", holds the remembered choice. The background part of sesh now shows the icon
and notifications itself, which takes more memory than before (see design.md).
