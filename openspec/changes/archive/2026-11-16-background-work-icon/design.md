## Context

The agent activity of a sesh comes from Claude Code hooks that sesh adds with `--settings` (`src/main/agent/launch.ts`).
Each hook appends a JSON line to the sesh's `conversation-events.jsonl`; `SeshManager` reads them and keeps one
`AgentActivity` per open sesh (idle, working, question, done). When a turn ends with work left in the background, the
activity is idle and nothing shows.

What Claude Code 2.1.325 offers was checked by reading the strings of `claude.exe`, not by running it:

- Every hook input starts with `session_id`, `transcript_path`, `cwd`, `scratchpad_dir`, `prompt_id`,
  `permission_mode`, then `agent_id` ("Present only when the hook fires from within a subagent"), `agent_type`,
  `effort`, and only then `hook_event_name` and the event's own fields. So tool hooks fired by a helper (including a
  team member) carry its `agent_id`, ahead of the tool's input.
- `Stop` (and `SubagentStop`) input carries `background_tasks`: "In-flight background work (running/pending +
  backgrounded) registered in this session ... Empty array when nothing is in flight." Each entry has `id`, `type` (a
  label: `subagent`, `shell`, `workflow`, `monitor`, `MCP task`, `cloud session`, `teammate`, `dream`, `auto-mode
  scan`, `memory import`), `status`, `description`, and per type `command`, `agent_type`, `server` and `tool`, or
  `name`. Foreground work (`isBackgrounded === false`) and post-turn memory saves are left out by Claude Code. There is
  no name, no start time, no idle flag and no token count.
- A subagent's task id is its agent id, so it pairs with `SubagentStart` and `SubagentStop`. A team member's task id is
  a generated task id; its agent id is `name@team`, and its description is the Agent tool's `description`.
- `SubagentStart` carries `agent_id` and `agent_type`, for every helper agent, foreground or background. `SubagentStop`
  carries `agent_id`, `agent_type`, `agent_transcript_path`, `last_assistant_message` and `background_tasks`.
- `TeammateIdle` carries `teammate_name` (and a deprecated `team_name`) when a team member goes idle. Nothing fires when
  it starts working again, other than its own tool hooks.
- The Agent tool's input holds `description`, `prompt`, `subagent_type`, `name` and `run_in_background`.
- `TaskCreated` and `TaskCompleted` are about the task list (`task_subject`, `task_description`, teammate), not running
  jobs. They are not used.
- No hook fires when a background shell command ends.

## Goals / Non-Goals

**Goals:** count and list the background helper agents and other background tasks, and count the background commands,
of an open sesh's agent; show them as a fourth activity below question, working and done; keep it right as jobs end or
go idle; keep helpers' own work from showing the agent as working.

**Non-Goals:** stopping jobs, tokens, a line per shell, notifications, conversations outside sesh.

## Decisions

### The turn's own list is the source of truth, not paired start and stop events

At every `Stop`, sesh replaces its list with the running entries of `background_tasks`, sorted into agents
(`subagent`, `teammate`), commands (`shell`) and other (`workflow`, `monitor`, `MCP task`, `cloud session`). Claude
Code's own housekeeping (`dream`, `auto-mode scan`, `memory import`) and unknown types are left out, so a new type shows
nothing rather than something wrong. A `Stop` without the field keeps what sesh knew.

`SubagentStop` takes its agent id off the list, and for a team member (agent id `name@team`, task id of its own) the
helper with that name; a repeated or unknown stop changes nothing, so no count can go below zero. `SessionStart` (except `source: compact`) and `SessionEnd` empty everything, and so does the conversation ending.
When Claude Code wakes the agent because background work ended, that is a new turn: it shows working, and its `Stop`
brings a fresh list.

Alternative considered: count with `SubagentStart` and `SubagentStop` pairs. `SubagentStart` cannot tell a background
agent from a foreground one, and a foreground agent cut short by an interrupt may never report a stop, which would leave
a phantom helper on an idle sesh. `SubagentStart` is hooked only to date a helper's start.

### Names, start times and idle helpers

- Name: a `PreToolUse` of the Agent tool with `run_in_background` is kept as a launch (description, name, time). A listed
  task whose description matches the latest launch with that description takes its name. Without a name, the list says
  "Helper" (or "Task" for other kinds).
- Start: the first known of the launch time, the `SubagentStart` time for that agent id, or when sesh first saw the task
  in a list. A task keeps its start across lists. The launch and start lines carry `at`, the time the hook ran (bash's
  `printf '%(%s)T'`, a builtin), so a restart that reads the events file again keeps them; first sight uses sesh's
  clock. The renderer shows the time since then.
- Idle: `TeammateIdle` marks that name idle, also before a list names it. Any tool event whose `agent_id` is
  `name@team` marks it working again. An idle helper is listed with "idle" and not counted; a sesh whose only
  background work is idle helpers shows no icon.
- Up to 50 launches and starts are kept, so they cannot grow without bound.

Alternative considered: `TaskCreated` and `TaskCompleted`. They describe the shared task list, not who is running.

### Tokens are left out

The Claude Code footer's token count comes from its own in-memory `lastReportedTokenCount`, which no hook carries.
Summing `usage` from a running helper's transcript would mean finding and re-reading a growing file every second the
list is open, and would not match the number Claude Code shows (it counts differently, and team members keep their own
transcripts). It is neither cheap nor reliable, so the list shows no tokens.

### Helpers' own work

Hooks fired inside a helper reach the same events file. Before this change, a background helper's `PreToolUse` made the
sesh show working with no `Stop` to end it. Now `PreToolUse`, `PostToolUse` and `PostToolUseFailure` with an `agent_id`
leave the activity as it is, unless the tool asks the user (`AskUserQuestion`, `ExitPlanMode`). `PermissionRequest` from
a helper still shows the question. When the question came from a helper, `SeshManager` remembers what showed before it
(working, done or free) and goes back to that when the user answers with Enter, or when the helper's tool then runs or
fails (`PostToolUse`, `PostToolUseFailure`), which also covers an answer by a number key that sends no Enter. The host
does the same while no app is open, going back to background when that showed before. Helpers' tool events are never
stale after an interrupt, as background helpers carry on.

### Hooks

- `PreToolUse`, `PermissionRequest`, `PostToolUse` and `PostToolUseFailure` read the first 4 KB of their input with bash
  builtins only: the tool's name, and `agent_id` only from the part before `"hook_event_name"`, so a tool input that
  contains the text `agent_id` is never taken for one. The line written is
  `{"hook_event_name":...,"tool_name":...[,"agent_id":...]}`.
- For the Agent tool (also its old name, Task), `PreToolUse` also reads the next 64 KB and copies `description` and
  `name` (still JSON-escaped, so they stay valid JSON) and `"background":true` when `run_in_background` is true. The
  regex matches only an unescaped `"name":` key, so text inside the prompt is never taken.
- `SubagentStop` keeps only `agent_id`, as its input holds the helper's whole last message.
- `SubagentStart` keeps `agent_id` and `at`. `TeammateIdle` is small and copied whole. `Stop` was already copied whole, which brings
  `background_tasks`.
- The hook tests run these commands in the real Git Bash with an empty PATH.

### Background commands: capped by the shells still running

Nothing reports a background command ending. While an open sesh's last list names commands, sesh counts the shells
under the conversation's process every 3 seconds and shows the smaller of the listed commands and the shells running.
The timer runs only while some sesh lists commands. A new list of commands is counted again from the next check; a
helper stopping keeps the last count.

What counts as a shell (`src/main/terminals/background-shells.ts`): any process under the conversation's process whose
program is `bash`, `sh`, `zsh`, `fish`, `dash`, `pwsh` or `powershell`, not counting a shell whose parent is a shell
(subshells and pipelines count once). MCP servers and other helpers Claude Code keeps are other programs (`node`,
`python`, `cmd`, `uvx`), so they are not counted. A shell under a launcher such as `cmd.exe` still counts. The list caps
the count, so a stray shell (a hook running at that moment, or an MCP server started from bash) can only keep a finished
command counted a little longer, never invent one. When the processes cannot be listed, the listed count is shown.

The conversations run in the sesh host process, so the count is made there: the app sends the host a `shells` request
for the tab, and the host counts the shells under that tab's process (`HostTerminals.shellsRunning`, using
`background-shells.ts`). `TerminalHost.shellsRunning(tabId)` is given to `SeshManager` as its `shellsRunning` option. A
host from before this change does not answer `shells`; the request fails and the listed count is shown, so the protocol
number stays the same.

Alternative considered: track processes born after a `PreToolUse` with `run_in_background`. That needs process start
times, and still cannot tell a command's shell from a hook's.

### Showing it

`OpenSesh` gains `background: { agents, commands, other, items }`, where `items` are the helpers (idle ones too) and
other tasks, oldest first. `shownActivity(status, activity, background)` returns the activity when it is not idle, else
`background` when anything runs, so the order question, working, done, background holds. Looking at a sesh clears done,
which then shows background if work still runs.

The icon is lucide's `Loader` (a ring of dashes) in the muted text colour, turning once every 4 seconds, with the count
beside it in small tabular figures. The working icon is the accent-coloured `LoaderCircle` turning every 1.2 seconds,
so the two read differently at a glance. Reduced motion stops the turning. The tooltip text is built in
`src/shared/activity-text.ts`, shared so other places that show activity (such as a tray menu) use the same words: counted nouns joined with commas and "and", "is" or "are" by the total, and "other background task"
only when it follows another kind.

The list (`BackgroundMark.tsx`) is a fixed-position box styled like the list's menus, rendered into the page body so the
list panels do not clip it. It opens when the pointer enters the mark, and when the row or tab button holding the mark
gets keyboard focus (`:focus-visible`), and closes when the pointer leaves both mark and box (after 200 ms, so the
pointer can cross the gap), on blur, or on Esc. It shows below the mark, or above it when it would pass the bottom of
the window. It is `role="tooltip"`, always rendered (hidden while closed) and named
by the holding button's `aria-describedby`, so screen readers read it as the row's description. While it shows, the
button's own `title` is put away so the native tooltip does not cover it. Running times tick every second only while
it is open. The mark sits inside the row's button, so the list is not itself focusable; nothing in it is interactive.

Background changes never raise attention, so notifications are unchanged.

The app tells the sesh host each sesh's shown activity, so the tray shows `background` with the mark from
`src/shared/activity-marks.ts`. While no app is open the host follows the events file without the background list: a
sesh it was told shows background keeps showing it through helpers' events, until a turn ends (`Stop` with its
`background_tasks`, via `stillInBackground`) or the conversation starts again or ends.

## Risks / Trade-offs

- If Claude Code changes the type labels, the base field order or drops `background_tasks`, parts stop showing.
  Unknown types show nothing by design.
- Two background helpers with the same description share the newest launch's name and time.
- A team member's working state only returns with its next tool use; one that answers a message without a tool stays
  shown as idle until then.
- On Windows the Bash tool runs Git Bash (`bash.exe`). If a future Claude Code ran background commands under another
  program, the cap would hide them. The unit tests pin the current rule.
- After sesh restarts and reconnects to a running host, it reads the events file again. Helpers keep their launch and
  start times; a task known only from a turn's list (such as a workflow) counts from the reconnect.
- Monitors, workflows and MCP tasks have no stop event of their own: they leave the list only at the next turn's `Stop`,
  which relies on Claude Code waking the agent when they end.
- A background command whose shell exits but leaves a child running (`nohup`, a detached server) shows as ended.
