## Context

The list is built in the main process (`src/main/list/list-entries.ts`) and drawn by `Sidebar.tsx`, `ActiveSeshes.tsx`,
`FolderGroup.tsx` and `ListEntryRow.tsx`. The list's own state (width, hidden list, collapsed folders) is saved by
`ListLayoutStore` in `list-layout.json`. Icons come from `lucide-react`. `PinMenu.tsx` is an in-page menu with arrow-key
handling; the terminal's right-click menu is a native menu, which the end-to-end tests cannot drive.

## Goals / Non-Goals

**Goals:** folder and worktree icons, section titles, hide and unhide of entries and folder groups, kept across
restarts.

**Non-Goals:** deleting conversations; hiding open seshes; showing branches.

## Decisions

1. **Worktree detection in the main process.** A folder is a worktree when `<folder>/.git` is a file whose `gitdir:` line
   points into a `worktrees` folder. Checked once per folder in the background, one folder at a time, so a network drive
   that does not answer holds up neither the list nor other file reads. The answer is cached for the run, and the list
   is sent again when a folder turns out to be a worktree, as `worktree: true` on its entries. A folder that cannot be
   read counts as a plain folder.
   - Alternative: run `git rev-parse`. Rejected: a process per folder for a list of a hundred folders is slow, and git
     may not be installed.

2. **Icons.** `Folder` for a plain folder, `FolderGit2` for a worktree, `EyeOff` on the Hidden title, from
   `lucide-react`, which the app already uses.

3. **Hidden state in the list layout.** `ListLayoutStore` gains `hiddenFolders: string[]` (folder paths) and
   `hiddenEntries: string[]` (sesh ids and conversation ids). Older files without them load as nothing hidden. Hiding
   is a choice about the list, like collapsing, so it sits beside `collapsedFolders` rather than on the sesh.

4. **Sections in the renderer.** The renderer splits the folder groups into shown and hidden using the two lists. An
   entry is hidden when its id or its folder is hidden. The Hidden section draws hidden entries grouped by folder, with
   the same `FolderGroup`, so collapse and search work there too. A collapsed state in Hidden is kept in the same
   `collapsedFolders`, under the folder key with a `hidden:` prefix, so a folder can be collapsed in one section and
   open in the other. Each sesh entry carries the ids of the conversations it holds and held, so a hidden conversation
   that a sesh later resumes stays hidden.

5. **An in-page menu.** A small `ListMenu` component, built from `PinMenu`'s pattern (focus on open, arrows, Escape,
   close on outside click), opens at the pointer on right-click, and under the row on the ContextMenu key or Shift+F10.
   Items: "Hide" or "Unhide"; for a folder group also "Start a sesh here", so the menu is useful beyond hiding.
   An entry in the Hidden section whose whole folder is hidden offers "Unhide folder" instead, since it cannot come
   back on its own while its folder is hidden. In-page
   so the end-to-end tests can drive it and it matches the app's look.

6. **Open hidden seshes.** No special case: open seshes are taken out of the folder groups and the Hidden section alike,
   so a hidden sesh shows in Active while open and in Hidden again once closed.

## Risks / Trade-offs

- [A hidden id list grows forever] → Ids of conversations Claude Code has since removed are dropped after a full scan
  of its projects folder that read every folder, never after one that could not, and the renderer is told the new
  layout so it does not save the dropped ids again.
- [Right-click menus are hard to find] → Hover text on rows and groups says "Right-click for more", and the help lists
  the menu keys.
