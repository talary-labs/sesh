## Context

A Markdown tab is the only kind of file tab today. The main process keeps each tab's full path. Folders already open in
the file manager through `shell.openPath`, which opens the folder but cannot select a file in it.

## Decisions

- **`shell.showItemInFolder`.** It opens the file's folder with the file selected.
- **The renderer names the tab, not the path.** A new call `markdown:show-in-folder` takes the tab id. The main process
  looks up the path it holds for that tab, so a page cannot ask to show any path it likes.
- **A missing file is reported.** The main process checks that the path is still a file. If not, the call resolves to
  "the file cannot be found" and the renderer shows it as a notice, as other open-folder problems do.
- **The button sits with the tab's other buttons.** `TabActions` adds it for file tabs, so the tab bar and the tab list
  menu both get it. It uses the FolderOpen icon, as the folder items of the session list do.
- **End-to-end:** with the fake browsers, the path shown is recorded in the list of things opened outside sesh, as
  folders opened from the list already are.

## Risks / Trade-offs

- A third small button on a Markdown tab makes the tab a little wider.
