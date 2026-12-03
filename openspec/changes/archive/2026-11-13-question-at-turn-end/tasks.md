## 1. Question at the end of a turn

- [x] 1.1 A Stop whose last assistant message ends with a question mark (after closing marks such as bold or quotes) sets the activity to question, also while the user looks; StopFailure stays done
- [x] 1.2 The notification for such a turn previews the last assistant message
- [x] 1.3 Unit tests for the activity and the notification preview

## 2. Check

- [x] 2.1 Type check, lint, unit tests and build pass
- [ ] 2.2 Hand check (owner): in a sesh, ask Claude something that makes it end with a question; the row shows the question icon, and answering clears it
