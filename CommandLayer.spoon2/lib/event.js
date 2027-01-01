// An event written in one line, such as "Lunch with Anna tomorrow 12:30": what it says, and the
// same as an iCalendar file (RFC 5545), which every calendar app opens.

"use strict"

const { WEEKDAYS, startOfDay, readDate } = require("./days.js")

const HOUR = 60 * 60 * 1000
// The most words a day has: "14 march 2027".
const DAY_WORDS = 3

const CLOCK = "(\\d{1,2})(?::(\\d{2}))? ?(am|pm)?"
const RANGE_AT_END = new RegExp(`^(|.*? )(?:(at|from) )?${CLOCK} ?(?:-|–|to|until) ?${CLOCK}$`, "i")
const TIME_AT_END = new RegExp(`^(|.*? )(?:(at|from) )?${CLOCK}$`, "i")

// Before a day or a time these say something else than that day: a period, a deadline, a repetition.
const OTHER_MEANING = /(?:^|\s)(?:every|each|next|last|this|before|after|by|until|till|to|from|since|between|through|not|and|or)$|[-–—/+&]$/i
// A day that is not read, such as "fri", "14.3." or "14/3": with a time alone it would become today.
const LIKE_A_DAY = /(?:^|\s)(?:\d+[./-][\d./-]*|\d+(?:st|nd|rd|th)|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun|(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\.?|yesterday|week|weekend|month|morning|noon|afternoon|evening|tonight|night|midnight)$/i

// A day or a time in the middle of a title, as in "Lunch tomorrow with Anna 12:30".
const DAY_INSIDE = new RegExp(`(?:^|\\s)(today|tomorrow|${WEEKDAYS.join("|")}),?(?=\\s|$)`, "i")
const TIME_INSIDE = /(?:^|\s)(\d{1,2}:\d{2}|\d{1,2} ?[ap]m),?(?=\s|$)/i

const NO_DAY = "Add a day or a time at the end, such as: tomorrow 12:30"

/** What stands before a day or a time, without the comma between them. */
const before = (text) => text.replace(/[\s,]+$/, "")

/** @returns {number | null} Minutes since midnight, or null for a time that no clock shows */
function minutesOf(hour, minute = "0", half = "") {
    if (half && (Number(hour) < 1 || Number(hour) > 12)) return null
    const hours = half ? Number(hour) % 12 + (/pm/i.test(half) ? 12 : 0) : Number(hour)
    return hours > 23 || Number(minute) > 59 ? null : hours * 60 + Number(minute)
}

/**
 * Takes a time, or a start and an end, off the end of a text. A bare number is no time: "room 12".
 * @param {string} text
 * @returns {{ rest: string, from: number, to?: number } | null}
 */
function timeAtEnd(text) {
    const range = RANGE_AT_END.exec(text)
    if (range) {
        const [, rest, word, hour, minute, half, toHour, toMinute, toHalf] = range
        // "9am-5" can end in the morning or the afternoon.
        if (!(word || minute || half || toMinute || toHalf) || (half && !toHalf)) return null
        const to = minutesOf(toHour, toMinute, toHalf)
        // In "1-3pm" the half of the day is that of the end, and in "11-1pm" it cannot be.
        const shared = toHalf && !half && Number(hour) <= 12 ? minutesOf(hour, minute, toHalf) : null
        const from = shared === null ? minutesOf(hour, minute, half) : to !== null && shared < to ? shared : minutesOf(hour, minute, /pm/i.test(toHalf) ? "am" : "pm")
        return from === null || to === null || from === to ? null : { rest: before(rest), from, to }
    }
    const single = TIME_AT_END.exec(text)
    if (!single) return null
    const [, rest, word, hour, minute, half] = single
    const from = word || minute || half ? minutesOf(hour, minute, half) : null
    return from === null ? null : { rest: before(rest), from }
}

/**
 * Takes a day off the end of a text. One without a year is the next one.
 * @returns {{ rest: string, date: Date } | null}
 */
function dayAtEnd(text, now) {
    const words = text.split(" ")
    for (let count = Math.min(DAY_WORDS, words.length); count > 0; count--) {
        const day = words.slice(-count).join(" ").toLowerCase().replace(/^(\d{1,2})(?:st|nd|rd|th)\b|(?<= \d{1,2})(?:st|nd|rd|th)\b/g, "$1")
        let read = readDate(day, now)
        if (read?.isOpen && read.date < startOfDay(now)) read = readDate(`${day} ${new Date(now).getFullYear() + 1}`, now)
        if (read) return { rest: before(words.slice(0, -count).join(" ").replace(/(?:^|\s)on$/i, "")), date: read.date }
    }
    return null
}

const at = (date, minutes, days = 0) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 0, minutes).getTime()

/**
 * Reads an event. The day and the time are at the end, in either order.
 * @param {string} text
 * @param {number} now Milliseconds since the epoch, as all times here
 * @returns {{ title: string, start: number, end: number, allDay: boolean } | { problem: string }} The end of
 *   a whole day is the start of the next one. `problem` says what is missing, as nothing is guessed
 */
function readEvent(text, now) {
    const line = text.trim().replace(/\s+/g, " ")
    let time = timeAtEnd(line)
    const day = dayAtEnd(time ? time.rest : line, now)
    if (day && !time) time = timeAtEnd(day.rest)
    if (!day && !time) return { problem: NO_DAY }
    let title = day && (!time || time.rest.length > day.rest.length) ? day.rest : /** @type {any} */ (time).rest
    if (OTHER_MEANING.test(title)) return { problem: `“${title.split(" ").at(-1)}” before the day or the time is not understood` }
    if (!day && LIKE_A_DAY.test(title)) return { problem: `The day “${title.split(" ").at(-1)}” is not understood` }
    const inside = (!day && DAY_INSIDE.exec(title)) || (!time && TIME_INSIDE.exec(title))
    if (inside) return { problem: `Put “${inside[1]}” at the end` }
    // "Friday 15 January" names one day twice, or two days.
    const weekday = /(?:^|\s)(?:on )?(\w+)$/i.exec(title)
    const named = weekday ? WEEKDAYS.indexOf(weekday[1].toLowerCase()) : -1
    if (day && named >= 0) {
        if (named !== day.date.getDay()) return { problem: `That day is no ${/** @type {any} */ (weekday)[1]}` }
        title = title.slice(0, /** @type {any} */ (weekday).index)
    }
    if (!title) return { problem: "Add a title before the day" }
    const date = day?.date ?? startOfDay(now)
    if (!time) return { title, start: at(date, 0), end: at(date, 0, 1), allDay: true }
    const start = at(date, time.from)
    if (!day && start <= now) return { problem: "That time is over today. Add a day, such as: tomorrow" }
    // An end before the start is on the next day.
    const end = time.to === undefined ? start + HOUR : at(date, time.to, time.to < time.from ? 1 : 0)
    return { title, start, end, allDay: false }
}

/** A text as a value: its own signs are marked, and a control character could end the line. */
const icsText = (text) => text.replace(/\r\n?/g, "\n").replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n").replace(/\p{Cc}/gu, "")

const bytesOf = (character) => { const code = character.codePointAt(0) ?? 0; return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4 }

/** A line has 75 bytes at most and goes on after a space. */
function folded(line) {
    let length = 0
    return [...line].map((character) => {
        length += bytesOf(character)
        if (length <= 75) return character
        length = 1 + bytesOf(character)
        return `\r\n ${character}`
    }).join("")
}

const two = (number) => String(number).padStart(2, "0")
const icsDay = (time) => { const date = new Date(time); return `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}` }
// In UTC, so that the file needs no description of a time zone.
const icsTime = (time) => new Date(time).toISOString().replace(/[-:]|\.\d+/g, "")

/**
 * Writes an event as an iCalendar file.
 * @param {{ title: string, start: number, end: number, allDay: boolean }} event
 * @param {{ id: string, now: number }} made A calendar takes an event with a known id for a change of the old one
 * @returns {string}
 */
function icsOf({ title, start, end, allDay }, { id, now }) {
    const when = (name, time) => allDay ? `${name};VALUE=DATE:${icsDay(time)}` : `${name}:${icsTime(time)}`
    const lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CommandLayer//EN", "BEGIN:VEVENT", `UID:${id}`, `DTSTAMP:${icsTime(now)}`,
        when("DTSTART", start), when("DTEND", end), `SUMMARY:${icsText(title)}`, "END:VEVENT", "END:VCALENDAR",
    ]
    return lines.map((line) => `${folded(line)}\r\n`).join("")
}

module.exports = { readEvent, icsOf }
