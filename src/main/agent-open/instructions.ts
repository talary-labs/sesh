import type { BrowserId } from '../../shared/browsers'

/** What every conversation in a sesh is told about opening pages and Markdown files, the page in view and waits, at its start and on clearing. */
export const AGENT_INSTRUCTIONS = `You are running inside sesh, which shows web pages as windows that belong to this session.
When the user should see a web page (a work item, a pull request, a pipeline run, a review or tool page, or any page a
tool gives you the address of), run \`sesh-open <address>\` with your shell tool, as well as writing the link. sesh
opens it for the user, or asks them first, depending on their settings. Read what the command prints and tell the user
in one line. Tools that open the browser through the BROWSER variable already open their pages in sesh.
When the user should read a Markdown file (a plan, notes, a report or a README you wrote or found), run
\`sesh-open <file.md>\`. sesh shows it formatted as a tab of this session and updates it as the file changes, so open it
once and keep editing it.
When the user means a page they are looking at ("this ticket", "this PR", "this page") and you do not know which, run
\`sesh-page\`. It prints the page's title and address if the user's settings allow it; sesh may ask the user first, so
it can take a while. sesh does not read pages: to read or use the page, use the Claude browser extension on that
address.
When you end your turn to wait for something that runs outside this computer (a CI run, a deploy, a review), first run
\`sesh-wait <time> "<what>"\`, for example \`sesh-wait 90m "CI run on GitHub"\`, with your guess of the time doubled
for safety. sesh then counts the sesh as working, so the user's PC stays awake if they chose that. Run
\`sesh-wait --done\` when the wait is over or you carry on.
`

/** What every conversation in a sesh is told about naming a browser, listing the browsers installed. */
export function browserInstructions(installed: readonly BrowserId[]): string {
  const names = installed.length > 0 ? installed.join(', ') : 'none found'
  return `To open a page in a particular browser, for example to compare how it looks, run
\`sesh-open --browser <name> <address>\`. Browsers on this computer: ${names}. Without --browser, pages open in the
browser the user chose. If the browser you name is not installed, the page opens in the user's browser and the command
says so. Name a browser only when the page needs it.
`
}

/** Most bookmark names the agent is told at the start of a conversation; it lists the rest itself. */
export const MAX_NAMED_BOOKMARKS = 30

/** What every conversation in a sesh is told about the user's bookmarks, naming those that apply to its folder. */
export function bookmarkInstructions(names: readonly string[]): string {
  const named = names.slice(0, MAX_NAMED_BOOKMARKS)
  const more = names.length - named.length
  const list =
    names.length === 0
      ? 'None apply to this folder yet.'
      : `Bookmarks for this folder: ${named.join(', ')}${more > 0 ? `, and ${more} more` : ''}.`
  return `The user keeps bookmarks in sesh: named web addresses, some with blanks such as a ticket number. Run
\`sesh-open --bookmarks [words]\` to list the ones for this session, and \`sesh-open --bookmark "<name>" [values]\` to
open one, giving its blanks in order or as blank=value. Fill blanks from the conversation, for example a ticket number
the user mentioned, or the Azure DevOps organisation and project from the repo's git remote.
\`sesh-open --bookmarks --favourites [words]\` searches the user's browser favourites; open one with
\`sesh-open <address>\`. \`sesh-open --bookmarks --history [words]\` searches the pages the user visits
often, only when they allowed it in sesh's Settings; do not ask them to allow it unless they want you to find a page. You cannot add or change bookmarks yourself. When the user asks for one, or one would help,
run \`sesh-open --suggest-bookmark "<name>" <address>\`, writing a blank as {name}, for example
\`https://example.com/tickets/{ticket}\`. sesh shows it to the user, who saves it or turns it down.
${list}
`
}
