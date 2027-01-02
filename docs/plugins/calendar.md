<!-- Made by tools/generate-pages.js (npm run reference). Only what is between two marks is written by hand. -->

# Calendar

Lists your next events and joins the video call of one. The event about to start is on top of the first list. Makes an event or a reminder from one line, lists and completes reminders, and copies when you are free. macOS asks you to allow it.

[Answers and Dates](../plugins/README.md#answers-and-dates) · [Source](../../CommandLayer.spoon2/plugins/calendar.js) · [Report a problem](https://github.com/saemeon/CommandLayer.spoon2/issues/new?title=Calendar%3A%20)

## Before you start

- Allow [Automation](../using.md#permissions) of Calendar, to show an event there.
- Allow [Calendars](../using.md#permissions) for your events.
- Allow [Reminders](../using.md#permissions) to list, add and complete reminders.

<!-- Written by hand from here on. -->

- **Calendar** lists what is left of today and tomorrow. A pick joins the video call, or shows the event in Calendar.
- An event that runs or starts in the next 15 minutes is the first row of the empty launcher. Return joins its video call, or shows it in Calendar. `"calendar.showNext": false` leaves it out. An event that was just added can come a moment after the list. With `quickOpen.compact` it is there once you press arrow down.
- "Join Next Meeting" opens the call whose start is nearest, up to 15 minutes ahead. It knows Zoom, Teams, Google Meet, Webex, Whereby, Jitsi and FaceTime links.
- "New Event…" makes an event from one line: `Lunch with Anna tomorrow 12:30`, `Meeting 14 March 10:00-11:30`, or `Move 28 March` for a whole day. See [A new event](#a-new-event).
- "Copy When I Am Free" copies your free times of the next days as text for an email. See [When you are free](#when-you-are-free).
- **Reminders** lists the reminders that are not completed: what is overdue first, then today, later and those without a date. A pick, or `cmd+k`, shows "Complete Reminder", so that return alone completes nothing. To undo it, use the Reminders app.
- "Add Reminder" asks for a text and adds a reminder. A time at the end sets when: `in 20 min`, `at 15:30`, `tomorrow`, `tomorrow at 9`.

## A new event

"New Event…" opens the field. It is the list **Event**. Type a title, and the day and the time at the end. The row shows the title, the day and the time as the launcher understood them. Look at it before you pick it: a pick opens the event in your calendar app, which asks for the calendar and saves it. The launcher itself adds nothing, and needs no permission for this.

- A day is written as in [dates](dates.md). Without a year it is the next one, and a weekday is the next one after today.
- A time is `12:30`, `3pm`, `at 9`, `10:00-11:30`, `from 9 to 11` or `1-3pm`. Without an end, the event takes one hour. An end before the start is on the next day.
- A time without a day is today. When it is over, the launcher asks for the day.
- What is not clear, such as `next friday`, `every monday` or `fri`, makes no event. The row says which word it is.

## When you are free

"Copy When I Am Free" looks at the next seven days and copies the free times within your working hours, as in `Mon 4 January: 09:00–10:30, 13:00–17:00`. The days and times are written as your Mac writes them, in its time zone. The text has times only, and nothing about your events. Today starts at the next quarter of an hour. A day without a free time is left out.

- The [settings](#your-working-hours) have your working hours, your working days, how many days are looked at, and the shortest time worth naming.
- Every event takes its time, also a tentative one, unless its calendar shows it as free. Events of all your calendars count, also those shared with you.
- An event of a whole day takes the day only when its calendar shows it as busy or away. Birthdays and holidays mostly do not.
- Canceled events are left out. Hammerspoon does not tell what you answered to an invitation: one that you declined, and that is still in your calendar, takes its time unless it is shown as free.

## Your working hours

"Copy When I Am Free" names the free times within these hours and days:

```json
"calendar.freeFrom": "08:30",
"calendar.freeUntil": "18:00",
"calendar.freeWeekdays": ["monday", "tuesday", "thursday"],
"calendar.freeDays": 14,
"calendar.freeShortest": 60
```

`freeDays` counts today, and `freeShortest` is in minutes. A key can ask for another number of days:

```json
{ "key": "ctrl+alt+f", "command": "calendar.copyFreeTimes", "args": { "days": 3 }, "global": true }
```

<!-- Written by hand up to here. -->

## Commands

| Command | What it does | Id |
| --- | --- | --- |
| Add Reminder… |  | `calendar.addReminder` |
| Complete Reminder |  | `calendar.completeReminder` |
| Copy When I Am Free | Copies your free times of the next days as text for an email. | `calendar.copyFreeTimes` |
| Join Meeting |  | `calendar.join` |
| Join Next Meeting | Opens the video call whose start is nearest. | `calendar.joinNext` |
| New Event… | Makes an event from one line. | `calendar.newEvent` |
| Show in Calendar |  | `calendar.show` |

## Lists

| List | Prefix | What it shows | Name |
| --- | --- | --- | --- |
| Calendar |  | Your next events. A pick joins the video call, or shows the event in Calendar. | `calendar` |
| New Event |  | Makes an event from a title, a day and a time. The row shows what was understood, and a pick hands it to your calendar app. | `newEvent` |
| Reminders |  | Your reminders that are not completed. A pick offers to complete one. | `reminders` |

## Settings

| Setting | Default | What it does |
| --- | --- | --- |
| `calendar.days` | `2` | How many days are listed, today included. |
| `calendar.freeDays` | `7` | How many days ahead free times are looked for, today included. |
| `calendar.freeFrom` | `"09:00"` | When your working day starts, for "Copy When I Am Free". |
| `calendar.freeShortest` | `30` | The shortest free time that is named, in minutes. |
| `calendar.freeUntil` | `"17:00"` | When your working day ends. |
| `calendar.freeWeekdays` | `["monday","tuesday","wednesday","thursday","friday"]` | The days on which you can be free. |
| `calendar.showNext` | `true` | Shows an event that runs or starts in the next 15 minutes on top of the first list, while nothing is typed. |

## What leaves this Mac

Nothing. Your calendar's own account syncs as always.

## More like this

[Calculator](calculator.md) · [Colors](colors.md) · [Dates and Times](dates.md) · [Todoist](todoist.md) · [Units and Currencies](units.md)

<!-- Written by hand from here on. -->

## For keys and plugins of your own

- Kinds of rows: `event` (with `start`, `meeting`), `reminder` (with `due`).
- Context keys: item key `hasMeeting`.
- `calendar.join`, `calendar.show` with `{ event }`, `calendar.joinNext`, `calendar.newEvent`, `calendar.copyFreeTimes` with `{ days }` (optional), `calendar.addEvent` with `{ title, start, end, allDay }` (milliseconds; the end of a whole day is the start of the next one), which opens an iCalendar file in the calendar app, `calendar.addReminder` with `{ text }`, `calendar.completeReminder` with `{ reminder }`, `calendar.allowAccess`; `host.calendar` and `host.permissions`; the source `calendar.next`, at most one event, is the first section of `root` and is drawn with what was read last.

<!-- Written by hand up to here. -->
