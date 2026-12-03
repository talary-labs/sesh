## Why

A sesh shows files as tabs, such as a Markdown plan or notes. The user often wants to do more with the file: copy it,
attach it to a message, or see what else is in its folder. Today the user must find the file again by hand.

## What Changes

- Each file tab has a button that shows the file in the file manager (File Explorer on Windows), with the file
  selected.
- The button is in the tab bar and in the tab list menu, with a tooltip that names the file manager.
- When the file was deleted or moved, nothing opens and sesh says the file cannot be found.

Out of scope: files that are not open as a tab, such as links in a Markdown file to other files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sesh-markdown`: a Markdown tab can show its file in the file manager.

## Impact

The tab bar and tab list menu of every sesh.
