// The free times between events, within the working hours of each day.

"use strict"

const { WEEKDAYS, startOfDay } = require("./days.js")

const MINUTE = 60 * 1000
// A free time that starts now begins at the next quarter of an hour.
const QUARTER = 15 * MINUTE

const clockOn = (day, clock) => { const [hours, minutes] = clock.split(":").map(Number); return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).getTime() }

/**
 * The time that an event takes, or null for one that leaves its time free. A whole day without a word on
 * it, such as a holiday of a subscribed calendar, takes none.
 * @param {{ start: number, end: number, allDay: boolean, availability?: string }} event
 */
function takenBy({ start, end, allDay, availability }) {
    if (availability === "free" || (allDay && (!availability || availability === "notSupported"))) return null
    if (!allDay) return { start, end }
    // It ends at midnight, or a second before.
    const last = startOfDay(Math.max(start, end - 1))
    return { start: startOfDay(start).getTime(), end: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).getTime() }
}

/**
 * @param {{ start: number, end: number, allDay: boolean, availability?: string }[]} events
 * @param {{ now: number, days: number, weekdays: string[], from: string, until: string, shortest: number }} when `days`
 *   counts today; `from` and `until` are as "09:00"; `shortest` is in minutes
 * @returns {{ start: number, end: number }[][]} A list for each day that has a free time
 */
function freeTimes(events, { now, days, weekdays, from, until, shortest }) {
    const taken = events.map(takenBy).filter((each) => each !== null).sort((a, b) => a.start - b.start)
    const today = startOfDay(now)
    return Array.from({ length: days }, (_, ahead) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + ahead))
        .filter((day) => weekdays.includes(WEEKDAYS[day.getDay()]))
        .map((day) => {
            const close = clockOn(day, until)
            const free = []
            let at = Math.max(clockOn(day, from), now > day.getTime() ? Math.ceil(now / QUARTER) * QUARTER : 0)
            for (const { start, end } of [...taken, { start: close, end: close }]) {
                const to = Math.min(start, close)
                if (to - at >= shortest * MINUTE) free.push({ start: at, end: to })
                at = Math.max(at, end)
            }
            return free
        })
        .filter((free) => free.length > 0)
}

module.exports = { freeTimes }
