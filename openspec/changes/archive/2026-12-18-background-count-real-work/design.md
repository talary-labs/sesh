# Design

- A launch of a helper is kept when it has a name, not only when it says it runs in the background: Claude Code runs
  named helpers in the background without saying so. The name then links the "waits for work" signal to the listed task.
- A watch is a listed task of kind "other" whose description starts with "live updates for". It gets the same `idle`
  flag as a waiting helper, so one rule removes both from the count. The list shows "watching" for it.
- Risk: the description text is Claude Code's. If it changes, the watch is counted again, as before this change.
