## 1. Counting background work

- [x] 1.1 Keep the agents, commands and other tasks a turn's Stop lists as running; take an agent off on its SubagentStop; empty on a new conversation and at its end, not on compacting
- [x] 1.2 Hook SubagentStop, keeping only the agent id
- [x] 1.3 Count the shells under a conversation's process, and cap the listed commands by it every few seconds while any sesh lists commands
- [x] 1.4 Unit tests: list parsing, pairing by id, no negative counts, resets, the shell rule and the cap

## 2. Showing it

- [x] 2.1 Background activity after question, working and done, on every list row and the conversation tab
- [x] 2.2 Slow muted spinner with the count beside it, and a tooltip naming only the kinds that run
- [x] 2.3 Unit tests for the order and the tooltip text

## 3. Listing each job

- [x] 3.1 Hooks: tool events keep the helper's agent id; the Agent tool's PreToolUse keeps description, name and background; SubagentStart and TeammateIdle copied
- [x] 3.2 Names from launches, start times from launch, SubagentStart or first sight; idle team members listed as idle and not counted, working again on their next tool use
- [x] 3.3 Helpers' tool use does not show the agent as working; a helper's answered question goes back to what showed before
- [x] 3.4 List on pointing at the mark and on keyboard focus of its row or tab, closed on leave, blur and Esc, read as the row's description
- [x] 3.5 Unit tests: hooks in real bash, names, starts, idle, helper events, the duration text

## 4. End to end

- [x] 4.1 Fake agent: start and end a background shell
- [x] 4.2 E2E: icon, count and tooltip on the entry, the folder row and the tab; the list with a named helper, its running time and the shell count; idle; working wins; the count falls as the shell ends and as a helper stops; the icon goes when only idle helpers are left

## 5. Check

- [x] 5.1 Type check, lint, unit tests, build and the full e2e run pass
- [ ] 5.2 Hand check (owner): ask Claude to start two background helper agents (one named) and a background command and end its turn; the row shows the dim spinner with 3; pointing at it lists Claude, both helpers with what they do and their running time, and "1 shell"; the count falls as each ends; with a team, an idle member shows "idle"
