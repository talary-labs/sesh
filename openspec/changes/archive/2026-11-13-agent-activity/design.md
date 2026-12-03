## Context

sesh starts Claude Code in each sesh with a per-sesh `--settings` file (`src/main/agent/launch.ts`). Its SessionStart hook
appends the hook input as one JSON line to `conversation-events.jsonl`, and `ConversationWatcher` follows that file to
notice `/clear`. Claude Code runs hook commands through bash (Git Bash on Windows), and the existing hooks use shell
builtins only, so no program has to be on `PATH`.

The open seshes are listed only in the Active section: the folder groups and Hidden leave out open seshes
(`withoutOpen`). Only an open sesh has a running agent. So the Active entry is the one list entry that can show
activity. The sesh's tab row shows when it has more than one tab.

The next change, rich notifications, needs the same stream of agent events (a turn ended, a question, its text).

## Goals / Non-Goals

**Goals:** follow each running sesh's agent as idle, working, question or done; show it on the Active entry and the
conversation tab with tooltips; clear Done when the user looks; leave a reusable event stream for notifications.

**Non-Goals:** notifications, sub-agent activity, activity of other terminals, persisting activity across restarts.

## Decisions

### 1. More hooks, same events file

The settings file adds hooks for `UserPromptSubmit`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`,
`PermissionRequest`, `Notification`, `Stop`, `StopFailure` and `SessionEnd`, all appending to the existing `conversation-events.jsonl`. One file and one watcher per sesh stay the
single stream of agent events; `ConversationWatcher` now emits `event` for every line with a `hook_event_name`, besides
`conversation` for a new conversation. Rich notifications subscribes to the same `event`.

Hook inputs can be large: `UserPromptSubmit` holds a pasted prompt, `PreToolUse` the whole content of a file the agent
writes, `PostToolUse` a tool's whole output. Bash's `read` takes a pipe one byte at a time (about 1.4 s per MB in Git
Bash, and hooks hold up the agent), so:

- `Notification`, `Stop`, `StopFailure`, `SessionStart` and `SessionEnd` keep their whole input. They are small, and notifications will
  want the message and the agent's last text.
- `UserPromptSubmit`, `PostToolUse`, `PostToolUseFailure` and `PermissionRequest` write a fixed line with only the
  event name (the last two also hold a tool's input or output).
- `PreToolUse` reads the first 2048 characters, takes `tool_name` with a bash regex, and writes the event name and tool
  name.
- Every hook that does not copy its input reads the rest in 64 KB blocks and drops it (`read -N 65536`), so the agent is
  never left writing to a closed pipe (Node reports that as an error; a quick unit test hit it). 1 MB drains in about
  0.3 s.

`sessionStartConversation` now requires `hook_event_name: SessionStart`. Other events carry `session_id` too, and
`SessionEnd` of the conversation `/clear` left could otherwise switch the sesh back to it.

Alternative considered: `"async": true` hooks so the agent never waits. Rejected: async hooks may write out of order,
and a late `PreToolUse` after `Stop` would show Working forever.

`StopFailure` ends a turn that failed on an API error, which fires no `Stop`; without it the spinner would never stop.
`PermissionRequest` shows the question as the permission dialog opens. Claude Code skips a hook event it does not know
and keeps the rest of the settings file (checked in its hooks and settings docs), so older versions lose only that
event.

### 2. Activity as a pure function of events

`activityAfter(current, event, lookingAt)` in `src/main/seshes/agent-activity.ts`:

| Event | Activity after |
| --- | --- |
| `UserPromptSubmit`, `PostToolUse`, `PostToolUseFailure` | working |
| `PermissionRequest` | question |
| `PreToolUse` with `AskUserQuestion` or `ExitPlanMode` | question |
| `PreToolUse`, other tools | working |
| `Notification` `permission_prompt`, `elicitation_dialog`, `elicitation_url_dialog` or `agent_needs_input` | question |
| `Notification` `idle_prompt` while working | idle (a turn ended without a Stop) |
| `Stop`, `StopFailure` | done, or idle when the user looks at the sesh |
| `SessionStart` (not `compact`), `SessionEnd` | idle |

`idle_prompt` after a normal turn is ignored: it is Claude Code's "still waiting" reminder after 60 s, and showing a
question then would be noise. Compacting restarts the conversation in the middle of a turn, so it changes nothing.

### 3. Interrupts: Esc and Ctrl+C typed into the conversation

Claude Code fires no `Stop` when the user interrupts with Esc. `TerminalHost` now emits `input` for what the user types
into a tab; when the conversation tab gets Esc on its own (`\x1b`, not part of an arrow key sequence) or Ctrl+C while
working or asking, the activity becomes idle. Tool events read after an interrupt are ignored until the user's next
message, as they may have been written just before it. Enter typed while a question shows counts as an answer and shows
Working: denying a permission with No reports no event. `idle_prompt` (decision 2) is a second safety net.

Alternatives considered: watching terminal output go quiet (Claude Code animates while it works). Rejected: it relies on
how Claude Code draws its screen, and a long silent tool would look idle.

### 4. Seen means looking at the sesh

`SeshManager` holds the activity in each open sesh's state and sends it in `OpenSesh.activity`, only changing (and
emitting `changed`) on a real transition, so a burst of tool events costs nothing. `SeshWindows.isLookingAt(seshId)`:
the main window has the keyboard, is not minimised and shows the sesh (one brought forward there, not in a floating
window), or a floating window of the sesh has the keyboard. `Stop` while looking gives idle at once. `markSeen` turns done into idle when a sesh is brought forward
(`onShown`, every switch goes through it) and on `browser-window-focus` for the sesh the focused window shows. A question
is never cleared by looking.

Activity is not persisted: a sesh that starts, reopens or is restored starts idle, and an ended conversation is idle.

### 5. UI

`ActivityIcon` (`src/renderer/src/components/ActivityIcon.tsx`, lucide), a small component any row or tab showing an open
sesh can use (the next change lists open seshes in the folder and pinned groups too): `LoaderCircle` spinning in the accent colour for working, `MessageCircleQuestionMark` in the
warning colour for question, `CircleCheck` in the running green for done. It replaces the running dot on the Active
entry while there is activity, and follows the label on the conversation tab. Tooltips add "Claude is working",
"Claude is waiting for your answer or permission" or "Claude finished its turn. Show this sesh to see what it did".
The spin stops under `prefers-reduced-motion`. `data-activity` on both buttons is what the end-to-end tests read.

The folder groups and Hidden show only closed seshes and conversations outside sesh, which have no running agent, so they
get no icon. The spec says so instead of promising an icon there.

## Risks / Trade-offs

- **Interrupt detection by keys** can miss an interrupt made another way, leaving Working on until the next event or
  `idle_prompt`. Accepted; recorded here.
- **A Notification `permission_prompt` arrives only when Claude Code shows the prompt;** permissions allowed by the user's
  settings never show a question, which is right.
- **Hooks merge with the user's own.** sesh's hooks only append to its own file and print nothing, so they do not change
  the agent's behaviour.

## Test strategy

Unit: `activityAfter` and interrupts, the hook commands run in real Git Bash with an empty `PATH` (100 KB input), the
watcher's `event`, `SeshManager` transitions with `isLookingAt`, `SeshWindows.isLookingAt`. End-to-end: the fake agent
gains `/hook <event> [JSON]` to run its hooks as Claude Code would; the test appends a `Stop` line directly while another
sesh is shown, since typing into the first sesh would make the user look at it.
