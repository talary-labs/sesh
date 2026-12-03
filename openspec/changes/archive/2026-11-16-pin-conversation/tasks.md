## 1. Keeping pinned conversations

- [x] 1.1 PinStore keeps pinned conversations with their folder in their own file, once each, and reads only good entries
- [x] 1.2 PinnedFolders lists folders that hold only pinned conversations after the pinned folders, with each pin's conversation ids, and checks their folders
- [x] 1.3 IPC and preload: pin and unpin a conversation
- [x] 1.4 Unit tests for the store, the list order, unpinning and the missing check

## 2. In the list

- [x] 2.1 Entry menu Pin and Unpin, for a conversation or the conversation a sesh holds, with tooltips
- [x] 2.2 Pinned shows only the pinned conversations of a folder pinned for them, and everything of a pinned folder
- [x] 2.3 Header of a folder pinned for its conversations: "Pin the folder" and "Unpin its conversations"
- [x] 2.4 Unit tests for the pin groups

## 3. Check

- [x] 3.1 E2E: pin a conversation, see it alone under its folder in Pinned, restart, unpin and see the folder go; with the folder pinned it stays
- [x] 3.2 Type check, lint, unit tests, build and the full e2e run pass
- [ ] 3.3 Hand check (owner): pin a conversation in a busy folder, see only it under that folder in Pinned; pin the folder and see everything; unpin both
