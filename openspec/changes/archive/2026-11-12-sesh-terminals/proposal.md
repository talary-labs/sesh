## Why

Work in a sesh often needs a plain terminal next to the conversation: to run a build, look at logs or use git. Today the
user must open one outside sesh, where it is not tied to the sesh and gets lost among other windows. The idea list plans
tabs inside a sesh once a sesh holds more than its conversation.

## What Changes

- A "+" in the shown sesh's header opens a new terminal in the sesh's folder, as a tab of that sesh.
- The user chooses which shell a new terminal runs: a default shell in Settings, picked from the shells installed on
  the computer, and any other installed shell from a list beside the "+".
- The sesh's tabs sit in a row: the conversation first, then its terminals. Clicking a tab shows it.
- A terminal tab closes with its own close button, or when its shell exits.
- Each tab floats on its own, in its own window: the conversation tab as today, or any terminal tab. Floating the
  conversation does not take the terminal tabs with it.
- Closing a sesh closes its terminals too. sesh asks first when a terminal may still be running a command.
- Resuming a sesh opens its conversation only. Terminals are not brought back.

## Capabilities

### New Capabilities

- `sesh-terminals`: extra terminals inside a sesh, shown as tabs beside its conversation.

### Modified Capabilities

None. Floating the conversation and closing a sesh keep working as their specs say; the new capability adds to them.

## Out of scope

- Bringing terminals back after a resume or a restart.
- Split panes.
- Shells sesh does not find by itself, such as one the user adds by its path.

## Impact

The header of the shown sesh, the terminals sesh runs, Settings, floating windows and closing a sesh.
