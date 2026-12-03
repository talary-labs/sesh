## Context

The terminal tab is an xterm.js terminal in the renderer. Ctrl+V was caught in the terminal's key handler, which asked
the main process for the clipboard text and, with none, sent Ctrl+V (`\x16`) to the agent. Claude Code (2.1.325) binds
its image paste (`chat:imagePaste`) to Alt+V on Windows and WSL and to Ctrl+V elsewhere, so on Windows the image paste
never fired. Nothing handled copied files or drops.

## Goals / Non-Goals

**Goals:** paste text, copied files as paths, or an image, in that order; drop files and text onto any terminal; the
same paste from the key and the menu.

**Non-Goals:** reading file content, copying images out of the terminal.

## Decisions

### The paste comes from the browser's own paste event

Every paste ends in a DOM `paste` event at the terminal, which the controller catches in the capture phase on its
container, before xterm's own handler. The event's `clipboardData` carries the text and, on Windows, Linux and macOS,
the copied files as `File` objects; the preload turns each into its path with `webUtils.getPathForFile` (exposed as
`window.sesh.pathForFile`, since `File.path` is gone).

Ctrl+V and Ctrl+Shift+V leave the key to Chromium: the terminal's key handler returns false, so xterm ignores the key,
but does not prevent its default, so Chromium's editing key table runs Paste (Ctrl+V) or PasteAndMatchStyle
(Ctrl+Shift+V). Both fire the `paste` event during the key press, reading the clipboard there and then. The menu's
Paste has no key press, so it asks the main process to run `webContents.paste()` on the calling window (IPC
`terminal:paste`, no arguments), after giving the terminal the keyboard.

The key press must read the clipboard at once because of dictation and snippet tools such as Wispr Flow: they put
their text on the clipboard, send a synthetic Ctrl+V and put the old clipboard back a moment later. An earlier version
prevented the key and pasted through the main process; that round trip read the clipboard after the tool had restored
it, so the old content (or nothing) arrived. The end-to-end test puts the old clipboard back in the task straight after
the key press: the round trip fails it every time, the key press passes.

Alternatives considered:

- Reading the clipboard in the main process. Electron's `clipboard` has no file list API. `readBuffer('FileNameW')`
  gives only the first file, and `Get-Clipboard -Format FileDropList` needs Windows PowerShell, starts slowly and is
  Windows only. The paste event gives every file on every platform with no extra process. It would also be a round
  trip, too late for dictation tools.
- `webContents.paste()` for the keys as well, to have one path. Too late for dictation tools, as above.

The `clipboard:read-text` channel had no other user and is removed.

### What a paste sends is a pure function

`src/renderer/src/terminal/paste.ts` holds it, unit tested: `clipboardPaste(text, paths, platform)` gives text first,
then quoted paths, then the image paste keys; `dropPaste(text, paths)` gives quoted paths first, then text, else
nothing. Text and paths are written with `terminal.paste()`, so they arrive as one bracketed paste. The image keys go
straight to the terminal's input.

### Image paste keys by platform

Alt+V, which a terminal sends as ESC `v` (`\x1bv`), when sesh runs on Windows; Ctrl+V (`\x16`) elsewhere. The renderer
learns the platform from `window.sesh.platform` (the preload's `process.platform`). A conversation in WSL also uses
Alt+V, which matches, because sesh itself runs on Windows. The keys are sent whenever there is neither text nor a file
path, as before, without checking that an image is there: Claude Code says so itself when the clipboard has no image.

### Paths

Joined with spaces. Each path is typed so that cmd, PowerShell and bash all read it as one plain word, since a sesh
terminal can run any of them and the user may press Enter after a drop. `quotePath` picks the first that is safe:

1. As it is, when it holds only letters, digits and `_ - . : \ / + @ ~`, which no common shell acts on within a word.
2. In double quotes, when it holds none of `"`, `$`, backtick or `!`, nor the curly double quotes PowerShell also ends
   a string on. Inside double quotes cmd ignores `& | < > ^ ( ) ; ,`, PowerShell acts only on `$` and backtick, and
   bash only on `$`, backtick, `!` and a backslash before those. cmd still expands `%NAME%`, which names a variable but
   runs nothing.
3. In single quotes, when it holds no `'`, none of the curly single quotes PowerShell also takes as quotes, and none of
   `& | < > ^`. PowerShell and bash take single quotes literally; cmd reads them as plain text, so only those cmd
   characters could act.
4. Otherwise the path is left out. Such a name needs both quote kinds, which no single spelling makes safe in every
   shell; it is rare, and leaving it out is safer than typing it.

Windows Terminal only quotes a path with a space, so a file named `a;calc.png` dropped into PowerShell there runs
`calc.png` on Enter; sesh does not. Files with no path (an
image copied from a web page shows up as a file that is not on disk) are left out. A path with a control character is
left out too: it could end the bracketed paste early or press Enter. Paths are only typed into the terminal; sesh
never opens or runs them, and they never travel to the main process.

### Drop

The controller handles `dragover`, `dragleave` and `drop` on the terminal container. `dragover` accepts drags that
carry `Files` or `text/plain` and sets a `data-dropping` attribute whose text the CSS shows as an overlay
("Drop to paste the file paths" or "Drop to paste the text"). `dragleave` to a child of the container keeps the mark.
After a drop the terminal takes the keyboard. Internal drags (list panels, pins) carry only their own types, so the
terminal ignores them and they keep working.

A document-level guard in `main.tsx` prevents the default of a file drag or drop that nothing handled, so a file
dropped elsewhere never navigates the window (`will-navigate` is also prevented in the main process). It only acts on
drags that carry `Files` and that no handler took.

### Every terminal tab

The controller is shared by the conversation, the sesh's own terminals and floating windows, so all get the same
paste and drop. A shell gets Alt+V for an image paste just as it got Ctrl+V before; shells have no image paste, and
Alt+V is unbound in the common Windows shells, so this is harmless.

## Risks / Trade-offs

- A real drag from File Explorer cannot be driven by Playwright. The end-to-end test dispatches a `drop` with a
  `DataTransfer` holding a `File`; such a file has no disk path, so the path lookup itself is covered by the unit
  tests of `paste.ts` and the owner's hand check.
- `webContents.paste()` pastes into whatever has the keyboard, so the menu's Paste gives the terminal the keyboard
  first.
- Ctrl+Shift+V relies on Chromium's editing key table running PasteAndMatchStyle, which fires the same `paste` event.
  The end-to-end tests press both keys.

## End-to-end tests and the sandbox pointer

The panel drag test failed now and then in Windows Sandbox. Event logs in the page showed that in a failed run Chromium
never started the drag: the press and the move arrived, but no `dragstart`. The sandbox's mouse pointer rests in the
middle of the screen, over the test windows. Windows sends the window under the pointer a mouse move, with no button
held, whenever a window opens or closes over it, and the parallel tests open and close many. Such a move between
Playwright's press and its move cancels the drag. Nothing in this change's drop handling was involved: every drag that
started was dropped and applied. `e2e/sandbox/run.ps1` now rests the pointer in the screen's bottom right corner before
the tests run.

The floating window size test also failed in some sandbox sessions: at a display scale that is not a whole number a
window set to 700 px wide is 702 px. The test allows 2 px and checks that the window opens again at the size it closed
at.
