## Why

In a plain Claude Code terminal the owner can paste a screenshot with Ctrl+V, paste files copied in File Explorer, and
drag files onto the window to hand them to Claude. None of this works in a sesh terminal. Ctrl+V with an image on the
clipboard does nothing on Windows, copied files paste nothing, and dropping a file onto the terminal does nothing. The
owner has to save the file and type its path by hand.

## What Changes

- Ctrl+V pastes text when the clipboard holds text, as today.
- With no text, Ctrl+V pastes the full paths of files copied in File Explorer, so Claude can attach them.
- With neither text nor files, Ctrl+V asks Claude to paste the clipboard image itself, the way it does in a plain
  terminal on the same computer.
- Dropping files onto a terminal pastes their full paths, separated by spaces, each quoted when it holds a space or a
  character a shell treats specially, so pressing Enter can never run part of a file name. Dropping text pastes the
  text. The terminal then has the keyboard.
- While files or text are dragged over a terminal, it shows a mark saying what dropping them does.
- Dropping files anywhere else in sesh does nothing; the window never opens the file.
- The right-click menu's Paste does exactly what Ctrl+V does.
- This holds in every terminal tab: the conversation and the sesh's own terminals, in the main window and in floating
  windows.
- The help dialog explains what Ctrl+V pastes and that dropping files pastes their paths.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-terminal`: paste handles copied files and images, and terminals take dropped files and text.

## Out of scope

- Copying images or files out of the terminal.
- Uploading a dropped file anywhere or reading its content. Only the path is typed.
- Dragging seshes, tabs or pins onto a terminal.

## Impact

- The terminal's paste and a new drop target on every terminal. The list's own drag and drop is unchanged.
