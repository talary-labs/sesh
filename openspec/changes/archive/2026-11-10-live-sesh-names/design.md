## Context

sesh takes a sesh's title from the conversation's transcript under `<claude home>/projects`. `transcript-summary.ts`
reads `custom-title` (set by `/rename`) and `ai-title` records, and the custom one wins. `SeshManager.updateTitle` copies
the title onto the sesh when the conversation index changes, and `list-entries.ts` shows the transcript's title first and
the sesh's saved title as the fallback.

Claude Code writes the transcript only once the first message is sent. A `/rename` before that is in no file under
`projects`, so sesh cannot see it. A running Claude Code also keeps `<claude home>/sessions/<pid>.json`, which
`running-elsewhere.ts` already reads. That file holds `sessionId`, `name` and `nameSource`. After `/rename`, `name` is the
new name and `nameSource` is `"user"`, at once. Otherwise `nameSource` is `"derived"` and `name` is made from the folder.
The file is removed when Claude Code exits.

## Goals / Non-Goals

**Goals:**
- A `/rename` in an open sesh shows in sesh within a few seconds, before or after the first message.
- The name is saved on the sesh, so it outlives the session file and sesh restarts.
- A name the user gave wins over the agent's `ai-title`, in every place the title shows.

**Non-Goals:**
- Live names for conversations running outside sesh.
- Renaming from inside sesh.

## Decisions

1. **Read the session file of each open sesh's conversation.** `session-files.ts` reads `<claude home>/sessions/*.json`
   for both `running-elsewhere.ts` and `live-session-names.ts`. `live-session-names.ts` returns, per `sessionId`, the
   `name` when `nameSource` is `"user"`. `live-names.ts` joins it to the watcher in decision 2 for `SeshManager`. Files that fail to parse, or have no `name` or a
   `nameSource` other than `"user"`, are skipped. The process need not be alive: a name the user gave stays true after
   the process ended, and only open seshes' conversations are looked up.
   - Alternative: ask Claude Code for the name. There is no command for it, so no.

2. **Watch the sessions folder, with a slow poll as the safety net.** In `sessions-watcher.ts`, `fs.watch` on `<claude home>/sessions` triggers a
   refresh of open seshes' titles, debounced by 300 ms. A 5 s poll covers a folder that does not exist yet or a watch
   that misses events, as `ProjectsWatcher` does for `projects`. Watching starts with the first open sesh and stops with
   the last.

3. **Save whether the title was given by the user.** `Sesh` gets `titleGiven?: boolean`. `updateTitle` takes, in order:
   the live name, then the transcript's `custom-title` (both set `titleGiven: true`), then the transcript's `ai-title`
   (`titleGiven` stays as it was). A sesh with `titleGiven: true` never takes an `ai-title`.
   - Alternative: keep only the title string. Then the next refresh would put the `ai-title` back over a name given
     before the first message, if Claude Code does not also write a `custom-title` when the transcript starts.

4. **The list shows a given title first.** `list-entries.ts` shows `sesh.title` when `titleGiven` is true, and otherwise
   the transcript's title as now. Old saved seshes have no `titleGiven` and behave as now. `sesh-store.ts` accepts the
   new field.

## Risks / Trade-offs

- [The session file is not a documented interface and may change] → Missing or unexpected fields are skipped, so sesh
  falls back to the transcript title as it does today. A unit test pins the fields read.
- [A name given while sesh was closed is missed] → Out of scope; the transcript's `custom-title` covers it once saved.
