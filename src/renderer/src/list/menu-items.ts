import {
  Columns2,
  Eye,
  EyeOff,
  FolderOpen,
  FolderPlus,
  Hourglass,
  PanelTopClose,
  Pin as PinIcon,
  PinOff,
  SquareArrowDownLeft,
  SquareArrowOutUpRight,
  SquareSplitHorizontal,
} from 'lucide-react'
import { MAX_PANES, SPLIT_FULL_TEXT, canJoin, splitOf, type Split } from '../../../shared/splits'
import { addToSplit, dockSplit, floatSplit, leaveSplit, showBesideShown } from '../split/split-actions'
import { folderKey } from '../../../shared/folders'
import type { Pin } from '../../../shared/pins'
import type { ListLayout } from '../../../shared/sesh-list'
import { endSeshWait, newSeshIn } from '../actions'
import { hideEntry, hideFolder, unhideEntry, unhideFolder } from './hide-actions'
import { conversationIdsOf, conversationPin, pinnedConversationIds, seshConversationIds } from './list-view'
import {
  openFolder,
  pinFolder,
  startFromPin,
  toggleConversationPin,
  unpinConversation,
  unpinFolder,
} from './pin-actions'
import type { MenuItem, MenuTarget } from './ListMenu'
import { waitText } from '../../../shared/activity-text'
import { END_WAIT_TOOLTIP } from '../sesh/sesh-labels'

/** Pin conversation or Unpin conversation, for the conversations `ids` (current first); none before the first one. */
function conversationPinItems(ids: readonly string[], folder: string, pins: Pin[]): MenuItem[] {
  const pin = conversationPin(ids, pinnedConversationIds(pins))
  if (pin.pinned) {
    return [
      {
        label: 'Unpin conversation',
        icon: PinOff,
        tooltip: 'Remove this conversation from Pinned. Its folder stays there only if the folder is pinned too',
        onSelect: () => toggleConversationPin(pin, folder),
      },
    ]
  }
  if (pin.id === undefined) return []
  return [
    {
      label: 'Pin conversation',
      icon: PinIcon,
      tooltip: 'Keep this conversation at hand in Pinned, under its folder, without pinning the whole folder',
      onSelect: () => toggleConversationPin(pin, folder),
    },
  ]
}

/** Pin folder or Unpin folder. */
function folderPinItem(folder: string, pinned: boolean): MenuItem {
  return pinned
    ? {
        label: 'Unpin folder',
        icon: PinOff,
        tooltip: `Remove this folder's pin. The folder, its seshes and any conversations pinned on their own stay: ${folder}`,
        onSelect: () => void unpinFolder(folder),
      }
    : {
        label: 'Pin folder',
        icon: PinIcon,
        tooltip: `Pin this folder, so Pinned lists everything in it: ${folder}`,
        onSelect: () => void pinFolder(folder),
      }
}

function openFolderItem(folder: string, label: string, fileManager: string): MenuItem {
  return {
    label,
    icon: FolderOpen,
    tooltip: `Open this folder in ${fileManager}: ${folder}`,
    onSelect: () => void openFolder(folder),
  }
}

/** What the menu needs to offer splits: the splits, the shown sesh, and each open sesh's name. */
export interface SplitMenuContext {
  splits: readonly Split[]
  /** The ids of the splits that float in windows of their own. */
  floatingSplitIds?: readonly string[]
  shownSeshId: string | null
  name: (seshId: string) => string
}

/** Show beside the shown sesh, take out of its split, and add to each other split. */
function splitItems(seshId: string, context: SplitMenuContext): MenuItem[] {
  const { splits, shownSeshId, name } = context
  const own = splitOf(splits, seshId)
  // Every pane of the shown split, also the ones hidden while another is maximised.
  const shownPanes = shownSeshId === null ? [] : (splitOf(splits, shownSeshId)?.seshIds ?? [shownSeshId])
  const whyNot =
    shownSeshId === null
      ? 'No sesh is shown'
      : seshId === shownSeshId
        ? 'This sesh is the shown one. Use this on another sesh to show it beside this one'
        : shownPanes.includes(seshId)
          ? 'This sesh is already in the shown split'
          : !canJoin(splits, seshId, shownSeshId)
            ? SPLIT_FULL_TEXT
            : undefined
  const items: MenuItem[] = [
    {
      label: 'Show beside the shown sesh',
      icon: Columns2,
      tooltip:
        whyNot ??
        'Show this sesh in the window next to the shown one, as a split. Dragging it onto the shown sesh does the same',
      disabled: whyNot !== undefined,
      onSelect: () => showBesideShown(seshId),
    },
  ]
  for (const split of splits) {
    if (split === own) continue
    const full = split.seshIds.length >= MAX_PANES
    const names = split.seshIds.map(name).join(', ')
    items.push({
      label: `Add to the split with ${names}`,
      icon: SquareSplitHorizontal,
      tooltip: full
        ? SPLIT_FULL_TEXT
        : `Add this sesh to that split as its last pane. Dragging it onto the group does the same`,
      disabled: full,
      onSelect: () => addToSplit(seshId, split),
    })
  }
  if (own) {
    const floats = context.floatingSplitIds?.includes(own.id) ?? false
    items.push(
      floats
        ? {
            label: 'Dock split back',
            icon: SquareArrowDownLeft,
            tooltip: "Put this sesh's split back into sesh's main window. Its seshes keep running",
            onSelect: () => dockSplit(own.id),
          }
        : {
            label: 'Float split',
            icon: SquareArrowOutUpRight,
            tooltip: "Float this sesh's split in a window of its own, to put on another screen",
            onSelect: () => floatSplit(own.id),
          },
    )
    items.push({
      label: 'Take out of split',
      icon: PanelTopClose,
      tooltip: 'Take this sesh out of its split. It stays open, on its own',
      onSelect: () => leaveSplit(seshId),
    })
  }
  return items
}

/**
 * What the menu on a row or group offers, by what it is and which section it is in. `fileManager` names the system's
 * file manager. With `split`, an open sesh's menu offers the splits too.
 */
export function menuItems(
  target: MenuTarget,
  layout: ListLayout,
  pins: Pin[],
  fileManager: string,
  split?: SplitMenuContext,
): MenuItem[] {
  const openRowFolder = (folder: string): MenuItem =>
    openFolderItem(folder, `Open folder in ${fileManager}`, fileManager)

  if (target.kind === 'sesh') {
    const { sesh } = target
    const endWait: MenuItem[] = sesh.wait
      ? [
          {
            label: 'End the wait',
            icon: Hourglass,
            tooltip: `${END_WAIT_TOOLTIP}: ${waitText(sesh.wait)}`,
            onSelect: () => endSeshWait(sesh.id),
          },
        ]
      : []
    return [
      ...(split ? splitItems(sesh.id, split) : []),
      ...endWait,
      ...conversationPinItems(seshConversationIds(sesh), sesh.folder, pins),
      openRowFolder(sesh.folder),
    ]
  }

  if (target.kind === 'group') {
    const { group, section } = target
    const pin = pins.find(({ folder }) => folderKey(folder) === group.key)
    const items: MenuItem[] = [folderPinItem(group.folder, pin !== undefined && !pin.onlyConversations)]
    if (section === 'folders') {
      items.push({
        label: 'Hide',
        icon: EyeOff,
        tooltip: 'Move this folder and its entries to the Hidden section at the bottom of Conversations',
        onSelect: () => hideFolder(group.key),
      })
    } else if (section === 'hidden') {
      items.push({
        label: 'Unhide',
        icon: Eye,
        tooltip: 'Put this folder and its hidden entries back in the folder groups',
        onSelect: () => unhideFolder(group.key),
      })
    } else if (section === 'pinned' && pin?.onlyConversations) {
      const conversationIds = pin.conversationIds ?? []
      items.push({
        label: 'Unpin its conversations',
        icon: PinOff,
        tooltip: 'Remove every pinned conversation of this folder, and the folder with them, from Pinned',
        onSelect: () => conversationIds.forEach(unpinConversation),
      })
    }
    items.push(
      {
        label: 'Start a sesh here',
        icon: FolderPlus,
        tooltip: `Start a new sesh in this folder: ${group.folder}`,
        // A pin's own start, so a missing folder offers to unpin it.
        onSelect: () => void (section === 'pinned' ? startFromPin(group.folder) : newSeshIn(group.folder)),
      },
      openFolderItem(group.folder, `Open in ${fileManager}`, fileManager),
    )
    return items
  }

  const { entry, section } = target
  const pinItems = conversationPinItems(conversationIdsOf(entry), entry.folder, pins)
  if (section !== 'hidden') {
    return [
      {
        label: 'Hide',
        icon: EyeOff,
        tooltip: 'Move this to the Hidden section at the bottom of Conversations',
        onSelect: () => hideEntry(entry),
      },
      ...pinItems,
      openRowFolder(entry.folder),
    ]
  }
  const key = folderKey(entry.folder)
  const unhide: MenuItem = layout.hiddenFolders.includes(key)
    ? {
        label: 'Unhide folder',
        icon: Eye,
        tooltip: `Its whole folder is hidden. Put the folder back in the folder groups, with all its entries: ${entry.folder}`,
        onSelect: () => unhideFolder(key),
      }
    : { label: 'Unhide', icon: Eye, tooltip: 'Put this back in its folder group', onSelect: () => unhideEntry(entry) }
  return [unhide, ...pinItems, openRowFolder(entry.folder)]
}

/** Whether a menu stays open while the list is hidden: only one on the Active panel, which stays in view. */
export function keptWhileListHidden(target: MenuTarget): boolean {
  return target.section === 'active'
}
