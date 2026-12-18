# Design

- Claude Code lists what still runs when a turn ends. Code left running in its Code Mode is in that list as a task of
  type `shell` with a description and no `command`. A background command is a `shell` with a `command`.
- sesh counts commands no higher than the shell programs it finds under the conversation's process, so a command that
  ended since the list is not counted. The code runs inside the agent, so no shell program is found for it and it
  counted as none.
- A listed `shell` with no `command`, or an empty one, is now taken as kind "other": counted without looking for a
  shell program, and listed with its description like a workflow. It leaves the count at the next finished turn that
  no longer lists it, or with the conversation, as the other tasks of that kind do.
- Alternative not taken: never cap commands by the shell programs found. A command that ended would then stay counted
  until the next turn, which the cap was made to prevent.
- Risk: the list's format is Claude Code's, and Code Mode is experimental. If a background command were listed with no
  `command`, it would be counted until the next finished turn and not drop when its shell ends. If the code came to be
  listed some other way, it would go uncounted again, as before this change.
- Not run against Claude Code for this change: decided from the code and from the test noted in `docs/ideas.md` entry
  49. Checked by unit tests on the list.
