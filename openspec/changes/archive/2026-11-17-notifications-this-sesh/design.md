## Context

The notification history lives in the main process (`NotificationHistory`) and reaches the renderer whole, through
`notifications:list` and `notifications:changed`, into the store. `NotificationsPanel` lists all of it, and `App`
passes `unreadCount(state.notifications)` to the Notifications button in `SeshHeader`. Mark all done and Clear done
call `notifications:mark-all-done` and `notifications:clear-done`, which act on the whole history. Quiet mode is a
setting the panel switches directly through `settings.update`.

## Goals / Non-Goals

**Goals:** narrow the panel and both unread counts to the shown sesh behind one kept switch; Mark all done and Clear
done act on what is listed. **Non-Goals:** per-sesh counts elsewhere, other filters, changes to toasts, Mute or quiet
mode.

## Decisions

### The choice is a setting

A new boolean setting, `notificationsThisSeshOnly`, off by default, kept like every other setting and switched from the
panel the way quiet mode is. It is not added to the Settings dialog: it is a view of the panel, switched where it is
seen, as the Conversations panel's grouping switch is. A setting gives restart persistence, validation and the change
event for free; a separate store would repeat all three.

### One pure filter, used by the panel and the head bar

`notificationsFor(notifications, seshId)` in `shared/notifications.ts` returns the notifications of `seshId`, or all of
them when `seshId` is undefined. Both `App` (for the button count) and `Dialogs` (for the panel) pass the shown sesh's
id only while the setting is on, so the two counts can never disagree. With no sesh shown the id is undefined and
everything is listed, as the spec asks.

### Mark all done and Clear done take the sesh

`notifications:mark-all-done` and `notifications:clear-done` take an optional sesh id; `NotificationHistory.markAllDone`
and `clearDone` then change only that sesh's notifications. Sending the sesh id rather than the listed notification ids
keeps the message small and bounded (the history holds up to 200), and a notification of the shown sesh that arrives
between the render and the click is listed by then anyway. The id is checked as text of bounded length, as other ids
are.

### The switch sits in the panel's title bar

`Dialog` gets an optional `headerActions` slot at the right of its title, so the switch is at the top beside the title
it changes, and the footer keeps quiet mode and the list actions. The switch is an icon-only `Button` (`ListFilter`
icon) with `aria-pressed`, lit by the existing `[aria-pressed='true']` style, as the grouping and mute switches are.
With no sesh shown it is `disabled` with `aria-pressed` false and a tooltip saying it needs a shown sesh.

### The title names the sesh

While narrowed the title reads "Notifications for <name>", with the sesh's name as the list and top bar show it
(`seshNames`). The dialog's accessible name follows the title, so it still starts with "Notifications".

## Risks / Trade-offs

- Looking at a sesh marks its notifications read, so with the switch on the count is mostly zero while sesh is in front.
  That is the intended reading: the switch answers "did this sesh want me", and the count still shows notifications
  that came while sesh was in the background.
