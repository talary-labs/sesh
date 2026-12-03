## 1. Paste

- [x] 1.1 A pure function decides what a paste or a drop types: text, then quoted file paths, then the image paste keys (Alt+V on Windows, Ctrl+V elsewhere); paths with control characters or no disk path are left out; unit tested
- [x] 1.2 Ctrl+V, Ctrl+Shift+V and the menu's Paste run the window's own paste, and the terminal handles the paste event with the clipboard's text and files
- [x] 1.4 Ctrl+V and Ctrl+Shift+V paste during the key press, so a dictation tool that puts the old clipboard back straight after still gets its text pasted; an end-to-end test mimics such a tool
- [x] 1.5 A pasted or dropped path is quoted when it holds a space or any character a shell acts on, safely for cmd, PowerShell and bash, and left out when no quoting is safe in all three; unit tested
- [x] 1.3 The preload gives the platform and a file's path; the unused clipboard read channel is removed

## 2. Drop

- [x] 2.1 Dropping files on a terminal pastes their quoted paths, dropping text pastes it, and the terminal takes the keyboard
- [x] 2.2 A mark on the terminal while files or text are dragged over it
- [x] 2.3 A file dropped elsewhere does not open in the window, and the list's own drag and drop still works

## 3. Help

- [x] 3.1 The help dialog says what Ctrl+V pastes and that dropping files pastes their paths

## 4. Check

- [x] 4.1 The fake agent logs the image paste keys; end-to-end tests for an image paste by key and menu, copied files, a drop, and a drop elsewhere
- [x] 4.2 The sandbox rests its mouse pointer off the test windows, so another test's window opening under it no longer cancels a drag; the floating window size test allows the rounding of a display scale that is not a whole number
- [x] 4.3 Bug and security review of the branch, a refactor and code-quality pass, and the test time compared with the slowest tests
- [x] 4.4 Type check, lint, unit tests and build pass, and the full end-to-end run passes in Windows Sandbox
- [ ] 4.5 Hand check (owner): paste a screenshot with Ctrl+V in a sesh and see Claude attach it; copy a file in File Explorer and press Ctrl+V; drag an image from File Explorer onto the terminal; dictate into a sesh with Wispr Flow and see the words arrive
