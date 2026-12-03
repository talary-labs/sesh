## Why

The owner noticed that a sesh showed no question icon when Claude ended its turn with a plain question, such as "Do you
want me to build it?". Today the question icon shows only when the agent uses its question tool or waits for a
permission. A question asked in plain text looks like a finished turn, so the owner cannot tell that Claude waits for
an answer.

## What Changes

- When the agent ends its turn with a message whose last sentence is a question, the sesh shows the question icon, not
  the done icon.
- Like other questions, it stays when the user looks at the sesh, and clears when the user answers.
- The notification for such a turn says that the sesh asks a question, and previews the agent's message.
- A turn that fails is still shown as done, even when its message ends with a question mark.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `agent-activity`: a turn that ends with a question shows the question icon.

## Impact

- How sesh reads the end of a turn, and the notification text for a question. No change to the list or the tabs.
