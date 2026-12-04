## Context

An ended conversation leaves its sesh open with status `ended`. The note under it (`EndedNote`) offers only Close sesh.
`SeshManager.reopen` resumes a conversation only for a closed sesh, and `launch` replaces the sesh's open state, which
would drop its terminal and Markdown tabs.

## Decisions

- **`SeshManager.resume(seshId)`.** For an open sesh whose conversation ended (not one that could not be restored, which
  has Try again), it checks the conversation exists, then launches the agent with resume (or new, when the agent does
  not keep the conversation, as `reopen` does). The launch goes through `launchChecked`, so the folder, agent and
  "in use elsewhere" checks are the same as for reopening. The old state's terminals, shell kinds, Markdown tabs, shown
  tab and next numbers are carried into the new state.
  - Alternative: close and reopen the sesh. Rejected: it ends the sesh's other terminals.
- **The conversation's terminal view starts again.** The tab id stays the sesh id, and the host accepts a new start on
  it. `OpenSesh` gains `conversationRun`, a number that grows with each start, and the renderer keys the conversation's
  `TerminalView` by it, so it attaches to the new process instead of keeping the old screen.
- **IPC `seshes:resume`** returns the `LaunchResult`. The renderer shows a problem or "in use elsewhere" through the
  same notice path as reopening from the list.
- **UI.** `EndedNote` gains a primary "Resume" button (RotateCw icon) with the tooltip "Resume this conversation here,
  keeping the sesh's other tabs". The floating window's note gets the same button.

## Risks

- A resume racing with a second click: `resume` checks the sesh is still open and still ended after the wait.
