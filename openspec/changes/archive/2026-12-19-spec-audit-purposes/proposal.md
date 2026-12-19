# Proposal

## Why

The spec audit of 2026-12-19 left two things for the owner, who has now decided both. Three specs still say "TBD" for
their Purpose. And a pane of a split can be dragged by its header into the Active section, which sesh does and the
owner uses, but no requirement says so.

## What Changes

Specs only. Nothing in sesh changes.

- The Purpose of `bookmarks`, `bookmark-suggestions` and `browser-favourites` is written, from their requirements.
- `sesh-split-view` says what a pane dragged by its header does in the Active section: the same as a drop of that
  sesh's Active entry.

## Capabilities

### Modified Capabilities

- `sesh-split-view`: a pane dragged by its header into the Active section.

## Impact

Four specs. No code and no tests.

## Out of scope

- The Purpose of `list-panels`, which another change is working on.
- `docs/ideas.md`, which keeps its older words as history.
