# Release notes

What each release of sesh changed for its user. The newest release is first. Each entry has its own page, in the
folder of the release it shipped in, and starts with its type:

- **Feature**: something new, shown in pictures.
- **Improvement**: something that was there and is better now.
- **Fix**: something that went wrong and is put right, in a few plain sentences. Only a fault that was in a
  published release has an entry. A fault found and fixed while its feature was being built is part of that feature.

An entry says in brackets when it replaced or removed something. A change with nothing for a user (tests, docs, the
build) has no entry.

sesh shows these pages in its What's new dialog, opened from Help. It reads the list from `index.json` beside this
page, which holds the same entries in the form a program reads; a test keeps the two the same.

A release's folder is named after the release that carries the note: `1.0.` and the number of commits on `main` once
the change is merged. The number is checked just before the merge, and a test fails when a note is of a release newer
than the code it is in. When a release was never published because its build failed, its notes move to the folder of
the next published release.

## 1.0.48

- **Fix:** [A panel can be stacked above a group of tabs again](1.0.48/stack-above-a-group-of-tabs.md): the top
  edge of the tabs stacks a panel above the group.

## 1.0.47

- **Fix:** [A Markdown tab follows its file when reading it is slow](1.0.47/markdown-tab-follows-slow-reads.md): a tab
  no longer stops following its file on a slow drive or a busy PC.

## 1.0.46

- **Improvement:** [Put the list's tabs in order](1.0.46/list-panel-tab-order.md): drag a tab of the list's panels
  before or after another tab, or use Move left and Move right.

## 1.0.44

- **Fix:** [The sesh background process ends after "Stop them" on Linux](1.0.44/background-process-ends-on-linux.md):
  on Linux it no longer stays running after "Stop them" or Quit from the tray.

## 1.0.41

- **Feature:** [Bookmarks panel](1.0.41/pages-panel.md): the pages you use, by site, from your bookmarks, favourites
  and browser history, with one search.

## 1.0.39

- **Improvement:** [Release notes show their type](1.0.39/release-notes-show-their-type.md): each entry says whether
  it is a feature, an improvement or a fix, and fixes are listed too.

## 1.0.38

- **Fix:** [A quick second save shows in a Markdown tab](1.0.38/quick-second-save-shows.md): a file saved twice
  within a moment, to the same size, no longer keeps showing its first text.

## 1.0.37

- **Fix:** [Code the agent left running counts as background work](1.0.37/code-left-running-counts.md): a sesh
  whose agent left code running no longer looks free, and the PC stays awake for it.
- **Fix:** [The sesh background process closes without failing](1.0.37/background-process-closes-cleanly.md): on
  Windows it no longer fails as it closes after "Stop them" or Quit from the tray.

## 1.0.34

- **Feature:** [What's new](1.0.34/whats-new.md): the release notes inside sesh, with their pictures, and a dot on
  Help after an update.

## 1.0.33

- **Fix:** [The screen is drawn again after a restart, also on a busy PC](1.0.33/screen-drawn-again-on-a-busy-pc.md):
  a sesh that kept running no longer stays drawn out of place when sesh starts again.

## 1.0.32

- **Improvement:** [Do not disturb button](1.0.32/do-not-disturb-button.md) (changed): the button for all seshes
  shows only its icon while it is off.

## 1.0.31

- **Feature:** [Floating splits](1.0.31/floating-splits.md): a split in a window of its own, on any screen, docked
  back when you are done.
- **Feature:** [Split view](1.0.31/split-view.md): two to six seshes side by side, in columns or tiled, with one
  pane maximised when you want it.

## 1.0.26

- **Fix:** [Only real work counts as background work](1.0.26/only-real-work-counts.md): a helper that waits for
  work and a watch on a page no longer show a sesh as working.

## 1.0.25

- **Feature:** [Do not disturb](1.0.25/do-not-disturb.md) (replaces Quiet mode and Mute): no notifications and no
  windows coming forward for a while, and a list of what arrived when it ends.
