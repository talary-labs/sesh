## Context

sesh decides what Ctrl+C and Ctrl+V mean from the key's `code`, the physical key, so they work on any keyboard
layout. Keys that a tool injects, such as the clipboard history's Ctrl+V, can arrive with an empty `code`. The key was
then left to the terminal, which sent the agent a control character, and no paste happened.

## Decisions

- **Fall back to the virtual key only when `code` is empty.** A real key press keeps going by its position, as
  before. An injected one is matched by `keyCode` (86 for V, 67 for C), which Chromium's own paste and xterm.js also
  use, so it works on non-Latin layouts too, where `key` is another letter.
- **Alternatives rejected:** go by `key`, which fails on non-Latin layouts; go by `keyCode` always, which would change
  Ctrl+C and Ctrl+V on layouts that move the letters, which work today.

## Risks / Trade-offs

- The cause is inferred, not seen: Windows Sandbox has no clipboard history to test with. The owner checks by hand.
