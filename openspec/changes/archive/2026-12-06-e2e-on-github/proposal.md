# Proposal

## Why

The first runs of sesh's tests on the repository host's Windows and Linux machines failed. Most causes were in the
tests, but three were sesh's own behaviour: a Markdown tab could miss a save, sesh could warn wrongly that its data was
outside the user's own folder, and sesh run from the Linux package started its background part from a place that goes
away when sesh closes. The tests must also pass on those machines, so the nightly run means something.

## What Changes

- A Markdown tab shows a save that replaces the file, also when the new file has the same size and time as the old one.
  A change that leaves the text as it is reloads nothing.
- sesh warns that its data is outside the user's own folder only when it is, however the folder's path is spelled.
- sesh run from the Linux package keeps its seshes running after it closes, and opens again from the tray.
- Settings names the system's file manager on every system.
- The end-to-end tests pass on the repository host's Windows and Linux machines.
- Out of scope: the one test there that failed twice in about 170 runs and could not be caught; a failed test runs once
  more on those machines and is reported.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-markdown`: the tab follows a save that replaces the file.
- `seshes-keep-running`: sesh says when its data is kept outside the user's own folder, and only then.
- `sesh-install`: seshes keep running when sesh was started from the Linux package.

## Impact

- The Markdown file service, the check of the data folder, how the app names its own executable, one Settings tooltip.
- The end-to-end harness and the nightly workflow.
