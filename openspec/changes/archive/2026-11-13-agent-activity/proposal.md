## Why

With several seshes open, the owner cannot tell at a glance which agent is still working, which one has finished and
which one is waiting for an answer. Today they have to switch to each sesh and read its terminal. Orca shows this next
to each session in its list, and the owner relies on it: above all on seeing when Claude asks them a question, rather
than only when it is done.

## What Changes

- Every open sesh shows what its agent is doing, on its entry in the Active section of the session list (where every
  open sesh is listed) and on its conversation tab:
  - **Working:** a small spinning icon while the agent works on a turn.
  - **Question:** a question icon when the agent asks the user something or needs their permission.
  - **Done:** a done icon when the agent finishes a turn, until the user looks at that sesh.
  - Nothing when the agent is idle and the user has seen what it did.
- Looking at the sesh clears Done. A question stays until it is answered.
- When the user interrupts the agent, the sesh stops showing Working.
- Each icon has a tooltip saying what it means.
- A sesh whose conversation has ended shows what it shows today, with no activity icon.
- The calm look of the list stays: one small icon, no colour flashes, no counters.

## Capabilities

### New Capabilities

- `agent-activity`: showing, for each open sesh, whether its agent is working, asking a question, or done with a turn
  the user has not looked at yet.

### Modified Capabilities

None.

## Out of scope

- Desktop notifications and a notification history (the next change, rich notifications, builds on this).
- Activity of conversations running outside sesh, and of the agent's own sub-agents.
- Activity of the sesh's other terminals.
- A per-sesh mute or a quiet mode.

## Impact

The session list, the sesh's tabs, and how sesh follows the agent in each sesh.
