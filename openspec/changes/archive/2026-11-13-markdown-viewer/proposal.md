## Why

The agent in a sesh writes a lot of Markdown: plans, notes, reports, READMEs. Today the owner reads them as raw text in
the conversation, or opens them in another program that belongs to no sesh. They want to read a Markdown file properly
formatted, beside the conversation, inside the sesh it belongs to, and see it update as the agent edits it. The agent
can already open web pages in its sesh; it should be able to show a Markdown file the same way.

## What Changes

- A sesh can show a Markdown file as a tab, beside its conversation and terminals. A "Markdown" button in the sesh
  header picks a file, starting in the sesh's folder, and opens it as a new tab.
- The tab shows the file formatted (headings, lists, tables, code, links, images) and updates by itself when the file
  changes on disk. A file that is deleted or moved says so, and shows again when it comes back.
- A Markdown tab can float in a window of its own and dock back, like a terminal tab.
- Markdown tabs come back after sesh restarts, like terminal tabs.
- The agent in a sesh, and tools started from it, can open a Markdown file in the sesh's viewer, the same way they open
  a web page. A file already open in the sesh is brought forward instead of opened twice.
- A new setting, "Markdown files the agent opens", with three choices: "Always open in sesh" (the default), "Ask first"
  and "Never open in sesh" (the file opens the normal way, in the program the computer uses for Markdown files).
- Each conversation is told it can do this.
- A Markdown file is treated as untrusted: nothing in it can run, its web links open as the sesh's web pages, and it
  can show pictures only from its own folder or the sesh's folder.

## Capabilities

### New Capabilities

- `sesh-markdown`: Markdown files shown as tabs of a sesh: opening, formatting, live updates, floating and closing,
  and what a file is allowed to show and do.
- `agent-opens-markdown`: the agent in a sesh, and tools started from it, open Markdown files in the sesh's viewer,
  governed by the "Markdown files the agent opens" setting.

### Modified Capabilities

- `sesh-restore`: Markdown tabs come back after a restart, like terminal tabs.
- `sesh-terminals`: the tab row also shows when a sesh has only Markdown tabs.

## Out of scope

- Editing a Markdown file in sesh. The viewer only shows it.
- Other kinds of file (plain text, PDF, pictures on their own).
- Diagrams drawn from text, maths formulas, and colouring code by language.
- Markdown that embeds its own web content (raw HTML) is not drawn; it shows as text.
- Pictures from the web inside a Markdown file.
- A per-sesh choice. The setting applies to every sesh.

## Impact

The sesh header, a sesh's tabs, floating windows, restoring after a restart, sesh's settings, the way the agent asks
sesh to open things, and what each conversation is told at its start.
