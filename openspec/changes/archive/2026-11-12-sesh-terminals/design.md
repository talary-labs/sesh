## Context

Today each open sesh has exactly one terminal, its conversation. `TerminalHost` keys terminals and views by sesh id,
`FloatingWindows` keys floating windows by sesh id, and the renderer has one `TerminalView` per sesh in `SeshView`.
`SeshHeader` holds the float, dock and close buttons for the shown sesh. Shortcuts are in `src/renderer/src/shortcuts.ts`;
Ctrl+Shift+T, Ctrl+Shift+W and Ctrl+Tab are taken by seshes.

## Goals / Non-Goals

**Goals:** extra shell terminals per sesh, shown as tabs; each tab floats on its own; they end with the sesh.

**Non-Goals:** restoring terminals after resume or restart; split panes; a shell setting.

## Decisions

1. **Terminals keyed by a tab id.** A tab id is the sesh id for the conversation, and `<seshId>/t<n>` for a terminal.
   `TerminalHost`, the IPC calls and `FloatingWindows` take a tab id where they took a sesh id. Keeping the
   conversation's id equal to the sesh id leaves every existing caller and test working.
   - Alternative: a separate host for shells. Rejected: floating, views and resizing would be built twice.

2. **The shell.** `src/main/terminals/shells.ts` finds the installed shells each time they are needed (a few file
   checks, so a shell installed or removed while sesh runs is seen):
   - Windows: PowerShell 7 (`pwsh.exe` on the PATH or in `%ProgramFiles%\PowerShell\7`), Windows PowerShell
     (`System32\WindowsPowerShell\v1.0\powershell.exe`), Command Prompt (`%ComSpec%`, else `System32\cmd.exe`), Git
     Bash (`usr\bin\bash.exe` in Git for Windows' install folder under Program Files or the user's programs folder, or next
     to the `git.exe` on the PATH), and WSL (`System32\wsl.exe`).
   - Elsewhere: the lines of `/etc/shells` whose file exists, `$SHELL` first, one per program name.

   Each shell has a stable id (`pwsh`, `powershell`, `cmd`, `git-bash`, `wsl`, or the path elsewhere) and a name for
   the user. The setting `defaultShell` holds an id; empty means "choose by itself": PowerShell 7, else Windows
   PowerShell, else the first found; elsewhere `$SHELL`, else the first found, else `/bin/sh`. A saved id that is not
   found falls back the same way, and Settings says the chosen shell was not found. The "+" opens the default; a
   chevron button beside it opens a menu of the shells found (a menu in the page, so the end-to-end tests can drive
   it), and a pick opens that shell once without changing the setting. Tabs keep the label "Terminal n"; the tab's
   tooltip and the floating window's bar name the shell, so labels stay short.

   Every shell starts in the sesh's folder with sesh's normal environment, not the agent's: the agent's settings file
   and hooks are not involved, and the variables Claude Code sets for its own children are dropped, as for the agent,
   so `claude` typed in the terminal does not think it is nested. PowerShell is started with
   `-NoLogo -NoExit -Command Set-Location -LiteralPath $env:SESH_FOLDER`, with the folder in `SESH_FOLDER`, because a
   user profile can change the folder (the owner's does); the profile still runs first. The folder is never put into
   the command text: quote characters in a folder name (PowerShell also ends strings at curly quotes) would let it run
   code. Git Bash is `usr\bin\bash.exe` started directly as a login shell with `MSYSTEM=MINGW64` (what Git's
   launcher sets) and `CHERE_INVOKING=1`, which keeps its profile from going to the home folder. The launcher
   `bin\bash.exe` is not used: its child bash would make the terminal always count as busy. WSL gets
   `--cd <folder>`.

3. **Tab state lives in the main process.** `SeshManager` keeps each open sesh's terminal tabs (id, number, label
   "Terminal n") and the shown tab, and sends them with the open seshes. Numbers are not reused within a sesh while it is
   open. Nothing is saved to disk.

4. **The tab row.** Rendered under the header in the main window only when the shown sesh has a terminal: "Claude",
   then each terminal with a close button. Each `SeshView` renders its own row above its tabs and web windows panel.
   The "+" stays in the header, so it shows with no terminal open; it reads "+ Terminal" (a plus icon and the word).
   `SeshView` keeps one `TerminalView` per tab, hidden when not shown, so screens are kept. The float button on an
   Active entry still floats the conversation; the header's float button acts on the shown tab.

5. **Shortcuts.** New terminal: Ctrl+Shift+`. Next and previous tab inside the sesh: Ctrl+Alt+PageDown and
   Ctrl+Alt+PageUp. Both listed in Help and in tooltips.

6. **Is a command running?** A terminal counts as busy when its shell process has a child process, other than the
   console host Windows can start under a console process (`conhost.exe`, `OpenConsole.exe`). On Windows this is read
   with the process snapshot functions through koffi, as `win32.ts` does for windows; elsewhere through `ps`. If the
   check fails, sesh asks. Closing a sesh asks when the conversation is running or any terminal is busy, in one
   question. "The conversation is running" stays what it was before this change: the agent's process has not ended.
   sesh cannot tell an agent waiting for the user from one at work, so closing a sesh whose agent still runs asks, as
   it did before, also when its terminals are idle. A WSL terminal always counts as busy: its Linux processes are not
   in the Windows process list, so closing it, or its sesh, always asks.

7. **Floating.** The float button acts on the shown tab. A floating terminal's window is titled "Terminal n · <sesh
   label>" and remembers its own place by tab number. Its tab in the main window shows the floating notice, like the
   conversation's.

## Risks / Trade-offs

- [Keying by tab id touches many files] → The conversation keeps the sesh id, so the change is additive; unit tests cover
  the host and floating windows by tab id.
- [Child-process check is slow or wrong] → Only done on close, with a short timeout; on doubt sesh asks.
