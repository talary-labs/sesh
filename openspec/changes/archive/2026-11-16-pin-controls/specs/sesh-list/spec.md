## REMOVED Requirements

### Requirement: A pinned folder shows under Conversations without its list

**Reason**: Folder groups under Conversations no longer show whether their folder is pinned, so a pinned folder's group
that did not open would look broken. It now lists its entries like any other folder group.

**Migration**: Pinned folders' entries show both under Pinned and under Conversations. Pin and unpin from the group's
right-click menu.

## ADDED Requirements

### Requirement: A folder lists its entries whether it is pinned or not

Pinning SHALL NOT change how a folder shows in Active and Conversations. A pinned folder's group SHALL list its seshes
and conversations in both, and expand and collapse, like the group of a folder that is not pinned. Neither panel SHALL
mark a folder or an entry as pinned.

#### Scenario: A pinned folder under Conversations

- **GIVEN** the user pinned "support", which holds two seshes
- **WHEN** the user looks at the Conversations panel
- **THEN** the "support" group lists both seshes, as it did before it was pinned
- **AND** it shows no pin mark

#### Scenario: A pinned folder in Active

- **GIVEN** the Active panel is grouped by folder, the user pinned "support", and one sesh is open there
- **WHEN** the user looks at the Active panel
- **THEN** the "support" group lists the open sesh, with no pin mark
