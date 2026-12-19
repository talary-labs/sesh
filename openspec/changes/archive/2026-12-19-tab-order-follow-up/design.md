## Context

Each tab handles a drag over itself and stops the event, so the place under it does not read the drop as "stack above".
The place's "above" zone is the top quarter of the place, at most 40 px, so in a place under about 112 px it lies inside
the 28 px title bar. With tabs that fill the strip, only the buttons at the right still reached the place's handler.

## Decisions

- The top 6 px of a tab are left to the place: the tab's handler returns without stopping the event there, and the
  place reads it as its top edge. This keeps one rule for the user, "the top edge stacks above", for a lone title, a
  group and a tab alike. The tab is 28 px high, so 22 px are left for before and after.
- The place's edge zones are at least 8 px, so the top 6 px of a tab are inside the "above" zone in any place that can
  be drawn.
- Alternative: an "above" band below the tab strip. Rejected: it would put "stack above" under the titles, in the
  body, where a drop means "make a tab".
- The menu keeps "Move left" and "Move right" listed and off at the ends, as built: a tab's two moves stay in the same
  place of the menu. The spec's general rule now names this exception, and the code comment already says it.
- The release note of 1.0.46 is edited in place, as that release carries the feature.
