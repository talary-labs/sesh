# Only real work counts as background work

The background icon of a sesh says that the agent still has work running. It could say so when nothing ran: a helper
the agent had named was counted while it only waited for work, and a watch on a page was counted for as long as the
conversation lived. With "keep the PC awake while a sesh works" chosen, that could keep the PC awake for days.

This is fixed. A waiting helper is listed as "idle" and a watch as "watching", and neither is counted.
