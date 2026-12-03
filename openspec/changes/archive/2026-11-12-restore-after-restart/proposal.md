# Proposal

## Why

A sesh is only useful while it is open. Today, when sesh is closed, crashes or the machine reboots, every sesh is gone
from view: the open seshes, which one was shown, their terminal tabs, the tabs pulled out to other screens and the web
windows that went with each task. Putting all of that back by hand every morning is the chore sesh is meant to remove.

This is the last change of the first usable version. With it, a reboot costs nothing: you start sesh and you are back
where you were.

## What Changes

- **The open seshes come back.** When sesh starts, the seshes that were open when it last stopped open again, in the
  same order in the Active section, with the same sesh shown. This holds whether sesh was closed by the user, crashed,
  or the machine restarted.
- **Each conversation carries on.** A sesh whose conversation was running comes back with that same conversation
  resumed where it left off, with its history. A sesh whose conversation had already ended comes back showing it as
  ended; restoring does not start it again. A sesh the user had closed does not come back.
- **Terminal tabs come back.** A sesh's terminal tabs come back with their names, each running a fresh shell of the same
  kind in the sesh's folder, and the sesh shows the tab it showed. What ran in a terminal and its output are not kept.
- **Floating tabs come back** in their own windows at their place, size and screen.
- **A sesh's web windows come back.** Web windows stay open in the user's browser when sesh stops, so on start sesh
  takes back the ones that are still open instead of opening them twice. A web window that is gone is opened again at
  its saved place and size, with the page it was first opened on. sesh cannot know the page the user moved to inside
  it.
- **A missing screen is handled.** When a window's saved screen is no longer there, such as an unplugged monitor, the
  window comes back on a screen that is there, fully visible.
- **Little is lost in a crash.** sesh keeps what is open up to date as the user works, so a crash or power cut loses at
  most the last moments of changes.
- **Problems are shown, not hidden.** A sesh whose folder is gone, or whose conversation cannot be resumed, still comes
  back in its place and says what is wrong, so the user can try again or close it. It is never dropped silently.
- **Restoring can be turned off.** A setting lets the user start sesh empty instead.

**Out of scope for this change:**

- keeping conversations or terminals running while sesh is closed, so work carries on or the phone can reach it (Ideas
  in `docs/ideas.md`)
- phone access (P2)
- bringing back what ran in a terminal tab, its output, or a folder the user moved to inside it
- bringing back the exact page a web window had moved to, or the other tabs inside it (needs the sesh extension for
  Edge, Ideas)
- choosing which seshes to restore one by one, or restoring a sesh that was closed (the session list already reopens
  past seshes)

## Capabilities

### New Capabilities

- `sesh-restore`: bringing back the seshes that were open after sesh stops for any reason: their order, the shown sesh,
  their conversations, terminal tabs, floating windows and web windows, how missing screens, folders and windows are
  handled, how often what is open is kept, and the setting to turn it off.

### Modified Capabilities

None. Closing a sesh and closing sesh keep their current behaviour; this change only adds what happens on the next
start.

## Impact

- Builds on every earlier P1 change: seshes and conversations (`start-a-sesh`), floating windows
  (`floating-terminals`), web windows (`sesh-web-pages`), the Active section (`active-seshes`) and terminal tabs
  (`sesh-terminals`).
- Web windows coming back at their place depends on sesh being able to see and place the browser's windows, which is
  proved on Windows (P0). Where it cannot, web windows are listed again with their sesh but not reopened.
- Restoring resumes conversations through the agent itself, so a conversation the agent no longer has cannot be resumed.
