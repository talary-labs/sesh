# Proposal

## Why

Today every agent session is a terminal window started by hand in the right folder, with nothing to hold the sessions
together. Tools built for this assume every task is a git repo and a branch. Most sessions are not: a support case in a
support folder, a note in a vault, research in a scratch folder, an update across many repos from their root folder.

This first change makes sesh exist. You can start a sesh in any folder and work with its agent conversation inside
sesh, with several seshes open side by side. Every later feature (the session list, pinned folders, floating
terminals, web pages, restore) builds on a sesh existing and knowing its conversation.

## What Changes

- sesh opens as a desktop app on Windows and Linux.
- **Start a sesh in any folder.** You pick a folder: a git repo, a plain folder, a subfolder of a repo, a notes vault,
  or a root folder above many repos. sesh starts a new agent conversation running in that folder and shows it in a
  terminal inside sesh. sesh makes no assumption about git.
- **A sesh holds its conversation.** sesh knows which conversation a sesh holds. If the conversation is cleared or
  replaced inside the same terminal, the new conversation becomes the one the sesh holds, and the sesh carries on.
- **Several seshes at once, in tabs.** Each sesh has a tab named after its folder until the conversation has a title.
  You switch between them with a click or the keyboard. A tab shows when its conversation has ended.
- **A good terminal.** The conversation looks as good as it does in Windows Terminal: crisp text, full colour, smooth
  scrolling, a font and size of your choice. Copy and paste work the way Windows users expect, and web links open in
  your browser.
- **Closing.** Closing a sesh's tab ends its conversation but keeps the conversation, so a later change can open it
  again. Closing sesh while conversations are running asks first.

**Out of scope for this change** (each is a later change in `docs/ideas.md`):

- the list of seshes grouped by folder, search, and opening past seshes
- pinned folders
- pulling a terminal out to its own window
- web pages that belong to a sesh
- bringing seshes back after a restart
- phone access, and any git features
- terminals in a sesh other than its conversation, and split panes
- agents other than Claude Code

## Capabilities

### New Capabilities

- `sesh-launch`: starting a sesh in any folder, the conversation a sesh holds, and what happens when that conversation
  ends or is replaced.
- `sesh-tabs`: several seshes open at once, how they are named, switched between and closed, and closing sesh itself.
- `sesh-terminal`: how a sesh's conversation is shown and used: text quality, font, copy and paste, links, resizing.

### Modified Capabilities

None. There are no specs yet.

## Impact

- The first app code in the repo. It replaces nothing.
- sesh needs the agent (Claude Code) already installed and signed in on the machine. If it is missing, sesh says so.
- Runs on Windows and Linux. macOS later.
- Conversations started in sesh are ordinary agent conversations: they can still be opened outside sesh, and nothing
  about them is changed.
