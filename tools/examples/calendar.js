// The events of a Monday and the day after, seen at half past nine.

"use strict"

const at = (day, hour, minute = 0) => new Date(2027, 0, day, hour, minute).getTime()
const EVENTS = [
    { title: "Team meeting", start: at(4, 10), end: at(4, 10, 30), calendar: "Work", url: "https://meet.google.com/abc-defg-hij" },
    { title: "Lunch with Anna", start: at(4, 12, 30), end: at(4, 13, 30), calendar: "Home" },
    { title: "Call with Anna", start: at(5, 9), end: at(5, 9, 45), calendar: "Work", url: "https://zoom.us/j/123456789" },
    { title: "Dentist", start: at(5, 16), end: at(5, 17), calendar: "Home" },
].map((event, index) => ({ id: String(index), allDay: false, ...event }))

module.exports = {
    services: {
        now: () => at(4, 9, 30), after: () => {}, permissions: { granted: () => true },
        calendar: { events: (from, to) => EVENTS.filter((event) => event.start < to && event.end > from) },
    },
}
