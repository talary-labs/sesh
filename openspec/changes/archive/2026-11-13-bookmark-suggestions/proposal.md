## Why

Smart addresses save the most time on the pages the owner opens over and over, but nobody stops to write one while
working a queue of tickets. sesh sees every page opened in a sesh, by the owner and by the agent, so it can notice the
pattern and offer the bookmark at the moment it would help.

## What Changes

- When pages with the same site and the same path shape (the same address apart from the parts that change, such as a
  ticket number) are opened three times in one day, sesh offers "Save as a smart address?" in the sesh where the third
  one opened.
- Accepting opens the usual bookmark form, already filled in, with the parts that differed between the pages turned
  into blanks. The owner names it and saves it, or cancels.
- When the very same page is opened three times, the offer is a plain bookmark instead.
- "Not now" hides the offer for the rest of the day. "Don't suggest this again" stops it for that shape for good.
- No offer for pages a bookmark already covers, pages opened from a bookmark, or addresses that carry a secret.
- A setting, "Suggest bookmarks", turns the offers off. It is on by default.
- The agent never saves a bookmark, and is not asked. Only the owner sees and answers the offer.

## Capabilities

### New Capabilities

- `bookmark-suggestions`: noticing pages opened repeatedly in a day and offering to save them as a smart address or
  bookmark, under the owner's control.

### Modified Capabilities

None.

## Out of scope

- Suggestions based on more than one day, or on pages opened outside sesh.
- Learning from pages the browser's own history holds.
- The agent proposing bookmarks in the conversation (it can already tell the owner a bookmark would help).
- Recognising a pasted address as an existing smart address.

## Impact

The sesh view (a new offer bar beside the Ask first requests), the bookmark form, Settings, and the places sesh opens
pages.
