## Context

`sesh-open` sends requests to sesh over a pipe, one kind per request. sesh's own bookmark offers (`bookmark-suggestions`)
are held in main, one per sesh, and shown in a bar; saving opens the bookmark form filled with a draft, and nothing is
saved until the owner saves the form.

## Decisions

- **`sesh-open --suggest-bookmark "<name>" <address>`** sends a new request kind, `suggest-bookmark`, with the name as
  the target and the address as its one argument. Blanks are written in the address as `{name}`, as in the form.
- **The offer reuses the bookmark offer bar.** `BookmarkSuggestions.offerFromAgent` holds an offer with `from: 'agent'`,
  the name and the draft. One offer per sesh stays the rule: a newer offer takes the older one's place. The bar names
  the agent, the bookmark and its address, and offers "Review and save..." and "No". "Don't suggest this again" is not
  offered, as there is no kind of page to decline.
- **Checked as a bookmark is.** `checkBookmark` refuses a missing or overlong name, an address that is not a web address,
  and an address that carries what looks like a token. An address an existing bookmark for the sesh already opens is
  refused too, naming that bookmark, and so is the name of an existing bookmark: saving it could otherwise hide a
  folder's bookmark of that name everywhere.
- **Shown even with "Suggest bookmarks" off.** That setting is about sesh noticing repeated pages; an agent suggestion
  comes from the owner's own conversation.
- **The agent learns only that the offer is waiting.** It is not told whether the owner saved it.

## Risks / Trade-offs

- A page the agent reads could make it suggest a bookmark. The owner sees the full address in the bar and in the form
  and must save it themselves, so the bookmark is never changed silently.
