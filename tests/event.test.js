"use strict"

// The file of an event is in UTC, so its expected text needs a known time zone.
process.env.TZ = "Europe/Zurich"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")
const { readEvent, icsOf } = require("../CommandLayer.spoon2/lib/event.js")

// A Friday.
const noon = new Date(2027, 0, 1, 12, 0).getTime()
const at = (month, day, hour = 0, minute = 0, year = 2027) => new Date(year, month - 1, day, hour, minute).getTime()
const timed = (title, start, end) => ({ title, start, end, allDay: false })
const whole = (title, month, day, year = 2027) => ({ title, start: at(month, day, 0, 0, year), end: at(month, day + 1, 0, 0, year), allDay: true })

describe("an event in one line", () => {
    it("has its day and time at the end, in either order", () => {
        const cases = {
            "Lunch with Anna tomorrow 12:30": timed("Lunch with Anna", at(1, 2, 12, 30), at(1, 2, 13, 30)),
            "Meeting 14 March 10:00-11:30": timed("Meeting", at(3, 14, 10), at(3, 14, 11, 30)),
            "Lunch at 12 tomorrow": timed("Lunch", at(1, 2, 12), at(1, 2, 13)),
            "Lunch on Monday from 12 to 14": timed("Lunch", at(1, 4, 12), at(1, 4, 14)),
            "Call Bob 2027-02-03 at 3pm": timed("Call Bob", at(2, 3, 15), at(2, 3, 16)),
            "Talk march 14th 1-3pm": timed("Talk", at(3, 14, 13), at(3, 14, 15)),
            "Talk 14 march 11-1pm": timed("Talk", at(3, 14, 11), at(3, 14, 13)),
            "Party tomorrow 22:00 – 02:00": timed("Party", at(1, 2, 22), at(1, 3, 2)),
            "Tea, tomorrow, 15:00": timed("Tea", at(1, 2, 15), at(1, 2, 16)),
            "Tea 15:00": timed("Tea", at(1, 1, 15), at(1, 1, 16)),
            "Review Friday, 15 January 9:00": timed("Review", at(1, 15, 9), at(1, 15, 10)),
            // The clocks go forward that night, so the day has 23 hours.
            "Move on 28 March": whole("Move", 3, 28),
            "Room 12 friday": whole("Room 12", 1, 8),
            "Holiday 24.12.2027": whole("Holiday", 12, 24),
        }
        for (const [text, expected] of Object.entries(cases)) assert.deepEqual(readEvent(text, noon), expected, text)
    })

    it("takes the next day of a name without a year", () => {
        assert.deepEqual(readEvent("Dinner 31 december", at(12, 31, 12)), whole("Dinner", 12, 31))
        assert.deepEqual(readEvent("Dinner 2 january", at(1, 3, 12)), whole("Dinner", 1, 2, 2028))
    })

    it("says what is missing and guesses nothing", () => {
        const cases = {
            "Lunch with Anna": /Add a day or a time/, "Lunch tomorrow 9": /Add a day or a time/, "Lunch tomorrow 25:00": /Add a day or a time/, "Lunch 30 february": /Add a day or a time/,
            "Lunch tomorrow 9am-5": /Add a day or a time/, "Lunch tomorrow 10:00-10:00": /Add a day or a time/, "Lunch tomorrow 13pm": /Add a day or a time/,
            "tomorrow 12:30": /Add a title/, "Lunch 9:00": /over today/, "Review Monday 15 January 9:00": /no Monday/,
            "Lunch fri 12:30": /“fri” is not understood/, "Lunch 14.3. 12:30": /“14\.3\.” is not understood/, "Lunch 14/3 14:00": /“14\/3”/, "Lunch tonight 19:00": /“tonight”/,
            "Lunch tomorrow with Anna 12:30": /Put “tomorrow” at the end/, "Lunch 12:30 with Anna tomorrow": /Put “12:30” at the end/,
            "Standup every monday 14:00": /“every”/, "Lunch next friday": /“next”/, "Trip 14-16 march": /is not understood|Add a day/, "Trip 14 march - 16 march": /“-”/, "Report by friday": /“by”/,
        }
        for (const [text, problem] of Object.entries(cases)) assert.match(/** @type {any} */ (readEvent(text, noon)).problem ?? "was read", problem, text)
    })
})

describe("the file of an event", () => {
    const made = { id: "1@test", now: noon }

    it("has the times in UTC, in winter and in summer", () => {
        assert.equal(icsOf(timed("Lunch", at(1, 2, 12, 30), at(1, 2, 13, 30)), made), [
            "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CommandLayer//EN", "BEGIN:VEVENT", "UID:1@test", "DTSTAMP:20270101T110000Z",
            "DTSTART:20270102T113000Z", "DTEND:20270102T123000Z", "SUMMARY:Lunch", "END:VEVENT", "END:VCALENDAR", "",
        ].join("\r\n"))
        assert.match(icsOf(timed("Lunch", at(7, 2, 12), at(7, 2, 13)), made), /DTSTART:20270702T100000Z/)
    })

    it("has a whole day without a time, up to the next day", () => {
        assert.match(icsOf(whole("Move", 3, 28), made), /DTSTART;VALUE=DATE:20270328\r\nDTEND;VALUE=DATE:20270329\r\n/)
    })

    it("keeps a title in its line, whatever is in it", () => {
        const ics = icsOf(whole("a; b, c\\d\r\nEND:VEVENT\u0007\rX", 3, 28), made)
        assert.ok(ics.includes("\r\nSUMMARY:a\\; b\\, c\\\\d\\nEND:VEVENT\\nX\r\n"), ics)
        assert.equal(ics.split("\r\n").filter((line) => line === "END:VEVENT").length, 1)
    })

    it("folds a long line at 75 bytes and splits no character", () => {
        const title = "ü".repeat(60) + "🎈".repeat(20)
        const ics = icsOf(whole(title, 3, 28), made)
        for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line) <= 75, line)
        assert.ok(ics.replace(/\r\n /g, "").includes(`SUMMARY:${title}\r\n`))
    })
})

describe("New Event", () => {
    function start(write = (name) => `/tmp/${name}`) {
        const written = []
        const opened = []
        const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { opened.push(target) } }] })
        const made = setup([plugin("workbench"), system, plugin("calendar")], { services: {
            pages: { write: (name, text) => { written.push(text); return write(name) } }, permissions: { granted: () => false }, calendar: {},
        } })
        made.host.time = noon
        return { ...made, written, opened }
    }

    it("shows the title, the day and the time, and a pick opens exactly that in the calendar app", async () => {
        const { kernel, host, problems, written, opened } = start()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "event " })
        await tick()
        assert.deepEqual(host.labels(), ["Type a title, a day and a time"])
        await host.type("event Lunch with Anna tomorrow 22:30-01:00")
        assert.deepEqual(host.labels(), ["Lunch with Anna"])
        const { description } = host.view.rows[0]
        for (const part of ["2027", "30", "the next day"]) assert.ok(description.includes(part), description)
        assert.deepEqual([written, opened], [[], []])
        await host.pick("Lunch with Anna")
        assert.deepEqual(opened, ["/tmp/event.ics"])
        assert.match(written[0], /DTSTART:20270102T213000Z\r\nDTEND:20270103T000000Z\r\nSUMMARY:Lunch with Anna\r\n/)
    })

    it("gives each event an id of its own", async () => {
        const { kernel, written } = start()
        for (const title of ["A", "A"]) await kernel.executeCommand("calendar.addEvent", whole(title, 3, 28))
        const [first, second] = written.map((text) => /UID:(.+)/.exec(text)?.[1])
        assert.ok(first && second && first !== second)
    })

    it("makes nothing of a text without a day, and says when a day is over", async () => {
        const { kernel, host, written } = start()
        kernel.enter({ query: "event Lunch" })
        await tick()
        assert.match(host.labels()[0], /Add a day or a time/)
        assert.equal(host.view.rows[0].enabled, false)
        await host.pick(0)
        assert.deepEqual(written, [])
        await host.type("event Lunch 2026-12-30")
        assert.match(host.view.rows[0].description, /All day · In the past/)
    })

    it("says so when the file cannot be written", async () => {
        const { kernel, host, opened } = start(() => null)
        await kernel.executeCommand("calendar.addEvent", whole("A", 3, 28))
        assert.match(host.alerts[0], /could not be written/)
        assert.deepEqual(opened, [])
    })
})
