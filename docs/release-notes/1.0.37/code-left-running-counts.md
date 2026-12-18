# Code the agent left running counts as background work

In Claude Code's Code Mode the agent can write code that does many steps in one go, and leave it running when its
turn ends. sesh did not count that code as background work: the sesh looked free, and with "keep the PC awake while a
sesh works" chosen the PC could go to sleep while the code still ran.

This is fixed. The code is counted, and listed with the background work with what it does.
