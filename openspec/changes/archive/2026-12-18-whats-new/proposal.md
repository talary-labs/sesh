# Proposal

## Why

sesh updates itself often, and each release note is a page of pictures in the repo. Someone who uses sesh never sees
them: after an update nothing says what changed, and a new feature is found by chance or not at all.

## What Changes

- **A "What's new" dialog.** At the left, the features grouped by release, newest first; an entry is marked when the
  feature changed or removed something. At the right, the release note of the chosen feature, with its pictures and
  the line under each.
- **One by one.** Previous and Next buttons, and the left and right arrow keys, go through the features. A click on a
  picture shows it large.
- **Opened from Help.** A "What's new" button is at the top of the Help dialog.
- **A dot after an update.** The Help button and the "What's new" button show a small dot after sesh was updated,
  until the user has opened What's new. The first time after an update it opens on the newest feature not looked at
  yet. Nothing is notified and no window comes forward.
- **The notes come from the public repo.** sesh loads the list and the pages, with their pictures, when the dialog
  opens. It shows only the notes of releases up to the installed version, never a feature the user does not have yet.
- **A copy for later.** sesh keeps what it loaded, so the dialog opens with no connection. With no connection and no
  copy it says so and gives the link to the notes on the web.
- **The first content** is the notes that exist: Do not disturb, Split view, Floating splits, the Do not disturb
  button, and this change's own note.
- **The convention for release notes** gains an index a program can read, kept the same as the index for people.

## Capabilities

### New Capabilities

- `whats-new`: showing the release notes inside sesh: the dialog, which notes it shows, how it says that sesh was
  updated, and how it behaves with no connection.

### Modified Capabilities

None.

## Impact

The Help dialog and the Help button, a new dialog, a request to the public repo when the dialog opens, a copy of the
notes in the user's data, and the convention for writing release notes.

## Out of scope

- Opening What's new by itself after an update, a notification, or a list of changes that are not release notes.
- Notes in other languages, searching the notes, and notes for releases newer than the installed one.
- Showing anything but the notes' own pages and pictures.
