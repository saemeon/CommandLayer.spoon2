/**
 * - **Calendar** lists what is left of today and tomorrow. A pick joins the video call, or shows the event in Calendar.
 * - An event that runs or starts in the next 15 minutes is the first row of the empty launcher. Return joins its video call, or shows it in Calendar. `"calendar.showNext": false` leaves it out. An event that was just added can come a moment after the list. With `quickOpen.compact` it is there once you press arrow down.
 * - "Join Next Meeting" opens the call whose start is nearest, up to 15 minutes ahead. It knows Zoom, Teams, Google Meet, Webex, Whereby, Jitsi and FaceTime links.
 * - "New Event…" makes an event from one line: `Lunch with Anna tomorrow 12:30`, `Meeting 14 March 10:00-11:30`, or `Move 28 March` for a whole day. See [A new event](#a-new-event).
 * - "Copy When I Am Free" copies your free times of the next days as text for an email. See [When you are free](#when-you-are-free).
 * - **Reminders** lists the reminders that are not completed: what is overdue first, then today, later and those without a date. A pick, or `cmd+k`, shows "Complete Reminder", so that return alone completes nothing. To undo it, use the Reminders app.
 * - "Add Reminder" asks for a text and adds a reminder. A time at the end sets when: `in 20 min`, `at 15:30`, `tomorrow`, `tomorrow at 9`.
 *
 * ```launcher
 * # The next events, and one found by a word
 * type calendar
 * press return
 * type anna
 * ```
 *
 * ## A new event
 *
 * "New Event…" opens the field. It is the list **Event**. Type a title, and the day and the time at the end. The row shows the title, the day and the time as the launcher understood them. Look at it before you pick it: a pick opens the event in your calendar app, which asks for the calendar and saves it. The launcher itself adds nothing, and needs no permission for this.
 *
 * - A day is written as in [dates](dates.md). Without a year it is the next one, and a weekday is the next one after today.
 * - A time is `12:30`, `3pm`, `at 9`, `10:00-11:30`, `from 9 to 11` or `1-3pm`. Without an end, the event takes one hour. An end before the start is on the next day.
 * - A time without a day is today. When it is over, the launcher asks for the day.
 * - What is not clear, such as `next friday`, `every monday` or `fri`, makes no event. The row says which word it is.
 *
 * ## When you are free
 *
 * "Copy When I Am Free" looks at the next seven days and copies the free times within your working hours, as in `Mon 4 January: 09:00–10:30, 13:00–17:00`. The days and times are written as your Mac writes them, in its time zone. The text has times only, and nothing about your events. Today starts at the next quarter of an hour. A day without a free time is left out.
 *
 * - The [settings](#your-working-hours) have your working hours, your working days, how many days are looked at, and the shortest time worth naming.
 * - Every event takes its time, also a tentative one, unless its calendar shows it as free. Events of all your calendars count, also those shared with you.
 * - An event of a whole day takes the day only when its calendar shows it as busy or away. Birthdays and holidays mostly do not.
 * - Canceled events are left out. Hammerspoon does not tell what you answered to an invitation: one that you declined, and that is still in your calendar, takes its time unless it is shown as free.
 *
 * ## Your working hours
 *
 * "Copy When I Am Free" names the free times within these hours and days:
 *
 * ```json
 * "calendar.freeFrom": "08:30",
 * "calendar.freeUntil": "18:00",
 * "calendar.freeWeekdays": ["monday", "tuesday", "thursday"],
 * "calendar.freeDays": 14,
 * "calendar.freeShortest": 60
 * ```
 *
 * `freeDays` counts today, and `freeShortest` is in minutes. A key can ask for another number of days:
 *
 * ```json
 * { "key": "ctrl+alt+f", "command": "calendar.copyFreeTimes", "args": { "days": 3 }, "global": true }
 * ```
 *
 * ## For keys and plugins of your own
 *
 * - Kinds of rows: `event` (with `start`, `meeting`), `reminder` (with `due`).
 * - Context keys: item key `hasMeeting`.
 * - `calendar.join`, `calendar.show` with `{ event }`, `calendar.joinNext`, `calendar.newEvent`, `calendar.copyFreeTimes` with `{ days }` (optional), `calendar.addEvent` with `{ title, start, end, allDay }` (milliseconds; the end of a whole day is the start of the next one), which opens an iCalendar file in the calendar app, `calendar.addReminder` with `{ text }`, `calendar.completeReminder` with `{ reminder }`, `calendar.allowAccess`; `host.calendar` and `host.permissions`; the source `calendar.next`, at most one event, is the first section of `root` and is drawn with what was read last.
 */

// Today's and the next days' events, the meeting behind one, and reminders.

"use strict"

const { WEEKDAYS } = require("../lib/days.js")
const { readEvent, icsOf } = require("../lib/event.js")
const { freeTimes } = require("../lib/freetimes.js")

const MEETING = /https:\/\/(?:[\w-]+\.)*(?:zoom\.us|teams\.microsoft\.com|teams\.live\.com|meet\.google\.com|webex\.com|whereby\.com|meet\.jit\.si|facetime\.apple\.com)\/[^\s<>"')\]]+/i
const DAY = 24 * 60 * 60 * 1000
const MINUTE = 60 * 1000
// A meeting that starts this soon is the next one to join.
const SOON = 15 * MINUTE
// The events for the first list are read again once they are this old, and so long after it was drawn.
const KEPT = 30 * 1000
const AFTER_DRAWN = 0.1

/** The address of the video call that an event names somewhere. */
const meetingOf = ({ url, location, notes }) => MEETING.exec([url, location, notes].filter(Boolean).join("\n"))?.[0]

/** The events that run or start soon. The one whose start is nearest comes first, so one that begins goes before one that has run for long. */
const nearest = (events, now) => events.filter((event) => !event.allDay && event.end > now && event.start <= now + SOON)
    .sort((a, b) => Math.abs(a.start - now) - Math.abs(b.start - now) || Number(Boolean(meetingOf(b))) - Number(Boolean(meetingOf(a))))

const MOST_DAYS = 31
const CLOCK = { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", patternErrorMessage: "is a time such as 09:00" }

const startOfDay = (time, days = 0) => { const date = new Date(time); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() + days); return date.getTime() }

/**
 * Takes the time off the end of a reminder: "in 20 min", "at 15:30", "tomorrow", "tomorrow at 9".
 * @param {string} text
 * @param {number} now
 * @returns {{ title: string, due?: number }}
 */
function readReminder(text, now) {
    const within = /^(.+?)\s+in\s+(\d+)\s*(m|min|mins|minutes?|h|hours?|days?)$/i.exec(text)
    if (within) {
        const [, title, count, unit] = within
        return { title, due: now + Number(count) * (/^m/i.test(unit) ? MINUTE : /^h/i.test(unit) ? 60 * MINUTE : DAY) }
    }
    const at = /^(.+?)(?:\s+(tomorrow))?(?:\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?$/i.exec(text)
    if (!at || (!at[2] && !at[3])) return { title: text }
    const [, title, tomorrow, hour = "9", minute = "0", half] = at
    const hours = half ? Number(hour) % 12 + (/pm/i.test(half) ? 12 : 0) : Number(hour)
    if (hours > 23 || Number(minute) > 59) return { title: text }
    const due = new Date(startOfDay(now, tomorrow ? 1 : 0))
    due.setHours(hours, Number(minute))
    // A time that has passed today is meant for tomorrow.
    if (due.getTime() <= now) due.setDate(due.getDate() + 1)
    return { title, due: due.getTime() }
}

function plugin(cl) {
    const time = (at) => new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })

    function dayOf(at) {
        const now = cl.host.now()
        if (at < startOfDay(now, 1)) return "Today"
        if (at < startOfDay(now, 2)) return "Tomorrow"
        return new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })
    }

    // What is over is left out.
    function events() {
        const now = cl.host.now()
        return cl.host.calendar.events(startOfDay(now), startOfDay(now, cl.setting("days"))).filter((event) => event.end > now).sort((a, b) => a.start - b.start)
    }

    function rows() {
        if (!cl.host.permissions.granted("calendars")) {
            return [{ key: "calendar:allow", label: "Allow Access to Calendars…", description: "macOS asks once", icon: { symbol: "lock" }, command: "calendar.allowAccess" }]
        }
        const now = cl.host.now()
        return events().map((event) => rowOf(event, event.start <= now && !event.allDay ? "Now" : dayOf(Math.max(event.start, now))))
    }

    function rowOf(event, day) {
        const meeting = meetingOf(event)
        const when = event.allDay ? "All day" : `${time(event.start)}–${time(event.end)}`
        return {
            kind: "event", id: `${event.id}:${event.start}`, label: event.title || "No title", start: event.start, meeting,
            description: [day, when, event.calendar, meeting && "Join"].filter(Boolean).join(" · "),
            icon: { symbol: meeting ? "video" : "calendar" }, command: meeting ? "calendar.join" : "calendar.show",
        }
    }

    // What was read last, for today and tomorrow. The first list is drawn with it and waits for no calendar.
    let kept = { at: -Infinity, events: /** @type {any[]} */ ([]) }
    let isReading = false

    function nextRows() {
        const now = cl.host.now()
        // Only while nothing is typed: what is typed looks for something else.
        return nearest(kept.events, now).slice(0, 1).map((event) => ({ ...rowOf(event, event.start <= now ? "Now" : `In ${Math.ceil((event.start - now) / MINUTE)} min`), when: "!hasQuery" }))
    }

    function readNext() {
        isReading = false
        const before = JSON.stringify(nextRows())
        const now = cl.host.now()
        let read = []
        try {
            if (cl.host.permissions.granted("calendars")) read = cl.host.calendar.events(startOfDay(now), startOfDay(now, 2))
        } catch (error) { cl.log("error", `the next event: ${error.message}`) }
        kept = { at: now, events: read }
        if (JSON.stringify(nextRows()) !== before) cl.invalidate("calendar.next")
    }

    function next() {
        if (!cl.setting("showNext")) return []
        if (!isReading && cl.host.now() - kept.at > KEPT) {
            isReading = true
            cl.host.after(AFTER_DRAWN, readNext)
        }
        return nextRows()
    }

    const join = (url) => cl.executeCommand("system.open", { target: url, title: "the meeting" })

    function joinNext() {
        if (!cl.host.permissions.granted("calendars")) return cl.host.permissions.request("calendars")
        const [found] = nearest(events().filter(meetingOf), cl.host.now())
        if (!found) { cl.alert("No meeting to join now or in the next 15 minutes"); return undefined }
        return join(meetingOf(found))
    }

    async function remind({ text }) {
        if (!cl.host.permissions.granted("reminders")) {
            await cl.host.permissions.request("reminders")
            if (!cl.host.permissions.granted("reminders")) { cl.alert("Not added: Hammerspoon has no access to Reminders"); return }
        }
        const { title, due } = readReminder(text.trim(), cl.host.now())
        const saved = cl.host.calendar.remind(title, due)
        cl.alert(saved ? `Reminder added: ${title}${due ? ` (${dayOf(due)}, ${time(due)})` : ""}` : "The reminder could not be saved")
    }

    // What was understood, so that a wrong reading is seen before anything is made of it.
    function newEventRows(query) {
        if (!query.trim()) return []
        const read = readEvent(query, cl.host.now())
        if ("problem" in read) return [{ key: "calendar:notRead", label: read.problem, icon: { symbol: "calendar.badge.exclamationmark" }, enabled: false }]
        const { title, start, end, allDay } = read
        const isPast = (allDay ? end : start) <= cl.host.now()
        const day = new Date(start).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        const until = `${time(end)}${end >= startOfDay(start, 1) ? " the next day" : ""}`
        return [{
            key: "calendar:newEvent", label: title, description: [day, allDay ? "All day" : `${time(start)}–${until}`, isPast && "In the past"].filter(Boolean).join(" · "),
            icon: { symbol: "calendar.badge.plus" }, command: "calendar.addEvent", args: { title, start, end, allDay },
        }]
    }

    // As a file, since hs.eventkit makes no events: the calendar app asks for the calendar and saves it.
    function addEvent({ title, start, end, allDay }) {
        const now = cl.host.now()
        const id = `${now}-${Math.random().toString(36).slice(2)}@commandlayer`
        const path = cl.host.pages.write("event.ics", icsOf({ title, start, end, allDay }, { id, now }))
        if (!path) { cl.alert("The event could not be written to a file"); return undefined }
        return cl.executeCommand("system.open", { target: path, title: "the new event" })
    }

    // Names times only: nothing of an event leaves the calendar.
    async function copyFreeTimes({ days = cl.setting("freeDays") }) {
        if (!Number.isInteger(days) || days < 1 || days > MOST_DAYS) { cl.alert(`The number of days is from 1 to ${MOST_DAYS}`); return }
        const [from, until] = [cl.setting("freeFrom"), cl.setting("freeUntil")]
        if (from >= until) { cl.alert("Your working hours end before they start: see calendar.freeFrom and calendar.freeUntil"); return }
        if (!cl.host.permissions.granted("calendars")) {
            await cl.host.permissions.request("calendars")
            if (!cl.host.permissions.granted("calendars")) { cl.alert("Not copied: Hammerspoon has no access to Calendars"); return }
        }
        const now = cl.host.now()
        const free = freeTimes(cl.host.calendar.events(startOfDay(now), startOfDay(now, days)), { now, days, weekdays: cl.setting("freeWeekdays"), from, until, shortest: cl.setting("freeShortest") })
        const counted = days === 1 ? "today" : `in the next ${days} days`
        if (!free.length) { cl.alert(`Nothing copied: no free time ${counted}`); return }
        const day = (at) => new Date(at).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "long" })
        await cl.executeCommand("system.copy", { text: free.map((times) => `${day(times[0].start)}: ${times.map(({ start, end }) => `${time(start)}–${time(end)}`).join(", ")}`).join("\n") })
        cl.alert(`Copied: when you are free ${counted}`)
    }

    async function reminderRows() {
        if (!cl.host.permissions.granted("reminders")) {
            return [{ key: "calendar:allowReminders", label: "Allow Access to Reminders…", description: "macOS asks once", icon: { symbol: "lock" }, command: "calendar.allowReminders" }]
        }
        const now = cl.host.now()
        const sectionOf = ({ due, allDay }) => {
            if (due === undefined) return "No Date"
            if (due < (allDay ? startOfDay(now) : now)) return "Overdue"
            return due < startOfDay(now, 1) ? "Today" : "Later"
        }
        const whenOf = ({ due, allDay }) => {
            if (due === undefined) return undefined
            const day = due < startOfDay(now) ? new Date(due).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : dayOf(due)
            return allDay ? day : `${day}, ${time(due)}`
        }
        const order = ["Overdue", "Today", "Later", "No Date"]
        return (await cl.host.calendar.reminders())
            .map((reminder) => ({
                // Without a command: a pick shows the actions, so that return alone completes nothing.
                kind: "reminder", id: reminder.id, label: reminder.title || "No title", section: sectionOf(reminder), due: reminder.due,
                description: [whenOf(reminder), reminder.repeats && "Repeats", reminder.list].filter(Boolean).join(" · "), icon: { symbol: "circle" },
            }))
            .sort((a, b) => order.indexOf(a.section) - order.indexOf(b.section) || (a.due ?? 0) - (b.due ?? 0))
    }

    function complete({ reminder: { id, label } }) {
        let isDone = false
        try { isDone = cl.host.calendar.complete(id) } catch (error) { cl.log("error", `complete a reminder: ${error.message}`) }
        cl.alert(isDone ? `Completed: ${label}` : `Not completed: ${label}`)
        cl.invalidate("calendar.reminders")
    }

    return {
        name: "calendar", displayName: "Calendar", version: "0.1.0",
        description: "Lists your next events and joins the video call of one. The event about to start is on top of the first list. Makes an event or a reminder from one line, lists and completes reminders, and copies when you are free. macOS asks you to allow it.",
        categories: ["Answers and Dates"],
        permissions: { Calendars: "for your events", Reminders: "to list, add and complete reminders", Automation: "of Calendar, to show an event there" },
        privacy: "Nothing. Your calendar's own account syncs as always.",
        configuration: {
            days: { type: "integer", default: 2, minimum: 1, maximum: MOST_DAYS, description: "How many days are listed, today included." },
            showNext: { type: "boolean", default: true, description: "Shows an event that runs or starts in the next 15 minutes on top of the first list, while nothing is typed." },
            freeFrom: { ...CLOCK, default: "09:00", description: "When your working day starts, for \"Copy When I Am Free\"." },
            freeUntil: { ...CLOCK, default: "17:00", description: "When your working day ends." },
            freeWeekdays: { type: "array", items: { type: "string", enum: [...WEEKDAYS.slice(1), WEEKDAYS[0]] }, uniqueItems: true, default: WEEKDAYS.slice(1, 6), description: "The days on which you can be free." },
            freeDays: { type: "integer", default: 7, minimum: 1, maximum: MOST_DAYS, description: "How many days ahead free times are looked for, today included." },
            freeShortest: { type: "integer", default: 30, minimum: 5, description: "The shortest free time that is named, in minutes." },
        },
        commands: [
            { id: "calendar.join", title: "Join Meeting", category: "Calendar", icon: { symbol: "video" }, palette: false, args: { event: { when: "viewItem == 'event' && hasMeeting" } }, run: ({ event }) => join(event.meeting) },
            {
                id: "calendar.show", title: "Show in Calendar", category: "Calendar", icon: { symbol: "calendar" }, palette: false, args: { event: { kind: "event" } },
                // By the seconds from now, since AppleScript reads a date in the Mac's own way of writing it.
                run: ({ event }) => cl.executeCommand("applescript.run", {
                    title: "Show in Calendar", script: `tell application "Calendar"\nactivate\nview calendar at ((current date) + (${Math.round((event.start - cl.host.now()) / 1000)}))\nend tell`,
                }),
            },
            { id: "calendar.joinNext", title: "Join Next Meeting", description: "Opens the video call whose start is nearest.", category: "Calendar", keywords: ["video", "call"], icon: { symbol: "video.fill" }, run: joinNext },
            { id: "calendar.addReminder", title: "Add Reminder ${query}", category: "Calendar", keywords: ["new"], icon: { symbol: "checklist" }, args: { text: { text: true, placeholder: "Call Anna at 15:30" } }, run: remind },
            // The list shows what was understood, which a question for a text cannot.
            { id: "calendar.newEvent", title: "New Event…", description: "Makes an event from one line.", category: "Calendar", keywords: ["new"], icon: { symbol: "plus.circle" }, run: () => cl.executeCommand("quickOpen", { picker: "newEvent" }) },
            { id: "calendar.addEvent", run: addEvent },
            { id: "calendar.copyFreeTimes", title: "Copy When I Am Free", description: "Copies your free times of the next days as text for an email.", category: "Calendar", keywords: ["availability", "free times", "slots"], icon: { symbol: "calendar.badge.clock" }, run: copyFreeTimes },
            { id: "calendar.completeReminder", title: "Complete Reminder", category: "Calendar", icon: { symbol: "checkmark.circle" }, palette: false, after: "back", args: { reminder: { kind: "reminder", pick: "calendar.reminders" } }, run: complete },
            { id: "calendar.allowReminders", run: () => cl.host.permissions.request("reminders") },
            { id: "calendar.allowAccess", run: () => cl.host.permissions.request("calendars") },
        ],
        context: { hasMeeting: { item: true, get: (ctx, item) => typeof item.meeting === "string" } },
        sources: {
            calendar: { mode: "list", kinds: ["event"], pickers: ["calendar"], rows },
            "calendar.next": { mode: "list", pickers: ["root"], rows: next },
            "calendar.newEvent": { mode: "search", pickers: ["newEvent"], rows: newEventRows },
            "calendar.reminders": { mode: "list", kinds: ["reminder"], pickers: ["reminders"], rows: reminderRows },
        },
        pickers: [{ name: "calendar", title: "Calendar", description: "Your next events. A pick joins the video call, or shows the event in Calendar.", placeholder: "Search your next events", order: "given", empty: "Nothing more" }, {
            name: "reminders", title: "Reminders", description: "Your reminders that are not completed. A pick offers to complete one.", placeholder: "Search your reminders", order: "given", empty: "No reminders",
        }, {
            name: "newEvent", title: "New Event", description: "Makes an event from a title, a day and a time. The row shows what was understood, and a pick hands it to your calendar app.",
            placeholder: "Lunch with Anna tomorrow 12:30", empty: "Type a title, a day and a time",
        }],
    }
}

module.exports = Object.assign(plugin, { meetingOf, readReminder })
