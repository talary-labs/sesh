## Why

When the user names a conversation in a sesh before sending the first message, sesh does not show that name. The sesh
stays named after its folder until the first message is sent. The owner hit this the first time they tried the Active
section: they started a sesh in "dev", renamed the conversation, and the name showed nowhere in sesh.

## What Changes

- A name the user gives a conversation that is running in sesh shows in sesh within a few seconds, also before the
  first message: in the Active entry, the header, the list and a floating window's title.
- The name stays on the sesh after the conversation ends and after sesh restarts.
- A name the user gives wins over a title the agent made up.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-list`: adds a requirement that a name the user gives a running conversation shows at once.

## Out of scope

- Renaming a sesh from inside sesh. The user renames the conversation in the agent, as now.
- Names given to conversations that run outside sesh. They show once the agent saves them, as now.

## Impact

The names sesh shows for open seshes. No change to how seshes are started, saved or resumed.
