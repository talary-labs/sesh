# Proposal

## Why

What's new lists what each release changed, but an entry does not say what kind of change it is, and only features
were listed. The owner wants to see at a glance whether an entry is something new, something made better or
something put right, and wants the fixes in the list too, as a fix is often what a user waited for.

## What Changes

- Every entry of the release notes has a type: Feature, Improvement or Fix.
- What's new shows the type as a small label at the start of each entry in the list, and beside the title of the
  chosen note.
- Fixes are listed. A fix has a short note in plain words, and a picture only when there is something to see.
- An entry whose type is missing or not one of the three is not shown.
- The fixes of the releases since 1.0.26 get their notes, and the notes that exist get their type.

Out of scope: filtering the list by type, and notes for changes with nothing for a user.

## Capabilities

### Modified Capabilities

- `whats-new`: entries carry a type, and a note may have no picture.

## Impact

The release notes and their two indexes, the What's new dialog, and the rule for writing a release note.
