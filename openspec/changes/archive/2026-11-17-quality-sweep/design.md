## Context

sesh is an Electron app in three processes plus helpers: the main process (`src/main`), the sesh host (a Node process
started from the same executable, `src/main/host`), the React UI (`src/renderer`), the preload bridge (`src/preload`)
and the browser extension (`resources/browser-extension`). Types shared by main and UI sit in `src/shared`. After many
changes in a few days, some files sat at the top of a folder with no domain, the UI's components folder held views of
every domain side by side, and the README held the vision, the feature list and the developer guide in one page.

## Goals / Non-Goals

**Goals:**

- Each domain in one folder per process, named after the domain, so a newcomer finds it from the code map.
- Moves in their own commits, with only import paths changed, so the diff of every other commit stays reviewable.
- No dead exports, no copied helpers, comments that match the code.
- Faster end-to-end tests with the same checks.
- A README of a page or less.

**Non-Goals:**

- No behaviour change. No new tests are needed for moves; the existing unit and end-to-end tests prove nothing broke.
- No deleted or skipped tests: candidates are listed for the owner.

## Decisions

### Domain folders in the UI

The UI moves from "components plus a few logic folders" to one folder per domain, holding its views and its logic
together: `list/`, `tabs/`, `sesh/`, `bookmarks/`, `notifications/`, `settings/`, `terminal/`, `markdown/`,
`floating/`, `tag/`. `components/` keeps only the building blocks every domain uses (button, dialog, empty state, the
dialog host). Alternative considered: keep `components/` and add subfolders under it. Rejected, because the list
already had both `list/` and `components/list/`, which is the split a newcomer trips over.

### Main process: no loose files

The loose files at the top of `src/main` move into folders by what they do: the app's lifecycle, notices and warnings
log into `app/`; the IPC handlers, their input checks and the event sender into `ipc/`; the main window into
`windows/`; what the app tells the host about its seshes into `host/`. `index.ts` stays as the one composition root.

### The code map

`docs/code-map.md` lists each domain with its folders in main, host, UI and shared, and draws how the processes talk:
UI to main over IPC (contract in `src/shared/ipc.ts`), main to host over a local pipe (`src/main/host/protocol.ts`),
the agent to main through `sesh-open` (`src/main/agent-open`), and the extension to main through its native messaging
host (`src/main/web/extension`).

### README

The README keeps what sesh is, how to install and run it, and links. The vision moves to `docs/vision.md`, the
developer guide (scripts, tests, environment variables) to `docs/development.md`.

### Test speed

- Waits on cheap reads (a terminal's screen, the windows, the main window) look every 100 ms instead of backing off
  to a second.
- The fake agent is told where Git Bash is once, instead of running `where.exe` before every hook.
- A test ends its apps newest first, then the host, then waits for the host to exit. Before, the first app's end killed
  the host while a later app still ran, and that app started a new host as soon as it lost the old one.
- In tests only, the workspace saves after 200 ms (`SESH_WORKSPACE_SAVE_MS`) and the in-memory browsers are polled
  sooner. Counting shells more often was tried and dropped: it slowed the terminal tests under load.

### The slower close test

"Closing sesh and stopping the seshes" pays two app starts and a cold host start, so its time follows the load of
whatever runs beside it: in one sandbox run the same test took 4.8 s to 12.1 s. No wait or timeout in the quit path
explains it. Two causes add to the load and are fixed: the teardown race above, and the app starting a second host
each second while the first was still starting (`reachOrStart`). The app now waits for the host it started while its
process runs, at least 250 ms and at most 5 s, before starting another.

### Tests the owner may delete

None is deleted. Candidates, each mostly covered elsewhere:

- restore "a floating window saved off every screen comes back fully on one": the floating-windows unit tests.
- bookmark-suggestions "Not now hides the offer for the day, and a plain page three times offers a bookmark": the
  bookmark-suggestions unit tests; only the Not now button and the prefilled form are unique.
- bookmark-suggestions "pages opened from a bookmark are not counted": the bookmark-suggestions unit tests.
- sesh-list "clicking an open sesh in the Active section switches to it": repeats active-seshes steps.
- active-seshes "quitting from outside, as at system shutdown, does not wait for an answer" and "closing sesh with
  nothing running does not ask": the app-lifecycle unit tests.
- active-seshes "Up and Down arrows on an Active entry show the one beside it, wrapping": the store unit test; only
  the focus is unique.

## Risks / Trade-offs

- [Moves conflict with changes built at the same time] → moves are in one commit of their own, so a rebase redoes
  them with a script rather than by hand.
- [A moved file breaks a build entry or a test path] → typecheck, lint, unit tests, build and the full end-to-end run
  after the moves.
