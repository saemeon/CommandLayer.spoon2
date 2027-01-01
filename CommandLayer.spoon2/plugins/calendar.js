// Today's and the next days' events, the meeting behind one, and reminders.

"use strict"

const { readEvent, icsOf } = require("../lib/event.js")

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
        name: "calendar", displayName: "Calendar",
        description: "Lists your next events, joins the video call of one, and shows the one about to start on top of the first list. Makes an event from one line, which your calendar app saves. Lists, completes and adds reminders. Reads macOS's Calendar and Reminders, after you allow it.",
        configuration: {
            days: { type: "integer", default: 2, minimum: 1, maximum: 31, description: "How many days are listed, today included." },
            showNext: { type: "boolean", default: true, description: "Shows an event that runs or starts in the next 15 minutes on top of the first list, while nothing is typed." },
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
            { id: "calendar.joinNext", title: "Join Next Meeting", category: "Calendar", keywords: ["video", "call"], icon: { symbol: "video.fill" }, run: joinNext },
            { id: "calendar.addReminder", title: "Add Reminder ${query}", category: "Calendar", icon: { symbol: "checklist" }, prefix: "remind ", args: { text: { text: true, placeholder: "Call Anna at 15:30" } }, run: remind },
            { id: "calendar.addEvent", run: addEvent },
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
        pickers: [{ name: "calendar", title: "Calendar", description: "Your next events. A pick joins the video call, or shows the event in Calendar.", prefix: "calendar ", placeholder: "Search your next events", order: "given", empty: "Nothing more" }, {
            name: "reminders", title: "Reminders", description: "Your reminders that are not completed. A pick offers to complete one.", prefix: "reminders ", placeholder: "Search your reminders", order: "given", empty: "No reminders",
        }, {
            name: "newEvent", title: "New Event", description: "Makes an event from a title, a day and a time. The row shows what was understood, and a pick hands it to your calendar app.",
            prefix: "event ", placeholder: "Lunch with Anna tomorrow 12:30", empty: "Type a title, a day and a time",
        }],
    }
}

module.exports = Object.assign(plugin, { meetingOf, readReminder })
