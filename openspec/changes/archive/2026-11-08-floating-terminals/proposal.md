# Proposal

## Why

The owner works across several monitors. Today a sesh's conversation can only be seen inside sesh's main window, one
sesh at a time. To watch one agent work while talking to another, or to keep a long investigation on a second screen,
the user has to keep switching tabs. The conversation is the centre of a sesh, so it needs to go wherever the user wants
to look at it.

This change lets any sesh's terminal leave the main window and sit on its own, on any screen, and come back again,
without the conversation noticing.

## What Changes

- **Float a sesh's terminal.** From its tab, or with a keyboard shortcut, the user pulls a sesh's terminal out of the
  main window into a window of its own.
- **Put it anywhere.** A floating window can be moved to any screen and resized like any other window. Its text stays
  sharp on screens with different scaling.
- **The conversation does not notice.** When the terminal floats or docks back, the conversation keeps running, and its
  screen and scroll-back history stay as they were. Nothing the agent writes while it moves is lost.
- **Dock it back.** The user docks a floating terminal back into the main window from the floating window or from the
  sesh's tab. Closing the floating window also docks it back. It never ends the conversation.
- **The tab knows.** While a sesh's terminal floats, its tab in the main window shows that it is floating, and clicking
  the tab brings the floating window forward. Switching to that sesh by keyboard does the same.
- **Several at once.** Any number of seshes can float at the same time, each in its own window, each named after its
  sesh.
- **Same terminal everywhere.** Keyboard, copy and paste, links, font and zoom work in a floating window exactly as they
  do in the main window.
- **Same place again.** While sesh is running, floating a sesh a second time puts its window back where it last was,
  at the same size. If that screen has gone, the window opens on a screen that is there.
- **Closing.** Closing a sesh's tab, or closing sesh, also closes its floating window, with the same confirmation as
  today.

**Out of scope for this change:**

- Remembering floating windows across a restart of sesh. That is change 6, `restore-after-restart`.
- Web pages and Edge windows that belong to a sesh, and bringing them forward on switch. That is change 5,
  `sesh-web-pages`.
- Hiding or minimising other seshes' floating windows when switching sesh. Floating terminals stay where the user put
  them.
- Floating tools, embedded windows and anything else beside the terminal (P2 in `docs/ideas.md`).
- Several seshes in one floating window, split panes, and extra terminals in a sesh besides its conversation.
- Floating the session list or other parts of sesh's main window.

## Capabilities

### New Capabilities

- `floating-terminals`: pulling a sesh's terminal out into its own window and docking it back, how a floating window
  behaves (moving, resizing, closing, screens going away), how it stays tied to its sesh's tab, and how the terminal
  works the same in it.

### Modified Capabilities

None. The behaviour of `sesh-launch`, `sesh-tabs` and `sesh-terminal` stays as it is; this change adds to it for seshes
whose terminal floats.

## Impact

- sesh gains a second kind of window. The main window stays the home of the tabs.
- Every sesh-terminal guarantee (rendering, font, zoom, copy and paste, links, keyboard, resizing) must now hold in
  floating windows too.
- Builds on `start-a-sesh`. Change 6 (`restore-after-restart`) will rely on sesh knowing where each floating window is.
- Runs on Windows and Linux. macOS later.
