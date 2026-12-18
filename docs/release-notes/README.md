# Release notes

What each release of sesh added, shown in pictures. The newest release is first. Each feature has its own page, in the
folder of the release it shipped in. An entry says in brackets when a feature replaced or removed something.

sesh shows these pages in its What's new dialog, opened from Help. It reads the list from `index.json` beside this
page, which holds the same entries in the form a program reads; a test keeps the two the same.

A release's folder is named after the release that carries the note: `1.0.` and the number of commits on `main` once
the change is merged. The number is checked just before the merge, and a test fails when a note is of a release newer
than the code it is in.

## 1.0.34

- [What's new](1.0.34/whats-new.md): the release notes inside sesh, with their pictures, and a dot on Help after an
  update.

## 1.0.32

- [Do not disturb button](1.0.32/do-not-disturb-button.md) (changed): the button for all seshes shows only its
  icon while it is off.

## 1.0.31

- [Floating splits](1.0.31/floating-splits.md): a split in a window of its own, on any screen, docked back when you
  are done.

## 1.0.30

- [Split view](1.0.30/split-view.md): two to six seshes side by side, in columns or tiled, with one pane maximised
  when you want it.

## 1.0.25

- [Do not disturb](1.0.25/do-not-disturb.md) (replaces Quiet mode and Mute): no notifications and no windows coming
  forward for a while, and a list of what arrived when it ends.
