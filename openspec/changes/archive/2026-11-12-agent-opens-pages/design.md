## Context

A sesh's web windows are opened by `WebWindows.open(seshId, text)` (`src/main/web/web-windows.ts`), from the address box
in the web windows panel. The agent runs in a terminal started by `SeshManager` (`src/main/seshes/sesh-manager.ts`) with
an environment built by `agentEnv`, and with a per-sesh settings file (`agent-settings.json`) whose SessionStart hook
tells sesh when the conversation changes. The sesh's other terminals get the same environment. MCP servers and tools
the agent runs are children of the agent, so they inherit that environment.

How the tools the owner cares about open a browser today:

| Tool | How it opens a page | Honours `BROWSER` |
| --- | --- | --- |
| Exo tools (ExoCode, ExoRelease, ExoInvestigate) | .NET `Process.Start(url, UseShellExecute)` on Windows, `xdg-open` on Linux | No on Windows; on Linux only through `xdg-open` |
| Node `open` package (many npm CLIs) | `start` or PowerShell on Windows, bundled `xdg-open` on Linux | No on Windows; on Linux through `xdg-open` |
| Python `webbrowser` (`az login`, many scripts) | Reads `BROWSER` first | Yes |
| GitHub CLI `gh` | `GH_BROWSER`, then `BROWSER` | Yes |
| `xdg-open` (Linux, no desktop detected) | `BROWSER` | Yes |

The owner asked the implementer to make every decision. Each decision below says why.

## Goals / Non-Goals

**Goals:** one channel from anything running in a sesh to sesh, used today for web pages and shaped so a later change
adds Markdown files with their own setting; the agent told how to use it; tools that follow the `BROWSER` convention
caught with no change to them; a fallback when sesh is not there.

**Non-Goals:** hooking the operating system's default browser, intercepting Claude Code's tool calls, changing the Exo
tools, per-sesh settings.

## Decisions

1. **A `sesh-open` command on the sesh's PATH, talking to sesh over a local pipe.** At start, sesh writes a folder
   `<userData>/bin` holding `sesh-open.cmd` (Windows) and `sesh-open` (a `sh` script for bash on every system, including
   Git Bash, which Claude Code's Bash tool uses on Windows). Both run sesh's own executable in Node mode
   (`ELECTRON_RUN_AS_NODE=1`) on a client script built beside the main bundle (`out/main/sesh-open.js`), so no Node
   install is needed. The folder goes first on PATH for every sesh's agent and terminals.
   - Why a command: the agent already runs shell commands, every tool can run one, and it is easy to see and try by hand
     (`sesh-open https://example.com`). Least magic.
   - Alternative: an MCP server that sesh registers with the agent. Rejected for now: it serves only the agent, not
     tools or terminals, and adds a server per sesh. A later change can add one on top of the same channel.
   - Alternative: Claude Code hooks on tool calls (PostToolUse looking for links in tool results). Rejected: it guesses
     at intent, opens pages the agent only mentioned, and works only for Claude Code.

2. **One pipe for sesh, a token per sesh.** sesh listens on one local socket (`\\.\pipe\sesh-open-<random>` on Windows,
   a socket file in the temp folder elsewhere). Each launch of a sesh gets a fresh random token. The agent and
   terminals get `SESH_OPEN_PIPE` and `SESH_OPEN_TOKEN`. The token says which sesh asks; a token sesh does not know is
   answered `not-open`. The token is dropped when the sesh closes, so a tool that outlives its sesh falls back.
   - Alternative: a pipe per sesh. Rejected: more listeners for no gain; the token already names the sesh.
   - Alternative: the sesh id in the environment. Rejected: it is guessable and outlives the sesh's run.

3. **The request names a kind, so the channel is reusable.** One JSON line each way:
   `{"version":1,"token":"...","kind":"page","target":"https://..."}` and
   `{"outcome":"opened|already-open|asked|opened-outside|not-open|problem","message":"..."}`. sesh answers each kind
   with its own handler and its own setting. This change adds the `page` kind. A later change adds `markdown` with a
   file path as the target and a "Markdown files the agent opens" setting. The command takes the kind as an optional
   flag (`sesh-open --kind markdown <file>` later); `page` is the default, so `sesh-open <url>` and `BROWSER` work.

4. **`BROWSER` points at the command.** In the agent's and terminals' environment, `BROWSER` is the full path of
   `sesh-open` (the `sh` script) outside Windows. On Windows it names a small executable, never `sesh-open.cmd`, so
   tools that follow the convention (table above) open their pages in the sesh with no change. A `BROWSER` the user set
   is replaced inside a sesh only.
   - Why an executable on Windows: callers such as Python's `webbrowser` (`az login`), Go programs (`gh`) and
     `"$BROWSER" url` in Git Bash pass the address without quoting `&`. When `BROWSER` names a batch file, Windows runs
     it through `cmd.exe`, which cuts the address at `&` and runs what follows as a command. That breaks every sign-in
     address and lets an address run commands. No batch file can avoid it, as `cmd.exe` splits the line before the file
     runs.
   - The executable is built from a few dozen lines of C# with the C# compiler of the .NET Framework that comes with
     Windows (`csc.exe`). It starts sesh's executable in Node mode on `sesh-open.js` with its own arguments, each quoted
     by the C runtime's rules, waits, and returns the exit code. No `cmd.exe` is involved.
   - It is built once, without blocking the main process, into `<userData>/bin/browser/sesh-open-<hash>.exe`, the hash
     taken over its source, which names sesh's executable and script. A changed source builds a new one; older ones are
     removed. Seshes started while it builds are given its name already.
   - When the compiler is missing or the build fails, `BROWSER` is left as it is in seshes and the reason is logged.
     `sesh-open` stays on PATH for the agent, which runs it with its address quoted.
   - Alternative: ship a prebuilt executable with sesh. Rejected for now: it needs a native build step and signing for
     a file of a few dozen lines that every Windows can compile.
   - Not caught: tools that ignore `BROWSER` (the Exo tools and the Node `open` package on Windows). The fix belongs in
     the tool: the Exo tools should run `BROWSER` when it is set. That is recorded in `docs/ideas.md` as follow-up work
     in the Exo repo. Until then the agent still opens their pages with `sesh-open` (decision 5), and the tool's own
     window opens outside sesh as before.
   - Alternative: register sesh as the system's default browser while it runs. Rejected: it changes a machine-wide
     setting, catches pages from every app, and is left broken when sesh crashes.

5. **The agent is told through the SessionStart hook.** The per-sesh settings file gets a second SessionStart hook that
   prints a short instruction file (`agent-instructions.md` in the sesh's folder under sesh's user data). Claude Code
   adds a SessionStart hook's output to the conversation's context at start, resume, `/clear` and compaction, so every
   conversation in the sesh knows. The text: when the user should see a web page (a work item, pull request, pipeline
   run, or a page a tool gave you the address of), run `sesh-open <address>` as well as writing the link; tools that
   honour `BROWSER` open in the sesh already. The text is the same whatever the setting, since sesh applies the setting.
   - Alternative: `--append-system-prompt` on the command line. Rejected: a paragraph quoted through `cmd.exe` is
     fragile, and it would not reach a conversation the owner starts by hand in a sesh terminal.
   - Alternative: a skill in the user's Claude settings. Rejected: it writes outside sesh's own files and applies
     outside sesh too.

6. **The setting `agentPages: 'always' | 'ask' | 'never'`, default `'always'`.** Shown in Settings as "Pages the agent
   opens", a select with a help line explaining each choice. Read when each request arrives, so a change applies to the
   next page.
   - `always`: `WebWindows.open` for the sesh.
   - `ask`: a request is kept for the sesh and shown in it (decision 8). The command answers `asked` at once, so the
     agent and tools are never blocked.
   - `never`: `shell.openExternal(url)` from sesh, answered `opened-outside`.

7. **An address already open is brought forward.** Before opening, the page handler looks for a window of the same sesh
   opened on the same normalised address and still open, and brings it forward (`already-open`). Exo tools reopen their
   page after a restart and agents repeat themselves, so this saves stacks of identical windows. Only the address a
   window was opened on is known (see `sesh-web-pages`), so a window the owner navigated elsewhere is not matched.

8. **Asking in the sesh.** Waiting requests are held in the main process per sesh (id, address) and sent to the
   renderer on a new `agent-opens:changed` event. The sesh view shows them as a bar above the terminal: "The agent wants
   to open <address>", with "Open in sesh" (globe icon) and "Dismiss" (X icon), each with a tooltip. The bar is there
   when the owner switches to the sesh. Requests are dropped when the sesh closes. An address already waiting is not
   added twice.

9. **A page for a sesh that is not shown steps back.** After a window opens for a sesh other than the shown one, and
   stepping back is on, it is minimised like that sesh's other windows, so the owner is not pulled away. It is in that
   sesh's list and comes forward on switching.

10. **Fallback in the command.** When the pipe cannot be reached, the token is unknown, or the variables are missing,
    the command opens the address the normal way itself (`rundll32 url.dll,FileProtocolHandler` on Windows, `open` on
    macOS, `xdg-open` elsewhere) with `BROWSER` removed from its environment, so `xdg-open` cannot call `sesh-open`
    back. `ELECTRON_RUN_AS_NODE`, `SESH_OPEN_PIPE` and `SESH_OPEN_TOKEN` are removed too, so the browser and what it
    starts do not run Electron programs as Node or carry the sesh's token. Text that is not an `http` or `https` address is refused with a message. Exit code 0 for every outcome but
    `problem`, which exits 1 with sesh's message.

11. **Tests.** The fake agent gains `/run <command>`, which runs a bash command line with its environment as Claude
    Code's Bash tool does and prints the output, and it logs the output of SessionStart hooks, so e2e tests check the
    instruction reaches it. With `SESH_FAKE_EDGE=1`, opening outside sesh is replaced by a recorder the tests read, so
    "Never" never opens a real browser.

## Risks / Trade-offs

- [The agent writes links anyway] → The instruction is short and concrete. If it proves weak, a later change can add an
  MCP tool on the same channel, which the agent picks more reliably.
- [Exo tools open a second window outside sesh] → Until the Exo tools honour `BROWSER`, the owner may see their page
  twice: once outside sesh from the tool, once in the sesh from the agent. Recorded as Exo follow-up.
- [`BROWSER` with a space in its path] → Some tools split `BROWSER` on spaces, so a user folder with a space breaks
  those tools. The command itself still works. Not worked around until it is seen.
- [`&` in an address passed to a batch file unquoted] → `cmd.exe` splits the line at `&`, cuts the address and runs
  the rest as a command. So `BROWSER` never names `sesh-open.cmd` (decision 4). The batch file stays on PATH for typing
  `sesh-open` in cmd or PowerShell, where the user quotes the address.
- [No C# compiler on a Windows machine] → `BROWSER` is not set there and tools open pages outside sesh, as without
  sesh. The agent still uses `sesh-open`.
- [A sesh started while the executable builds] → It is given the name of a file that appears about a second later. A
  tool that opens a page within that second fails to open it.
- [Starting sesh's executable in Node mode takes a moment] → About a tenth of a second; fine for opening a page.
- [Another program reads the token from a process's environment] → It can only open pages in that sesh, which it could
  do in the user's browser anyway.
- [`restore-after-restart` changes the same settings files] → The merge keeps both settings.
