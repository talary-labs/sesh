# Design

- The type is one of three fixed words, `Feature`, `Improvement`, `Fix`, kept in one list in the shared notes code.
  The index file gets a required `type` field for each entry. The index page for people starts each item with the
  type in bold: `- **Fix:** [Title](1.0.36/page.md): one line`.
- Both parsers drop an entry with no type or an unknown one. An entry shown under a wrong type would say something
  false, so it is better left out. A unit test on the repo's own notes counts the raw entries of both indexes against
  the parsed ones, so a dropped entry fails the checks before it ships.
- The index file's list of a release keeps its name, `features`. A sesh from before this change ignores the new field
  and still shows every entry, fixes too.
- The label is text in a small pill. The three differ in look as well (filled, outlined, dashed outline), but the
  word is what tells them apart, for people who do not see colour and for screen readers, which read it as part of
  the entry's name. The entry's tooltip says what the type means.
- In the note, the label sits in the page's first heading, so it is beside the title wherever the title wraps.
- The list is wider (300 px) and titles wrap, as a fix's title is a sentence.
- A note with no picture needs nothing new in the dialog: a page is text with pictures where it names them.
- The buttons and the list's name say "note" where they said "feature", as not every entry is a feature now.
