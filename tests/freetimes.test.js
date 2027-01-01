"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { freeTimes } = require("../CommandLayer.spoon2/lib/freetimes.js")

// Monday 4 January 2027, before work.
const at = (day, hour = 0, minute = 0) => new Date(2027, 0, day, hour, minute).getTime()
const event = (start, end, more = {}) => ({ start, end, allDay: false, availability: "busy", ...more })
const WORK = { now: at(4, 7), days: 1, weekdays: ["monday", "tuesday", "wednesday", "thursday", "friday"], from: "09:00", until: "17:00", shortest: 30 }
const clock = (time) => { const date = new Date(time); return `${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}` }
const free = (events, more = {}) => freeTimes(events, { ...WORK, ...more }).map((day) => day.map(({ start, end }) => `${clock(start)}-${clock(end)}`))

describe("free times", () => {
    it("are what the events leave of the working hours", () => {
        assert.deepEqual(free([]), [["4 9:00-4 17:00"]])
        assert.deepEqual(free([event(at(4, 10, 30), at(4, 13))]), [["4 9:00-4 10:30", "4 13:00-4 17:00"]])
        assert.deepEqual(free([event(at(4, 8), at(4, 9, 30)), event(at(4, 16), at(4, 20)), event(at(4, 6), at(4, 7))]), [["4 9:30-4 16:00"]])
    })

    it("are not split or lengthened by events that overlap, touch or lie in another", () => {
        const events = [event(at(4, 12), at(4, 13)), event(at(4, 10), at(4, 14)), event(at(4, 13, 30), at(4, 15)), event(at(4, 15), at(4, 16))]
        assert.deepEqual(free(events), [["4 9:00-4 10:00", "4 16:00-4 17:00"]])
    })

    it("leave out a gap that is too short, and a day without one", () => {
        const events = [event(at(4, 9, 29), at(4, 16, 30))]
        assert.deepEqual(free(events), [["4 16:30-4 17:00"]])
        assert.deepEqual(free(events, { shortest: 31 }), [])
    })

    it("start today at the next quarter of an hour", () => {
        assert.deepEqual(free([], { now: at(4, 10, 7) }), [["4 10:15-4 17:00"]])
        assert.deepEqual(free([], { now: at(4, 10, 15) }), [["4 10:15-4 17:00"]])
        assert.deepEqual(free([], { now: at(4, 18), days: 2 }), [["5 9:00-5 17:00"]])
    })

    it("are on working days only, and an event over midnight takes from both days", () => {
        // From Friday the 8th to Monday the 11th.
        assert.deepEqual(free([event(at(8, 15), at(11, 11))], { now: at(8, 7), days: 4 }), [["8 9:00-8 15:00"], ["11 11:00-11 17:00"]])
    })

    it("go by what the calendar shows an event as", () => {
        const whole = (availability, end = at(5)) => [event(at(4), end, { allDay: true, availability })]
        assert.deepEqual(free([event(at(4, 9), at(4, 17), { availability: "free" })]), [["4 9:00-4 17:00"]])
        for (const availability of ["busy", "tentative", "unavailable", "notSupported", undefined]) assert.deepEqual(free([event(at(4, 9), at(4, 17), { availability })]), [], availability)
        for (const availability of ["free", "notSupported", undefined]) assert.equal(free(whole(availability)).length, 1, availability)
        for (const availability of ["busy", "unavailable", "tentative"]) assert.deepEqual(free(whole(availability)), [], availability)
        // A whole day that ends a second before midnight, or at it, leaves the next day free.
        for (const end of [at(5), at(5) - 1000]) assert.deepEqual(free(whole("busy", end), { days: 2 }), [["5 9:00-5 17:00"]])
    })
})

describe("Copy When I Am Free", () => {
    function start({ events = [], granted = true, settings = undefined } = {}) {
        const copied = []
        const asked = []
        const ranges = []
        const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }] })
        const made = setup([plugin("workbench"), system, plugin("calendar")], { settings, services: {
            permissions: { granted: () => granted, request: async (id) => { asked.push(id) } },
            calendar: { events: (from, to) => { ranges.push([from, to]); return events } },
        } })
        made.host.time = at(4, 7)
        return { ...made, copied, asked, ranges, run: (args) => made.kernel.executeCommand("calendar.copyFreeTimes", args) }
    }
    const secret = { id: "a", title: "Secret talk", location: "Room 9", notes: "with Anna", calendar: "Private" }

    it("copies a line for each day, with times only", async () => {
        const { problems, copied, ranges, host, run } = start({ events: [{ ...secret, ...event(at(4, 10, 30), at(4, 13)) }] })
        assert.deepEqual(problems, [])
        await run()
        assert.deepEqual(ranges, [[at(4), at(11)]])
        const lines = copied[0].split("\n")
        // Monday to Friday of the seven days.
        assert.equal(lines.length, 5)
        assert.match(lines[0], /^Mon.*4.*: 0?9:00.*–10:30.*, 0?1:00.*–0?5:00|^Mon.*4.*: 09:00–10:30, 13:00–17:00$/)
        for (const word of ["Secret", "Room", "Anna", "Private"]) assert.ok(!copied[0].includes(word) && !host.alerts.join().includes(word), word)
    })

    it("takes the settings, and another number of days from a key", async () => {
        const made = start({ settings: '{ "calendar.freeFrom": "10:00", "calendar.freeUntil": "12:00", "calendar.freeWeekdays": ["tuesday", "sunday"], "calendar.freeDays": 14 }' })
        assert.deepEqual(made.problems, [])
        await made.run()
        assert.equal(made.copied[0].split("\n").length, 4)
        await made.run({ days: 2 })
        assert.match(made.copied[1], /^Tue[^\n]*5[^\n]*10:00/)
        await made.run({ days: 0 })
        assert.match(made.host.alerts.at(-1), /from 1 to 31/)
        assert.equal(made.copied.length, 2)
    })

    it("says so and copies nothing without a free time, without access, and with hours that make no day", async () => {
        const full = start({ events: [event(at(1), at(20))] })
        await full.run()
        assert.deepEqual([full.copied, full.host.alerts], [[], ["Nothing copied: no free time in the next 7 days"]])
        const denied = start({ granted: false })
        await denied.run()
        assert.deepEqual([denied.copied, denied.asked, denied.ranges], [[], ["calendars"], []])
        assert.match(denied.host.alerts[0], /no access to Calendars/)
        const turned = start({ settings: '{ "calendar.freeFrom": "18:00" }' })
        await turned.run()
        assert.match(turned.host.alerts[0], /end before they start/)
        assert.equal(start({ settings: '{ "calendar.freeFrom": "9" }' }).problems.length, 1)
    })

    it("has the availability from the calendar", () => {
        const given = { id: "a", title: "T", startDate: new Date(at(4, 9)), endDate: new Date(at(4, 10)), isAllDay: false, status: "confirmed", availability: "free" }
        globalThis.hs = /** @type {any} */ ({ eventkit: { events: () => [given, { ...given, status: "canceled" }] } })
        try {
            assert.deepEqual(require("../CommandLayer.spoon2/host/services/calendar.js")().calendar.events(0, 1).map((each) => each.availability), ["free"])
        } finally { delete globalThis.hs }
    })
})

describe("New Event", () => {
    it("is a command that opens the field of an event", async () => {
        const { kernel, host } = setup([plugin("workbench"), plugin("calendar")], { services: { permissions: { granted: () => false }, calendar: {} } })
        kernel.enter({ query: ">new event" })
        await tick()
        await host.pick("Calendar: New Event…")
        await tick()
        assert.deepEqual([host.visible, host.view.query, host.labels()], [true, "", ["Type a title, a day and a time"]])
    })
})
