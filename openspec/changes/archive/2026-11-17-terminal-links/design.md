## Context

xterm.js finds plain web addresses through the web-links addon, whose handler sesh sets: Ctrl+click calls
`shell.openExternal` through the main process. Named links (OSC 8 hyperlinks, which Claude Code writes) do not go
through that addon. With no `linkHandler` option set, xterm.js uses its default: a `confirm()` dialog, then
`window.open()` with no address. sesh's window-open handler denies `about:blank`, so the page then often did not open.

## Decisions

- **One link handler for both kinds.** The terminal's `linkHandler` option and the web-links addon get the same
  activate, hover and leave callbacks, so both kinds need Ctrl+click, show the same tooltip and open the same way.
- **Only http and https open.** The renderer checks the scheme before it asks the main process; the main process still
  checks it too. Other schemes, such as `file:`, do nothing.
- **Alternative rejected:** a click without Ctrl for named links. It would differ from plain links and open pages by
  accident while selecting text.

## Risks / Trade-offs

None known. The tooltip now also shows for named links.
