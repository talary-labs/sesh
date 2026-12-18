# sesh: the vision

A home for AI agent sessions. You start a session around one task, in whatever folder suits it, and sesh keeps it in
view, lets you open the visual tools that go with it, brings it back after a reboot, and lets you carry on from your
phone.

Status: early. You can start seshes in any folder, work with them in tabs, and find any sesh or Claude Code
conversation on the machine again in the session list, grouped by folder, to carry on where it left off. See
[How it is being built](#how-it-is-being-built) and [development.md](development.md).

## Why

Tools such as Orca are built around git: a list of repos on the left, a worktree per task, workflows tuned to GitHub.
That fits writing code. It does not fit most of what an agent session is used for:

- a support investigation in a support folder that holds its own instructions and makes its own subfolders
- writing a Notion page or another document
- looking something up in, or adding to, a second brain (an Obsidian vault)
- general questions and research
- one session in a root folder that updates many repos at once
- working on main in a repo, not to change code, but to run tasks for the service it holds

With a hundred repos in a sidebar, the sessions you actually have running get lost. Filtering to active sessions gives
a flat list of names with no sign of where each one runs.

sesh turns that round. **The session is the thing you see and work with.** A folder is just where a session runs. Git
is something you do from a session when the task needs it.

## One session, one task

A session is a conversation with an agent (Claude Code first), running in a folder, about one task. The task might be:

| Task | Typical folder |
| --- | --- |
| Investigate a support case | `support/`, or a subfolder the session creates |
| Write a document | a docs or notes folder |
| Look up or add to the second brain | the vault |
| Research a question | anywhere |
| Update a set of repos | the root folder above them |
| Review, release or fix a change | the repo |

The terminal, where you talk to the agent, stays at the centre. Everything else in sesh serves that conversation.

## What sesh does

### The session list

- Shows your sessions, not your repos: what is running, what needs you, and what you worked on recently.
- Shows what each open session's agent is doing: a spinner while it works, a question mark when it asks you something
  or needs permission, and a tick when it finished a turn you have not looked at yet.
- Groups them by the folder they run in, so a running session is never just a name.
- Lets you search by title or folder, and filter to running sessions without losing the grouping.
- Keeps a short list of pinned folders, each listing its sessions like the folder groups, instead of every repo you
  own. The open sessions can be grouped by folder the same way.
- Opens any past session with one click, picking up where it left off.
- Starts a new session in any folder: a git repo, a plain folder, a subfolder, a vault.

### Notifications

- A desktop notification when a session you are not looking at finishes its turn, asks you something, needs your
  permission or stops unexpectedly. It names the session and its folder, shows what the agent said or asked, and one
  click takes you there.
- A Notifications panel in the top bar lists them newest first, with the unread count on its button. Click one to go
  there, mark it done, clear the done ones. Kept across restarts.
- Do not disturb, the moon at the top right, for a meeting or a shared screen: for all sessions, or for one with the
  moon beside its name, for a time you choose or until you turn it off. While it is on there are no desktop
  notifications, no window comes to the front by itself, and pages and files the agent opens open in the background.
  The panel still lists everything, and when Do not disturb ends, one list shows what arrived meanwhile.
- On Windows, notifications need sesh's Start menu shortcut (`sesh.lnk`) to carry the application id `sesh.app`. sesh
  sets it on that shortcut by itself when it starts; start sesh once more from the shortcut afterwards.

### The session view

- The session's terminal, with rendering as good as Windows Terminal.
- The visual tools the session has open, beside the terminal (see [Tools beside the session](#tools-beside-the-session)).
- Several sessions open at once, in tabs.

### Keeps running when closed

Closing or restarting sesh need not stop the sessions. Each keeps running in the background, in the sesh host, and
sesh reconnects to it on its next start, with everything it wrote meanwhile. Closing a session in sesh stops it.

- Closing sesh while sessions run asks, once, whether to keep them running or stop them.
- The sesh icon by the clock lists the running sessions, what each agent does and the memory it uses, and opens or
  stops them. A dot on it means a session asks something or finished a turn you have not seen.
- Notifications keep coming while sesh is closed; a click opens sesh on that session.

### Survives a reboot

What was open before a restart, crash or reboot opens again: the sessions, their tools and where their windows were.

### Desktop and phone, back and forth

Every session sesh starts can be reached from the Claude app on Android. You can carry on a desktop session on the
phone, start one on the phone and pick it up at the desk later. sesh does not have its own phone app. It uses the one
that already exists.

### Sessions can talk to each other

One session can pass findings, a file or a question to another, and you can see what was passed.

### Git as an action, not a frame

When a session runs in a repo, sesh can show its branch and changes and offer git actions: move the work into its own
worktree, open a pull request. Azure DevOps and GitHub are equals. A session that needs none of this never sees it.

## Tools beside the session

A session can open tool pages for its task. A tool page is a web page, usually served on this computer by a tool the
agent runs, that shows the work: a code review page for a branch, a release page that follows a change until it is
live, an investigation page that collects the proof for an issue. You and the agent see the same thing, and a thread
can go on in the page or in the chat as one conversation.

Today each of those pages opens as another browser tab, apart from the session it belongs to. In sesh:

- **A tool belongs to its session.** It opens beside that session's terminal, not in a separate browser.
- **Tools float.** Any tool can be pulled out into its own window and moved to a second screen, then docked back.
- **Layouts come back.** When a session reopens, its tools reopen where they were.
- **The session list shows tools that need you.** If a review has a new reply or a release has a failed stage, the
  session shows it, even when its window is behind others.
- **Any web-based tool.** Any page a session opens, local or hosted, can be shown the same way.

The idea behind such tools: the chat stays at the centre, tools give it eyes and hands, every tool
starts from a session, and one session can run several tools at once. sesh is the frame that holds those pieces
together on screen.

## A session's windows

Most of the work around a session happens in web apps: Deskly, Azure DevOps pull requests, Notion, Miro, internal
tools, a pull request tracker. Today those are browser windows with nothing to say which task they belong to, so they
pile up across screens.

In sesh, a session owns its windows:

- **A session can hold browser windows, terminals and tools.** A browser window works like a normal browser, with tabs,
  and you stay signed in to your sites across all sessions.
- **Switching to a session brings its windows to the front,** on whichever screens they were on. The windows of other
  sessions step back.
- **Every window floats.** Any window can sit beside the terminal or be pulled out and moved to another screen, and
  docked back later.
- **Recovering a session brings its windows back** after a reboot: the same pages, in the same places.
- **The agent can open a page in its session,** for example the pull request it just raised or the Notion page it
  wrote, so it appears among that session's windows rather than in a stray browser tab.
- **A session shows Markdown files as tabs,** formatted and updated as they change, such as the plan the agent is
  writing. The agent opens them there itself with `sesh-open plan.md`.
- **Bookmarks open the pages you use every day by name,** in the shown session, including smart addresses with blanks
  such as a ticket number. A folder can carry its own bookmarks, the browser's favourites can be searched too, and the
  agent opens them with `sesh-open --bookmark "Deskly ticket" 4521`.
- **You can move a window to another session** when it turns out to belong there.

## A day with sesh

- Morning: a session in the support folder picks up a customer case. It opens an investigation page, which you move to the
  second screen while the agent gathers evidence in the terminal.
- The investigation points at a bug. The support session sends its findings to a new session in the service's repo,
  which fixes it and opens a code review page beside its terminal.
- Lunch: on the phone, you check how the fix session is getting on and answer its question.
- Afternoon: the same session watches the release on a release page. Meanwhile a quick session in the vault records what
  was learned.
- Next morning, after a reboot, everything that was open is open again, in the same places.

## What sesh is not

- Not an IDE or code editor.
- Not its own chat: the agent's terminal is the chat.
- Not a phone app: the Claude app covers that.
- Not a git client: git is one set of actions among many.

## Platforms

Windows and Linux first. macOS later.

## How it is being built

Every idea, with its priority, is in [ideas.md](ideas.md). sesh grows from the highest priority down.

Features are defined first, as requirements, with [OpenSpec](https://github.com/Fission-AI/OpenSpec):

- `openspec/specs`: what sesh must do, written as plain requirements with scenarios, free of technology choices.
- `openspec/changes`: proposed changes, each with its proposal, spec changes, design and tasks.
- `openspec/config.yaml`: project context and authoring rules. Technology choices live in each change's design, not in
  the specs.
- `.claude/skills/openspec-authoring-guidance`: how the artifacts are written.

The stack is a desktop app built with Electron, TypeScript and React, using the same terminal parts as VS
Code. Claude Code itself runs each session, so sesh reuses its saved conversations, resume and remote access rather
than rebuilding them.

## Open questions

- Should sesh show, and let you join, sessions started outside it, such as from a plain terminal or the phone?
- How does sesh learn that a session opened a tool: the tool tells sesh, the agent tells sesh, or sesh notices the page
  address?
- Do tools need anything from sesh beyond a window, such as knowing which session they belong to?
- Sign-in was tested first and is settled: web apps open in your normal Edge as windows that belong to a sesh, so
  company sign-in and password managers work; sesh's own embedded windows are for pages that need neither. See
  [ideas.md](ideas.md).
- When you switch session, should other sessions' windows be minimised, or only moved behind?
