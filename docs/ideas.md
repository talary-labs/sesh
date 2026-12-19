# sesh ideas and priorities

Every idea raised for sesh, so none is lost. sesh grows from the top of this list down. An idea moves into
`openspec/changes` as a proposal when it is next to build, and into `openspec/specs` once it is done.

Priority:

- **P0:** prove it can work before building on it
- **P1:** the first usable version
- **P2:** next
- **P3:** later
- **Idea:** worth keeping, not planned yet

## Requirements that decide the approach

| Requirement | Level |
| --- | --- |
| Google sign-in works in sesh's browser windows | Must have. Met (see P0) |
| Microsoft sign-in works, including the company account and its device rules | Must have. Met through your normal Edge (see P0) |
| LastPass and Dashlane (the company one) work in sesh's browser windows | Wanted. Met through your normal Edge (see P0) |
| Runs on Windows and Linux, macOS later | Must have |
| Sessions work in any folder, git or not | Must have |
| Azure DevOps and GitHub treated as equals | Must have |

## P0: prove the browser windows can work (done 2026-11-08)

Tested with a throwaway spike on the `spike/sign-in` branch (full results in `spike/sign-in/README.md` there), on the
Linux laptop and the work Windows machine. Moving a sesh's Edge windows to another display works too.

**What was learned:**

- **Company Microsoft sign-in does not work in a browser built into sesh.** The company only admits browsers that prove
  the device is registered (Entra error 53003, "Device state: Unregistered"). Disguising the embedded browser as Chrome
  does not help. Personal Google and Microsoft accounts do sign in there.
- **Driving Edge through its developer (remote debugging) connection does not work either.** Company sign-in passes, but
  Cloudflare's bot check (Dashlane's sign-in) fails while that connection is open, and Edge refuses it on your normal
  profile.
- **Your normal Edge, controlled from outside, works for everything.** sesh asks Edge for a new window from the command
  line, then finds, moves, raises and minimises that window with Windows' own window functions. It opens in your
  signed-in profile with Dashlane, LastPass and company sync. Switching seshes brings each sesh's windows forward, moving
  windows works, and save and restore of the layout works.
- Embedded windows switch, save and restore fine too.

**Decided:**

- **Web apps open in your normal Edge by default,** as windows that belong to a sesh: they come forward when you switch
  to it, float across screens, and come back when it is restored. sesh never drives Edge through its developer
  connection.
- **Embedded windows stay available** for pages that need no company sign-in or password manager, and for local tool
  pages such as the Exo tools. These can dock beside the terminal.
- **The choice is per window,** with sensible defaults.
- Edge windows belong to Edge, so they stay open when sesh quits. On start, sesh re-adopts the windows that are still
  open and reopens only the missing ones.
- Without the developer connection sesh cannot read which page an Edge window is on. Restore reopens the page it first
  opened; the window title is known. A small sesh add-on for Edge could report pages later (see Ideas).
- Windows comes first. On Linux (Wayland) embedded windows work but Edge windows cannot be brought forward; that needs
  its own answer later. macOS later.
- Develop on Node 24 LTS: on Node 26, npm skipped Electron's download silently.

## P1: the first usable version (session-first core)

A working product: seshes in any folder, found again easily, with their terminals and web pages switching and
restoring together.

- **Session list:** every sesh on the machine, grouped by the folder it runs in, newest first, with title and last
  activity.
- **Running filter:** that keeps the folder grouping.
- **Search:** across sesh titles and folders.
- **One click opens a past sesh:** picking up where it left off.
- **New sesh in any folder:** git repo, plain folder, subfolder, notes vault.
- **Pinned folders:** for starting seshes, instead of listing every repo.
- **Terminal:** tabs, rendering as good as Windows Terminal, font of your choice.
- **Floating terminal windows:** any sesh's terminal can be pulled out to its own window on another screen.
- **Web pages in a sesh:** you open web pages for a sesh in your normal Edge (see P0). Switching to a sesh brings its
  Edge windows forward on the screens they were on and steps the other seshes' windows back.
- **Which sesh owns which web window:** all Edge windows look alike in Alt+Tab and the taskbar, so every Edge window
  owned by a sesh carries a small attached tag with the sesh's name, in a colour per sesh that its tab and list entry
  share. (Edge's own window title cannot be changed from outside; the Edge extension's tab groups can do it natively
  later.)
- **Restore after a reboot:** the seshes that were open come back, with their terminals and Edge windows in the same
  places. Edge windows still open are re-adopted, not duplicated.

**Delivery order.** One OpenSpec change each, in this order (see `CLAUDE.md` for how a change is delivered):

| # | Change | You get |
| --- | --- | --- |
| 1 | `start-a-sesh` | Start a sesh in any folder, its conversation in a terminal tab, several seshes in tabs |
| 2 | `sesh-list` | The list grouped by folder, running filter, search, one click to open a past sesh, adopt conversations started elsewhere |
| 3 | `pinned-folders` | A short pinned list for starting seshes |
| 4 | `floating-terminals` | Pull a sesh's terminal out to its own window on any screen, and dock it back |
| 5 | `sesh-web-pages` | Open web pages for a sesh in Edge; switching seshes brings its windows forward |
| 6 | `restore-after-restart` | Everything that was open comes back where it was |

## P1.5: rich notifications (straight after P1)

The owner relies on Orca's rich notifications and wants the same, as the first thing after P1.

- **A sesh tells you when it needs you:** a desktop notification when its agent finishes a turn, asks for permission
  or a decision, or its conversation ends unexpectedly.
- **Rich:** a Windows notification (toast) that names the sesh (title and folder) and gives a decent text preview of
  what the agent said or asked, enough to decide whether to go and look. This is what the owner values in Orca.
- **Notification history inside sesh:** a panel listing recent notifications, newest first, each with its sesh, time
  and preview. You can flick through what you missed, click one to go to that sesh, mark it done, and clear done ones.
  Unread ones are counted on the panel's button. Kept across restarts.
- Android notifications are out of scope for now (Orca has them; sesh's phone story is Remote Control, P2).
- **One click takes you there:** clicking it switches to that sesh and brings its windows forward (terminal, floating
  window, web pages).
- **Not noisy:** no notification for the sesh you are looking at; a per-sesh mute; a quiet mode.
- **Also inside sesh:** the sesh's tab and its entry in the list show "needs you" until you look (this absorbs the
  "Needs you" item from P2). Done in `agent-activity` (2026-11-13): the Active entry and the conversation tab show
  Working, Question or Done.
- Done in `rich-notifications` (2026-11-13). Decided: the moments come from the same activity changes that drive the
  working, question and done icons, so there is one event stream. The preview is the agent's last message from the
  Stop hook, else the last assistant message in the transcript (the question asked, or the tool and command waiting for
  permission), else the notification's own message, cut to 300 characters of plain text. No notification and no history
  entry for the sesh you are looking at. Mute (the bell beside the sesh's name) and quiet mode (Settings, or the panel)
  only stop the desktop notification; the history keeps everything, the 200 most recent. On Windows the toasts need the
  Start menu shortcut to carry the application id `sesh.app`; sesh sets it on `sesh.lnk` by itself. See the change's
  design.
- Not done: answering or allowing from the notification itself, and notifications clicked in the Action Center after
  sesh has quit.

## P2: phone, windows and sessions working together

- **Phone access:** every sesh sesh starts is reachable from the Claude app on Android, on by default, with a
  per-sesh switch. Kept out of P1 on purpose: prove the desktop first.
- **Seshes from the phone:** sessions started on the phone show up in sesh and can be opened there.
- **More from a sesh's windows:**
  - The agent can open a page in its own sesh (done in `agent-opens-pages`).
  - Windows can be moved to another sesh.
  - Embedded windows that dock beside the terminal, for pages that need no company sign-in.
  - The sesh extension for Edge (see Ideas), if company policy allows it.
- **Tools beside the sesh:** Exo tools (ExoCode, ExoRelease, ExoInvestigate) and any local page a sesh opens show
  beside that sesh, floatable to a second screen.
- **Needs you for tools:** the list shows when one of a sesh's tools needs you (sesh's own "needs you" arrives in P1.5).
- **Seshes talk to each other:** one sesh passes findings, a file or a question to another, and you can see what was
  passed.
- **Rename and archive seshes:** plus notes or tags on a sesh.

## P3: git as actions

- **Git status:** branch and changes when a session runs in a repo.
- **Move work into its own worktree:** from a session.
- **Pull request actions:** for Azure DevOps and GitHub alike.
- **Multi-repo view:** for a session in a root folder: which repos it changed.

## Requests from using sesh

The owner's requests while using sesh day to day, newest last. Each is discussed and specced before any work starts.

1. **The agent opens pages in its own sesh** (2026-11-12, done in `agent-opens-pages`). The owner asked the agent in a
   sesh for an ExoRelease page, and the agent only put a link in the chat. Wanted: when the agent or a tool it runs
   (ExoRelease, ExoCode, ExoInvestigate) opens a page, the page opens as one of that sesh's web windows by itself,
   without the user copying the link. Builds on "The agent can open a page in its own sesh" and "Tools beside the sesh"
   in P2.
   - Decided: sesh puts a `sesh-open` command on the path of each sesh's agent and terminals, and points `BROWSER` at
     it. Every conversation is told to use it. A setting, "Pages the agent opens", chooses Always open in sesh, Ask
     first, or Never open in sesh. See the change's design for why.
   - Caught: the agent, and tools that honour `BROWSER` (Python scripts, `az login`, `gh`, `xdg-open` on Linux).
   - Not caught: tools that open the browser their own way. The Exo tools do on Windows (they ask Windows for the default
     browser), so their own window still opens outside sesh, and the agent opens a second one in the sesh.
   - Follow-up in the Exo repo: the Exo tools run `BROWSER` when it is set, on every system. Then their pages open in
     the sesh with nothing else to do.
   - Follow-up in sesh (done in `markdown-viewer`): the agent opens `.md` files in a sesh Markdown viewer through the same
     `sesh-open` channel, with its own setting, "Markdown files the agent opens".
2. **Folder and worktree icons in the list** (2026-11-12, done in `list-hide-and-icons`). A folder icon beside each folder name in the session list,
   and a different icon when the folder is a git worktree, so worktrees stand out from the main checkout.
3. **Hide from the list** (2026-11-12, done in `list-hide-and-icons`). Right-click to hide, and the hidden ones gather in a "Hidden" group with its
   own icon, always after the folder groups and shown only when something is hidden. The list gets section titles:
   "Active", then "Folders", then "Hidden". Unhide from the same right-click menu. Open question: hide single
   conversations, whole folder groups, or both.
   - Deleting a conversation instead: Claude Code has no delete command; a conversation is a file on disk, so sesh
     could delete it. Few reasons to: removing something sensitive, or clutter that hiding already solves. Claude Code
     also removes old conversations by itself after a set number of days (30 unless changed in its settings), which
     sesh should allow for.

4. **Chrome-family browsers** (2026-11-12, done in `chrome-family-browsers`). Web pages open in Chrome, Brave, Vivaldi
   or Opera as well as Edge. A setting, "Browser for web pages", lists the browsers installed (Edge by default), and
   the agent can open one page in a named browser with `sesh-open --browser <name> <address>`.
   - Decided: sesh finds browsers through Windows' App Paths list, then their usual install folders. A sesh can hold
     windows of several browsers; each comes back in its own browser after a restart.
   - Profiles: sesh picks none, for any browser. Each opens the page in the profile it would use for a window opened by
     hand (the last one used), with that profile's logins. A profile choice per browser could come later.
   - Out of scope: Firefox and other browsers outside the Chrome family.

5. **What the agent is doing, in the list** (2026-11-13, done in `agent-activity`). As in Orca: each open sesh's Active
   entry and its conversation tab show a spinner while the agent works, a question icon when Claude asks something or
   needs permission, and a done icon when a turn ends, until the owner looks at that sesh.
   - Decided: sesh's per-sesh hook file reports turns, tools, notifications and stops. Esc and Ctrl+C typed into the
     conversation count as an interrupt, as Claude Code reports none. Since `list-sections-alike` every row of an open sesh, in
     any section, shows it. See the change's design.
   - The same event stream feeds rich notifications (P1.5) next.

6. **Every section works like Folders** (2026-11-13, done in `list-sections-alike`). The owner said the pinned folders
   were misunderstood: Active and Pinned should have the same folder and session list as Folders.
   - Pinned: each pin is a folder group, collapsible, listing the folder's seshes and conversations, with New sesh on
     the group. A click on a pin no longer starts a sesh. Order, moving, unpinning and the missing mark stay.
   - Folders: lists every sesh, open ones too. A pinned folder shows there with its pin mark and count, without its
     list, and clicking it goes to the pin.
   - Active: a flat list by default. The button beside the Active title, or the setting "Group the Active section by
     folder", groups it with the same folder groups, each holding that folder's open seshes. Kept across restarts.
   - Every row of an open sesh has its colour stripe, its running or ended mark and its agent activity, and a click
     switches to it. Hidden open seshes stay in Hidden, marked as open.
   - Decided: pins ignore folder-level hiding but leave out entries hidden one by one; a pin and its Folders group share
     the collapsed state; Active groups collapse apart. See the change's design.

7. **The list's sections as panels** (2026-11-13, done in `list-panels`). With many open seshes and pins, Folders was
   squeezed. Active, Pinned and Folders are now panels, like the tool panels of Visual Studio.
   - Each place in the stack has its own height, shared with its neighbour by dragging the bar between them or with the
     arrow keys on it.
   - Panels go together as tabs in any combination: drag a title onto a panel (or a tab to a panel's top or bottom edge
     to stack it again), or right-click a title or tab for Make a tab with the panel above or below, Move out of the
     tabs, Move up, Move down and Reset panel layout.
   - The order, tabs, chosen tab and heights are kept across restarts. Hiding the list shows Active alone.
   - Decided: heights are shares of the list, not pixels; the search stays in Folders, and Pinned says when the search
     narrows it out of sight. No per-panel width. See the change's design.

8. **A question at the end of a turn shows as a question** (2026-11-13, done in `question-at-turn-end`). A turn that
   ends with a plain question, not the question tool, showed the done tick. It now shows the question icon.

9. **Switches look the same everywhere** (2026-11-15, done in `toggle-icons`, without an OpenSpec change because it
   changes only how buttons look). Decided UI rule: a button that does an action shows the action (Show list, Dock,
   Unpin); an on/off switch keeps one icon and lights up when on (Group by folder, Mute).

10. **Paste and drop files into a terminal** (2026-11-15, done in `terminal-paste-files`). Ctrl+V pasted
    no image: on Windows Claude Code pastes an image with Alt+V. Ctrl+V now pastes text, else copied files as their
    paths, else asks Claude to paste the clipboard image. Dropping files on a terminal pastes their paths. Ctrl+V pastes
    during the key press, so dictation tools that put the old clipboard back (Wispr Flow) work. A pasted path is quoted
    so it can never run anything in cmd, PowerShell or bash.

11. **Hidden always in view** (2026-11-15, done in `hidden-at-bottom`). The Hidden section was below all
    the folder groups and easy to forget. It becomes a collapsed header kept at the bottom of the Folders panel;
    expanded, it gets its own scroll area, with a bar to share the height with the folder groups.

12. **The whole list collapses** (2026-11-15, done in `list-collapse`). Like the Web windows panel.

13. **Active newest first** (2026-11-15, done in `active-by-recent`). Open seshes in order of their latest
    message; grouped by folder, the folders by their newest sesh and the seshes in them newest first.

14. **Seshes keep running when sesh closes** (2026-11-15, done in `sesh-host` and `background-seshes`).
    Like Orca's daemon host. Closing or restarting sesh stopped every sesh, and a turn in progress was lost; the owner
    restarts sesh often. A background sesh host owns the terminals and outlives the app, which reattaches on start.
    Then: a close dialog (keep running or stop, remember the choice), a tray icon with the running seshes (activity,
    Open, Stop), Stop all, Quit, and the memory each sesh's terminals use (not its browser windows), orange when large.
    On Linux the tray menu is plainer; on a desktop with no tray the Active panel is the list.

15. **One tab bar for everything in a sesh** (2026-11-15, done in `sesh-tab-bar`). Decided rule: app
    buttons top right (New sesh, Notifications, Settings, Help); sesh buttons on the head bar (Mute, Close, icon only);
    tab buttons on each tab (Float or Dock, close). The tab bar always shows, and web pages are tabs too (a web tab
    brings its browser window forward; it cannot dock). New terminal, Markdown and "Web page or bookmark" (one search
    box that also takes an address) move to a "+" menu at the end of the tabs. The Web windows panel goes.

16. **Background work shows in the list** (2026-11-15, done in `background-work-icon`). When Claude is free
    but helper agents or background commands still run, the row shows a dim, slow spinner with their count. Order of
    icons: question, working, done, background. Hovering it shows a small list like the footer under Claude Code's
    prompt: each helper's name, job and running time or "idle" (tokens if they are cheap to get), and the number of
    background shells.
17. **Keep the PC awake while seshes work** (2026-11-15, done in `keep-awake`).
    The PC slept during unattended work and every sesh stopped. A setting turns keeping awake on or off. Each sesh
    can also be set to keep the PC awake while it works, even when the setting is off. Work counts as Claude working
    and its background work: helper agents and background shells (as in item 16). Only sleep is blocked: the screen can
    still turn off, and closing a laptop lid still sleeps, as Windows decides that. The sesh host does it, so it holds
    while the app is closed.
18. **Folders panel becomes Conversations** (2026-11-15, done in `conversations-panel`). The Folders panel lists conversations, so it is
    named Conversations. Grouping by folder is an on/off switch, the same as in the Active panel (item 9 rule: one icon
    that lights up when on); with grouping off it is one list of conversations.
19. **Pin a single conversation** (2026-11-15, done in `pin-conversation`). Today only folders are pinned. A conversation (a Claude Code
    conversation that can be resumed, not a whole sesh) can be pinned too, and shows in Pinned under its folder.
    Unpinning it when its folder is not pinned also removes the folder from Pinned. When the folder itself is pinned,
    the folder stays, with its usual empty text if nothing else is in it.
20. **Clearer empty-folder text** (2026-11-15, done in `conversations-panel`). An empty folder group says "No conversations in this
    folder." Today, while the search box has text, it says "Nothing in this folder matches the search.", which read as
    wrong to the owner; with a search it says "No conversations in this folder match the search."
21. **One search over the whole list** (2026-11-15, done in `list-search`). Today the
    search box sits in one panel but narrows both Pinned and Folders, which surprised the owner. The box moves to the
    top of the list and searches all three panels: Active, Pinned and Conversations. Each panel shows its number of
    matches, and a panel with none says so. It works the same with panels stacked or shown as tabs. One box was chosen
    over a box per panel: fewer controls, and no text left in a box you cannot see. Pinned keeps no grouping switch:
    a pinned folder is itself the group, so a flat list would have nowhere to show it.
22. **Pin controls in one place** (2026-11-16, done in `pin-controls`). The big pin buttons on folder
    groups were too big and not the same in every panel. Active and Conversations show no pin buttons or pinned marks.
    Right-click on a folder, in any panel, offers Pin folder or Unpin folder, and Open in File Explorer (the file
    manager on Linux). Right-click on a sesh or conversation row offers Pin conversation or Unpin conversation, and Open
    folder in File Explorer. The sesh header has a pin switch for its conversation beside the keep-awake cup (one icon,
    lit when pinned). In Pinned, every folder and conversation has a small pin icon at its left: lit when pinned
    itself, unlit when it shows only because of its folder or one of its conversations; a click pins or unpins it.
    The Pin a folder menu in the Pinned title stays, for folders with no seshes.
23. **Close only sesh's own browser tab** (2026-11-16, done in `close-web-tab`). Closing a web tab closed
    the whole Edge window, with tabs the owner added to it. sesh now reads the window's tab strip through Windows UI
    Automation: one tab closes the window as before; more tabs close only sesh's tab; if its tab cannot be found, the
    window stays open, leaves the sesh, and a notice says why.
24. **Browser pages: the Claude extension for the agent, sesh's own extension for tabs** (2026-11-16, first change done in
    `browser-extension`, with a tab group per sesh). Decided split:
    - **The agent reads or uses a page through the Claude browser extension** (Claude in Chrome, which also works in
      Edge), which Claude Code already has: page text, screenshots, clicks and forms, in the owner's logged-in browser.
      sesh builds no page reading of its own. sesh only tells the agent which page the owner means ("this page"), for
      example its address. Whether the agent may read a page follows a setting, Ask first by default.
    - **sesh's own extension, for Edge and Chrome, does the tab features** the Claude extension cannot give the sesh
      app, as it talks only to Claude Code: real tabs in the sesh tab bar, closing exactly one tab, restoring the page
      each tab was on, one named and coloured tab group per sesh (collapsed when another sesh is shown), and Move to
      sesh on a tab's right-click menu. It sends sesh each tab's address and title, never page contents. It talks to
      sesh through native messaging. Checked 2026-11-16: company policy blocks neither extensions nor native messaging
      (only an install forcelist is set).
    - **First change:** the extension's tab list in the sesh tab bar, exact tab close, and "this page" for the agent.
      Tab groups, Move to sesh and exact restore follow.
25. **Extension: collapse other seshes' groups, and Move to sesh** (2026-11-16, done in `extension-groups`).
    Showing a sesh collapses the other seshes' tab groups in the browser and expands its own. Right-click a tab in the
    browser, Move to sesh, then a sesh: the tab moves into that sesh's group.
26. **Extension: exact restore** (2026-11-16, done in `extension-restore`). After a restart each tab comes back on the page it
    was on, not only the first page it opened. A tab's back and forward history cannot be read or rebuilt by an
    extension, so a restored tab starts with no history, except a tab the browser still lists as recently closed,
    which comes back whole (history included) through the browser's own restore.
27. **Extension: install without developer mode** (idea, 2026-11-16; `npm run extension:zip` makes the upload, done in `extension-linux`; a listing gives a new extension id, which sesh must then also allow). A private Edge Add-ons listing, so Edge stops
    warning about developer mode and updates the extension by itself.
28. **Extension on Linux** (2026-11-16, done in `extension-linux`). The native host is registered on Windows only today.

29. **A tab bar that never scrolls** (2026-11-16, done in `tab-overflow`). Many tabs scrolled the tab bar
    sideways, which the owner found poor. Decided (the owner turned down rows that reorder, as tabs would move under
    the pointer):
    - Tabs shrink as more open, down to a small width (icon and short name).
    - Tabs that still do not fit go into one "N more" button at the end, whose menu lists them with a search box. The
      shown tab always stays in the bar.
    - Tabs of one kind that pile up fold into a chip: web tabs one chip per browser tab group ("Notion (6)"), and
      any other kind (Markdown files, terminals) one chip per kind once there are several of it. The conversation
      tab never folds. A chip opens a menu of its tabs; the shown tab shows beside its chip.
30. **Pages opened while the extension is off** (2026-11-16, bug, done in `group-opens`). The agent's
    later pages opened as plain windows, not in the sesh's tab group: the browser had turned the unpacked extension
    off, likely when Developer mode went off. sesh says so once when a page opens the old way for that reason, logs
    why it fell back, and Settings warns if turning Developer mode off turns the extension off.
31. **This sesh's notifications only** (2026-11-17, done in `notifications-this-sesh`,
    before the quality sweep). A switch at the top of the Notifications panel, "This sesh only" (one icon, lit when
    on), narrows the list and its unread count to the shown sesh; the panel title names that sesh; the choice is
    kept. Chosen over a count beside the sesh's Mute bell, which would crowd the head bar; Mute stays as it is.
32. **Drag pinned folders to reorder them** (2026-11-17, done in `pin-drag`). Pinned folders can
    be dragged already, but the owner did not find it: dragging a pinned folder's row must work from anywhere on its
    header, show a drop line where it will land, and the header shows a drag handle on hover with a tooltip. The
    keyboard way (Alt+Up and Alt+Down) stays. Check that pin-controls did not break dragging.
33. **A quality sweep** (2026-11-16, done in `quality-sweep`). One pass over the whole
    code base after the busy days of changes:
    - **Domains and structure:** are the domains (seshes, conversations, terminals, the sesh host, web windows and the
      extension, bookmarks, notifications, the list, settings) well grouped and separated in folders and modules, with
      clear names and boundaries, so a newcomer finds their way. Move what is in the wrong place; say in a short map
      (in the README or `docs/`) where each domain lives.
    - **Refactoring and code quality:** repeated code, files that grew too big, dead code, comments that no longer
      match.
    - **Test speed:** without checking less; deleting or skipping a test needs the owner's yes.
    - **A much shorter README:** what sesh is, how to install and run it, and where to read more; details move to
      `docs/`. No mention of the Exo tools.
34. **Links that warn and then do not open** (2026-11-17, bug, done in `terminal-links`). In the support sesh, some
    links showed a warning before opening, and then often did not open. These were links the agent shows as other
    text; they went through the terminal's own handler instead of sesh's. Now every web link opens the same way on
    Ctrl+click, with no warning, and its tooltip names the address.
35. **Win+V pastes nothing** (2026-11-17, bug, done in `clipboard-history-paste`). Choosing an item from the
    Windows clipboard history did not paste it into a sesh terminal. The clipboard history presses Ctrl+V for the user,
    and that key press can come with no key code, so sesh did not take it as a paste. Ctrl+V and Ctrl+C with no key
    code are now known by their virtual key. The cause is inferred; the owner checks it by hand.
36. **Open a file tab's file in File Explorer** (2026-11-17, done in `show-file-in-folder`). A file shown as a tab,
    such as a Markdown file, has a button that opens File Explorer with the file selected. Files linked from a Markdown
    file, but not open as a tab, are not covered.
37. **Easy install for a teammate** (2026-11-30, done in `easy-install`). The README now says how to install sesh
    for daily use on Windows: `npm run install:windows` checks Node.js and Claude Code, installs, builds and adds sesh
    to the Start menu. It also says how to add the browser extension and how to update.
38. **The agent suggests bookmarks** (2026-12-02, done in `agent-suggests-bookmark`). Asked to add a staging portal
    page to the bookmarks, the agent could not. Now `sesh-open --suggest-bookmark "<name>" <address>` shows the
    bookmark in the sesh's offer bar; the owner reviews and saves it in the bookmark form, or says no. The agent still
    cannot save, change or delete a bookmark, and a name already in use or an address with a token is refused.
39. **Resume a conversation after quitting it** (2026-12-04, done in `resume-ended-conversation`). Quitting Claude
    Code in a sesh, for example to restart it for an update, left only Close sesh. The ended note now has Resume, which
    starts the same conversation again in place and keeps the sesh's other terminals and files. A floating window and a
    sesh restored with an ended conversation offer it too.
40. **Install from GitHub releases** (2026-12-05, done in `github-releases`). Installing meant cloning and building.
    GitHub Actions now check every push to main on Windows and Linux, and publish a release with a Windows installer,
    a Linux AppImage and the browser extension zip. The end-to-end tests run nightly when main changed. Branch
    protection needs a paid plan, so feature branches stay a convention.
41. **A same-size save could be missed** (2026-12-05, a fix without an OpenSpec change, as the spec already asks for
    it). A Markdown tab missed a save that kept the size and landed within the same moment, such as an editor renaming a
    new file over the old one. GitHub's test machines showed it. sesh now also tells the files apart by identity and time of change, and a change of a file's attributes alone
    reloads no pictures.
42. **Tests failed on GitHub's machines, packaged or not** (2026-12-05, fixed in `short-path-profile`). Three causes,
    none in the package itself:
    - On Windows, sesh warned that its data was outside the user profile, because the test folders use a short name
      (`RUNNER~1`) and the profile a long one. The warning covered the buttons, so clicks waited. sesh now compares the
      full names. The same warning could show for a user whose temp or data path has short names.
    - On Linux, the host and its agents keep extra channels Playwright opens to sesh, so Playwright's close event waits
      for them. The tests now wait for sesh's own process to end, and end it at once on Linux as on Windows.
    - The fake agent gave up when a hook ended before reading its input. It now accepts that, as Claude Code does.

43. **The rest of the end-to-end suite on GitHub** (2026-12-06, fixed in `e2e-on-github`). The tests started sesh again
    before the old one let go of its data folder on Windows; named File Explorer on Linux, where sesh says the file
    manager; and the runners had no window manager (Linux) and a 1024 by 768 screen (Windows). The Settings tooltip for
    the extension's folder named File Explorer on Linux too. Left: `browser-extension.spec.ts` "after the browser and
    sesh restart" failed 2 times in about 170 runs on GitHub's Windows machine, early in a busy run, and never when
    looked for. On GitHub a failed test now runs once more and is reported as flaky.

44. **Test debts** (2026-12-06, paid in `test-pack-optimisation`, 2026-12-18; tests and one timing, no OpenSpec change).
    `native-host.test.ts` waited a fixed second so the test host had read two frames before sesh listened. It now
    writes a frame too long for the pipe to hold, which is written in full only once the host has read what came
    before it, and it sees that the early report was dropped from every report sesh got, not from a 300 ms wait.
    `sesh-terminals.spec.ts` "closes an idle terminal at once" took 11 to 13 s and now takes 8 s: its three shells
    start at once, and the idle one is closed last, when it is the only terminal left. `restore.spec.ts` "an ended
    conversation stays ended" took 10 to 12 s and now takes 8 s: its shells start while the second sesh starts and
    ends. The same pass looked at the whole pack. Two full runs in the sandbox took 181 s and 189 s, from 213 s, with
    no test over 10 s:
    - Most of a test's time is starting sesh, starting a sesh and starting shells. A sesh takes about a second to
      start: half a second until the agent's process runs, then its two SessionStart hooks, each a Git Bash. Windows
      PowerShell takes 2 to 4 s to show its prompt in the sandbox.
    - The harness waited for the main window by asking each window for the list every 100 ms. It now waits inside the
      window, which halved that wait.
    - The tests' agent home had no `projects` and no `sessions` folder, so sesh found the first title or name only on
      its next 5 s check. The harness now makes both first, as on a PC where the agent has run. Two tests still start
      without them: "names the Active entry after the conversation title once there is one" and "a name the user
      gives before the first message".
    - The fake agent runs its two start hooks at once, as Claude Code runs the hooks of one event, and takes its own
      long commands in one piece from the harness.
    - "opens terminals in the sesh folder" types into the first terminal while its shell starts, so the second shell
      starts meanwhile. "a request for a sesh that is not shown" waited 2 s in the agent's command; the command now
      waits for a file the test writes once the other sesh is shown.
    - Copied helpers went into `e2e/harness.ts`: `finishTurn` and `toasts`, a second copy of `agentRuns`, and the
      shell start time.

    - A redraw after a reconnect could be lost (fixed here, in sesh). `sesh-host.spec.ts` "a sesh keeps running while
      sesh is closed" failed now and then, 4 times in 48 under load. After a reconnect sesh makes the agent draw again
      with two resizes, 100 ms apart. On a busy PC they reached the agent between 26 and 145 ms apart, and Windows
      tells a program its size about every 33 ms, so two changes closer than that looked like none and the agent did
      not draw again. The gap is now 250 ms. Under the same load the test then passed 239 times in 240; what the one
      failure said was not kept, and the test now shows the sizes the agent saw when it fails.

    Left:
    - `terminal-paste.spec.ts` "a dictation tool that sends Ctrl+V" failed once in a full run and not in 52 runs under
      load, so its cause is not proven. Two ways it could fail are closed: the fake agent now joins a paste that
      reaches it in pieces, and the test waits for the old clipboard to be back before the next dictation.
    - `active-seshes.spec.ts` "closing sesh and stopping the seshes stops them" takes 7 to 9 s in some full runs,
      from 4 s: see entry 55.
    - With 6 tests at a time in place of 4, a full run took 166 s, but each test ran about a sixth slower and 4 went
      over 10 s. Not done: the sandbox shares the PC's processor.

46. **Version 1** (2026-12-06, done in `version-1`; a version number only, so no OpenSpec change). The owner finds sesh
    stable. Releases are now numbered `1.0.<commits on main>`; the first two numbers come from `package.json`.

47. **A license** (2026-12-06, done in `license`; no behaviour, so no OpenSpec change). sesh had none, so nothing said
    what people with access may do with it. The owner chose the MIT license.

48. **The agent says it waits for work elsewhere** (2026-12-06, done in `agent-waits`). The agent ended its turn to wait for a
    run on GitHub; to sesh the conversation looked finished, so keep-awake let the PC sleep and the work stood still.
    The agent can now tell sesh that it waits for something outside this PC, with what for and how long (its own guess
    with room to spare). sesh counts that as work for keep-awake until the time is up or the agent says it is over, no
    longer than a setting allows (2 hours unless changed), and shows it with the sesh's background work.

49. **Background code in Claude Code's Code Mode did not count as background work** (2026-12-08, done in
    `background-code-counts` on 2026-12-18; decided from the code, not run against Claude Code). In Code Mode the
    agent writes code that makes many tool calls in one step; the code runs under a tool named `REPL`. A test in a
    sesh showed that sesh gets every tool call under its usual name, helpers with their start and end, and background
    commands. Code left running when a turn ends is in the turn's list of background tasks as a `shell` with a
    description and no `command`. sesh counted shells no higher than the shell programs still running under the
    conversation, and this code runs inside the agent, so it counted as none: the background icon did not show it,
    and keep-awake could let the PC sleep. Now a listed `shell` that has no `command` counts as another background
    task, shown with its description, until a finished turn no longer lists it. Left open: Code Mode is experimental
    and the list's format may change; if a background command were ever listed with no `command`, it would stay
    counted until the next finished turn. Related: tool calls the code makes after the turn ended show the sesh as
    working until the next turn ends, which was right in the test, as the agent took a new turn when the code
    finished.

50. **Do not disturb** (2026-12-18, done in `do-not-disturb`). The owner shares their screen in meetings, and an
    agent's reply showed a desktop notification or a page came to the front. Wanted: one click for all seshes with a
    timer, the same per sesh, and one list of what arrived when it ends.
    - Decided: Do not disturb replaces quiet mode and mute, which carry over as "until I turn it off". The list when
      it ends is the unread part of the notification history since it began, so there is no second store; a page or
      file opened in the background gets a history entry of its own.
    - Background opens: through the browser extension the tab is not selected, and a new window is minimised. Without
      the extension on Windows the browser shows the new window first and sesh minimises it at once, so it is in view
      for a moment. Where sesh cannot keep a page back at all (pages set to open outside sesh, or Linux without the
      extension), the page waits as a question in its sesh instead of opening.
    - Not done: a schedule, turning it on when a screen share starts, and following Windows' own Do not disturb.

51. **Split view: several seshes side by side** (2026-12-18, P2, done in `split-view`). The owner wants to see several
    seshes at once: drag a sesh from Active onto the window to split it, 2 to 6 panes, resize the panes, drag one over
    another to swap them, a button to switch between all columns and a tiled form with the last panes across the
    bottom, and the whole split popped out to a window on another screen.
    - Done in `split-view`: the split in sesh's main window. Made by a drop from Active on the left, right or bottom
      of the shown sesh, on a pane of the shown split to add to it, on another sesh in Active, or from the right-click
      menu. Two layouts: columns, and tiled in two rows (3 panes: two over one; 5: three over two; 6: three over
      three). Six panes at most. Bars to resize, double-click for equal. Swap by dragging a pane's header. One pane
      has the keyboard, and the bar at the top of the window acts on it. Splits come back after a restart.
    - Decided there: the web windows of every sesh in the shown split stay in view, and every sesh in it counts as
      looked at. A split set to columns shows tiled while the window is too narrow.
    - One pane can be maximised for a while and the rest shown again as they were (Maximise, Show all).
    - A split is a group in Active: its seshes next to each other, joined by a line at their side. A sesh is dragged
      into a group, from group to group, or out of one there. Active still has no reordering by hand; a group sorts
      by its most recent sesh.
    - Done in `split-view-float`: a split floats in a window of its own and docks back, several can float at once,
      each window's place comes back after a restart, and a sesh dragged from Active can be dropped on a floating
      split.
    - Later, if wanted: a fourth pane, two by two.
52. **A Pages panel: the pages the owner uses, learned from the browser** (2026-12-18; step 1 done in `pages-panel`,
    step 2 to do). The
    owner has 4 bookmarks and still searches in the browser: the search box is hidden in a sesh's "+" menu, and a
    page must be saved before sesh knows it. Wanted: sesh learns the pages from what the owner visits, as a
    browser's address bar does, but shown as a list to pick from.
    - A "Bookmarks" button in the top bar, with a shortcut, opens a panel with a search box at the top. It closes on
      a click outside it or Esc. The list search stays a filter for seshes.
    - Grouped by site: one row for each site, most used first, and under it the pages of that site visited often or
      lately. From the history of the browser sesh opens pages in (all browsing there, not only pages sesh opened),
      with the bookmarks and the favourites.
    - One search over everything, by name and by address, best match first.
    - A pin keeps a site or a page at the top, so a regular page needs no bookmark. A bookmark is for a smart
      address with blanks.
    - With no sesh shown, a page opens in the browser, outside sesh.
    - Privacy: the history is read on this computer and never changed or sent; an address that looks like it holds
      a secret is not shown; a setting turns the history part off; the agent sees the history only when the owner
      allows it in Settings (off at first).
    - The hard part, agreed with the owner: the history is noisy (sign-in pages, redirects, search results), so it
      needs filtering, and one score must weigh "often" against "lately".
    - Step 1: the panel with sites, pages, search and pin, used for some days. Step 2: patterns found in the
      history offered as smart addresses with a blank (many pages that differ only by a number), tuned on what step
      1 showed.
    - Not wanted: reading other browsers than the one sesh opens pages in.
    - Proven: the history is read while the browser runs, from a copy of its file, with the database Node ships.
      On profiles of 61 MB and up to 14,000 addresses a read took about 0.2 s. No new dependency.
    - Step 1 as built: Ctrl+Shift+P; the existing search box stays for smart addresses; a smart address is not
      opened with no sesh shown; the history part is on at first. The filter and the score are general rules, to be
      tuned on real use.
53. **Only real work is counted as background work** (2026-12-18, done in `background-count-real-work`). A helper
    the agent named showed as working while it waited for work, and a watch on a page counted for days. Both are
    listed ("idle", "watching") and no longer counted, so neither keeps the PC awake.
54. **The repo is public** (2026-12-18; no behaviour, so no OpenSpec change). Security and contribution pages, a pull
    request template, commits under a no-reply address, and the owner's working notes and review pictures kept out
    of the repo.
55. **The old host stays for about 5 s after Stop them** (2026-12-18, fixed in `host-ends-at-once`; no OpenSpec
    change, as nothing a user is promised changes). When the owner closed sesh and chose Stop them, or quit from the
    tray, the host said it had stopped, but about every second time its process stayed for 5 s and held its folder.
    Cause: on Windows the host is an Electron app, and Electron's exit failed while a terminal the host ran was still
    open (the host ends the agents' processes itself and leaves the terminals, as closing each takes 2 s). Windows
    then kept the process to report the failure, which also left an error in the Windows event log each time. Not
    seen by the owner: a sesh started in those seconds got a new host. The host now ends its own process at once on
    Windows, after its own tidying up. In the sandbox it stayed 5 times in 10 before and 0 times in 16 after, and
    `active-seshes.spec.ts` "closing sesh and stopping the seshes stops them" now checks that the process is gone.

57. **What's new: the release notes inside sesh** (2026-12-18, done in `whats-new`). The owner
    wants the release notes, which are pages of pictures in the repo, shown in sesh: a dialog opened from Help with
    the features by release at the left and the chosen feature's page at the right, Previous and Next, and a dot on
    Help after an update.
    - Decided: the notes are loaded from the public repo by the main process when the dialog opens, checked (only
      the notes' own pages and PNG pictures, with size limits), and kept as a copy so the dialog opens with no
      connection. sesh never shows a note of a release newer than the installed one.
    - Decided: an index file for programs, `docs/release-notes/index.json`, beside the index page for people, kept
      the same by a unit test.
    - Nothing opens or notifies by itself; the dot is the only sign.

56. **Two unit tests failed now and then on GitHub and held back releases** (2026-12-18, fixed in
    `unit-tests-steady-on-github`; no OpenSpec change, as nothing a user is promised changes). Both showed a small
    weakness in sesh, fixed there and not in the tests.
    - `launch.test.ts` "prints the instructions file" failed with EPIPE on Linux. The hook that gives the agent sesh's
      instructions did not read its own input, so the agent could still be writing it when the hook had gone. Claude
      Code accepts that, but every other hook reads its input to the end for this reason. This hook now does too, and
      the test gives it more input than a pipe holds, so it fails for sure when the hook does not read.
    - `markdown-files.test.ts` "reads an open tab and follows changes to its file" timed out on Windows. sesh takes a
      Markdown file as unchanged when its size and its times are as before. A file written twice within one step of
      the system's clock (about 16 ms on Windows), to the same size, has the same times after both, so the second
      text was never shown: 212 times in 2000 on the owner's PC when measured directly. sesh now reads a file again
      at each look for 2 s after its last change, whatever its times say.

58. **Release notes carry a type** (owner's words, 2026-12-18: "The release log should include the type at the start
    in the list e.g Fix, Feature, Improvement"; done in `release-note-types`). Every entry of the release notes is a
    Feature, an Improvement or a Fix, and What's new shows that as a label at the start of the entry and beside the
    note's title. Fixes are listed too, each with a short note and a picture only when there is something to see;
    the fixes of 1.0.26, 1.0.33, 1.0.36, 1.0.37 and 1.0.38 got theirs. An entry with no type or an unknown one is
    left out, and a test fails before that ships. A change with nothing for a user still has no note.

59. **Two tests failed in the nightly run on Linux** (2026-12-19, fixed in `nightly-linux-steady`; tests and their
    run only, so no OpenSpec change and no release note). The run of 2026-12-19 was the first on Linux since
    2026-12-15, and the first there with two tests at a time.
    - `active-seshes.spec.ts` "a message moves its sesh to the top, but not while the pointer is over the Active
      section": the screen's own pointer starts in the middle of the screen, on the tests' windows. When a window of
      another test opens or closes there, the system moves the pointer for the test's window too, off the Active
      section, and the order was no longer held. sesh was right; the test's set-up was not. Shown on Windows by
      leaving the sandbox's pointer in the middle of the screen: 7 failures in 16. The nightly run on Linux now rests
      the pointer in a corner, as the sandbox does, and the test says so when the pointer was moved from outside.
    - `split-view-float.spec.ts` "two splits float at once": the click that takes the last but one sesh out of a
      floating split closes that window, as it should, and on Linux the window was gone before the click reported
      back. The test now takes that as no fault, here and for Dock back, and goes on to check that the window closed.

60. **Tests on Linux shared one pointer, and the host could stay after Stop them** (2026-12-19, fixed in
    `nightly-linux-pointer-per-worker`; no OpenSpec change. Not run on Linux yet: the next nightly run shows it).
    - On Linux the nightly run had every test's windows on one screen. A screen has one pointer and one keyboard, so
      with two tests at a time a mouse drag in one test was broken by the mouse moves of the other
      (`split-view.spec.ts` "the panes are resized by the bar", `list-panels.spec.ts` "dragging a title onto a
      panel"). The run now starts four screens, each with its window manager and its pointer in a corner, and the
      harness gives each worker one. Only the tests were affected: a user has one pointer.
    - `active-seshes.spec.ts` "closing sesh and stopping the seshes stops them" failed twice on Linux: 2 s after
      Stop them the host's process still ran. Nothing ended it, and every later test of that run took longer (the
      run took 8.2 minutes, from 4.1), which fits a host left running beside them. On Windows Electron's exit fails
      after the host ran terminals (entry 55); on Linux it seems not to end. The host now ends its own process at
      once on every system, and the test ends a host that stayed, so one failure cannot slow the rest of a run.
      Not proven: how long the host stayed, and that it was what slowed the run. A user on Linux could have had
      the background process stay after Stop them or Quit from the tray. The nightly run of 2026-12-19 on the
      merged change showed the fix on Linux, and the release note is under 1.0.44.
    - Left: that Linux run took 5.4 minutes, against 4.1 before. Not looked into. Four screens are started for two
      workers, which may be part of it.
61. **The tabs of the list's panels can be put in order** (owner's words, 2026-12-19: "I can't drag one to the left
    (to put it before) or to the right (to put it after) one of the other stacked items"; done in
    `list-panel-tab-order`). A tab dropped on the left or right half of another tab lands before or after it, with
    a line that marks the place. A panel from another place joins at that position. The panel menu has Move left and
    Move right for a tab.

## Ideas, not planned yet

- **A slower close test** (2026-11-17). `active-seshes.spec.ts` "closing sesh and stopping the seshes" went from 3.5 s
  to about 7 to 8 s in several recent full runs of changes that do not touch it. Find out why (maybe since
  `clickToQuit`), as its own change or in the quality sweep.
- **The background spinner counted finished helpers** (bug, 2026-11-16). The lead sesh showed 6 helpers running when
  only 1 worked: the other 5 had finished and sat idle, still listed as teammates. Idle helpers should show as idle
  in the list and not count. Check which hook (TeammateIdle, SubagentStop) a finished in-process helper sends.
- **Redraw a conversation after reconnecting to the host** (bug, 2026-11-16, done in `redraw-after-reconnect`: the first view after the app went away narrows the terminal by one column and back). After the app restarted and took its
  seshes back from the host, Claude Code's screen in this sesh was drawn out of place: the prompt line showed at the top
  and only appeared after Enter. sesh could make the program redraw once it reattaches, for example by sending the
  terminal size again (a resize), as Ctrl+L does by hand.
- **The sandbox runner closes a sandbox nobody owns** (done in `sandbox-orphan`, 2026-11-16). When Claude Code stops a waiting runner for low memory, its
  sandbox stays open, and every later run waits on it for ever (2026-11-16, the owner had to close it by hand). A
  runner that holds the lock knows no other run owns an open sandbox, so it can close it and go on.
- **A steady close-and-keep test** (done in `conversations-panel`, 2026-11-16: the clicks that quit sesh wait on the close event). `active-seshes.spec.ts:270` (closing sesh with two running conversations asks
  once; keeping them leaves them running) sometimes fails with "Target page, context or browser has been closed" on
  the keep-running click, in changes that do not touch it. Find the race in the close flow and fix it.
- **Steady window-size tests** (done in `steady-window-tests`, 2026-11-16: windows are placed again less the rounding error). `restore.spec.ts:98` and `:285` sometimes see a floating window 1 px off (642 against
  641) in the sandbox, and fail changes that do not touch floating windows. Find where the size rounds, and fix it
  rather than allow more pixels.
- **A faster floating test** (done in `faster-floating-test`, 2026-11-16: 21.5 s to 3.7 s, the same 300 wheel steps sent in the page in one call). `floating.spec.ts:177` (the whole history scrolls back after floating and docking) takes
  21.5 s, twice any other end-to-end test. It is the next one to speed up.
- **The agent can see the page you are looking at,** so "this ticket" or "this PR" means something to it.
- **A sesh extension for Edge** (now item 24, with the Claude extension for page reading). Extensions do not trip bot checks (password managers are extensions), and an
  extension sees every tab. It would let sesh:
  - know the current page of every tab, so restore brings back where you were, not just the first page (decided
    2026-11-12: this waits for the extension; relying on Edge's own "restore previous session" brings back every window
    everywhere, which is too much)
  - list every tab, not just every window, in the sesh's web windows panel, and switch straight to a tab
  - use Edge's named, coloured tab groups, for example one group per sesh, created and collapsed as you switch
  - move a tab to another sesh from its right-click menu
  - give the agent the page you are looking at (the item above)
  It would talk to sesh through Edge's native messaging. Check first whether company policy allows the extension
  (`edge://policy`, `ExtensionInstallAllowlist` / `ExtensionInstallBlocklist`); if not, a private Edge Add-ons listing.
- **Docked Edge windows** (decide after trying P1): an embedded window cannot use your Edge profile (Edge's sign-ins and device proof only work
  in Edge). Instead, sesh keeps a real Edge window glued over a panel of its own window: it follows sesh's moves and
  resizes and hides when you switch sesh. It looks embedded but keeps every login and password manager. Builds on the
  window control proved in P0. Try this first; drop it if it feels hacky or glitchy in use.
- **Company sign-in in embedded windows:** Windows offers apps the same device proof Edge sends (Chrome uses it, and
  Microsoft's WebView2 has a "sign in with the Windows account" switch for it). sesh could do the same for Microsoft
  sign-ins in its own windows, so company Microsoft sites sign in by themselves. It would not share Edge's other
  logins, and password managers would still be missing. The fallback if docked Edge windows disappoint. Sign-ins in
  embedded windows live in one profile shared by every sesh (sign in once, sticky everywhere), separate from Edge and
  Chrome; a sesh could opt into its own profile to keep another account apart. A password manager's web vault works
  there, its autofill extension does not.
- **Agent-aware bookmarks (design ideas in `docs/bookmarks-design.md`; build order steps 1 to 4 done in `bookmarks`,
  step 5, suggestions from pages opened often, done in `bookmark-suggestions`):** a modern favourites list for the tools used every day (Deskly,
  Azure DevOps boards and pipelines, Notion pages, Miro boards, internal apps). Rough shape:
  - one click, or a quick search box, opens a bookmark in the shown sesh's Edge windows
  - bookmarks with blanks, such as "Deskly ticket {id}" or "ADO work item {id}", filled in when opened
  - the agent can open them by name ("open the release dashboard") and fill the blanks from the conversation
  - the agent can suggest saving a page it opened or the user visits often
  - bookmarks can belong to a folder (support, a repo, the vault), so a sesh there sees the relevant ones first
  - optional import from Edge favourites
- **Session templates:** Support, Second brain, Research, Release, each with a starting folder, starting prompt and the
  windows it usually needs.
- **Seshes switched from the list, tabs inside a sesh** (owner's idea, 2026-11-10, after trying Orca): the open seshes
  sit in an "Active" section at the top of the session list, and you switch sesh there instead of with the tabs along
  the top. The tabs along the top then belong to the shown sesh only: its conversation, its other terminals and,
  later, its tools. The left side picks the sesh; the top tabs pick what you see inside it. The Active section is done
  (change `active-seshes`, merged 2026-11-10); terminal tabs inside a sesh are done too (change
  `sesh-terminals`, merged 2026-11-12); tool tabs follow later.
- **Split panes:** in the terminal.
- **A small session overview:** which tools and windows are open and which need you (also on Exo's wish list).
- **Tool state outlives a session:** a new session picks up open work (also on Exo's wish list).
- **Show and join sessions started outside sesh:** from a plain terminal.
- **Sessions keep running after sesh closes,** so the phone can carry on (done in `sesh-host` and `background-seshes`).
- **Other agents** besides Claude Code.
- **macOS build and signing.**

## Decided

- **A sesh is a session in sesh: one task.** It holds the agent conversation at its heart (usually exactly one) plus
  its windows, tools, other terminals, folder, title and notes. If the conversation is cleared or replaced, the sesh and
  its windows stay, and the new conversation joins it. Starting a sesh starts its conversation, so in everyday use a
  sesh and its conversation feel like one thing. Words: a **sesh** is sesh's unit, a **conversation** is the Claude
  session inside it.
- Work that moves to a new task (a support case that leads to a fix in a repo) is a second sesh, linked to the first,
  not a second conversation in the same sesh.
- Exo tools keep their state per Claude conversation. Because a sesh normally has one conversation, an Exo tool's work
  and the sesh line up. When a sesh gets a new conversation, the Exo tools' "bring in work from an earlier session"
  covers it today. Later, sesh could tell its conversations which sesh they belong to, so Exo could keep work per sesh.
- The session is the main thing in sesh. Folders are where sessions run. Git is an action.
- sesh does not build its own phone app. It uses the Claude app through Remote Control.
- Specs are requirements, free of technology. Technology choices live in each change's design.
- Planned stack: Electron, TypeScript and React. See `openspec/config.yaml`.
