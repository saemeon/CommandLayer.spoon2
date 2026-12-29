// The events of the calendars and the reminders, as plain data. Both throw without their permission.

"use strict"

module.exports = () => ({
    calendar: {
        /** @param {number} from Milliseconds since the epoch, as all times here */
        events: (from, to) => hs.eventkit.events(new Date(from), new Date(to)).filter((event) => event.status !== "canceled").map((event) => ({
            id: event.id, title: event.title, location: event.location, notes: event.notes, url: event.url, calendar: event.calendarTitle,
            start: event.startDate.getTime(), end: event.endDate.getTime(), allDay: event.isAllDay,
        })),
        /** @returns {boolean} False when it was not saved */
        remind: (title, due) => hs.eventkit.createReminder({ title, ...(due ? { dueDate: new Date(due), alarmDates: [new Date(due)] } : {}) }) !== null,
    },
})
