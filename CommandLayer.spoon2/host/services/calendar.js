// The events of the calendars and the reminders, as plain data. All of it throws without their permission.

"use strict"

module.exports = () => ({
    calendar: {
        /** @param {number} from Milliseconds since the epoch, as all times here */
        events: (from, to) => hs.eventkit.events(new Date(from), new Date(to)).filter((event) => event.status !== "canceled").map((event) => ({
            id: event.id, title: event.title, location: event.location, notes: event.notes, url: event.url, calendar: event.calendarTitle,
            start: event.startDate.getTime(), end: event.endDate.getTime(), allDay: event.isAllDay, availability: event.availability,
        })),
        /** @returns {boolean} False when it was not saved */
        remind: (title, due) => hs.eventkit.createReminder({ title, ...(due ? { dueDate: new Date(due), alarmDates: [new Date(due)] } : {}) }) !== null,
        /** The reminders that are not completed, the earliest due first and those without a date last. */
        reminders: async () => (await hs.eventkit.incompleteReminders()).map((reminder) => ({
            id: reminder.id, title: reminder.title, list: reminder.listTitle, due: reminder.dueDate?.getTime(), allDay: reminder.isAllDay, repeats: reminder.isRecurring,
        })),
        /** @returns {boolean} False when there is no such reminder any more */
        complete: (id) => {
            const reminder = hs.eventkit.reminder(id)
            if (!reminder) return false
            reminder.update({ isCompleted: true })
            return true
        },
    },
})
