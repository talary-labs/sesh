## Why

The owner says the pinned folders were built from a misunderstood requirement. Today a pin is a one-click button that
starts a new sesh, the Folders section hides every open sesh, and the Active section is a flat list only. The three
sections look and behave differently, so the user has to learn three lists, and a pinned folder's earlier seshes are not
where its pin is.

The owner wants the three sections to work the same way: every section is made of the same folder groups as the Folders
section.

## What Changes

- **Pinned** shows each pinned folder as a folder group, like those under Folders: collapsible, listing the folder's
  seshes and conversations, with the same New sesh action on the group. A click on a pin no longer starts a sesh by
  itself. The pin order, moving pins, unpinning and the missing folder mark stay.
- **Folders** lists every sesh, open ones too. A pinned folder still shows under Folders, marked as pinned, but without
  its list, because its list is under Pinned.
- **Active** stays a flat list of the open seshes by default. A new option groups it by folder, with the same folder
  groups, each holding only that folder's open seshes. The choice is kept across restarts and can be changed from the
  Active section and from Settings.
- An open sesh can now show in more than one place. Every row of an open sesh is marked as open, shows what its agent is
  doing (working, waiting for an answer, done), and switches to that sesh when clicked.
- Search, hiding and unhiding, collapsed groups and the Hidden section keep working, with open seshes now in them too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-list`: open seshes stay in their folder groups; a pinned folder's group under Folders is shown without its list;
  the Active section can be grouped by folder; every row of an open sesh is marked as open and switches to it; hidden
  open seshes stay in the Hidden section.
- `pinned-folders`: a pin is a folder group listing that folder's seshes and conversations, and no longer starts a sesh
  on a click.
- `sesh-resume`: clicking any row of an open sesh switches to it.
- `sesh-tabs`: the order of the Active section when it is grouped by folder.
- `agent-activity`: the activity shows on every row of an open sesh, not only its Active entry.

## Impact

The session list and its sections, the settings, and the end-to-end tests of the list, the pins and the Active section.

## Out of scope

- Moving or renaming the sections, or letting the user choose their order.
- Grouping the Active section any other way than by folder.
- Drag and drop between sections.
