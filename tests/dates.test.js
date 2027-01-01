"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const { readQuestion, weekOf } = plugin("dates")
const { parseExpression } = plugin("calculator")

// A Friday.
const noon = new Date(2027, 0, 1, 12, 0).getTime()
const day = (year, month, date) => new Date(year, month - 1, date).getTime()
const ask = (text, now = noon) => readQuestion(text, now)

function launcher() {
    const copied = []
    const system = () => ({ name: "system", commands: [{ id: "system.copy", run: ({ text }) => { copied.push(text) } }] })
    const made = setup([plugin("workbench"), plugin("calculator"), plugin("dates"), system])
    made.host.time = noon
    return { ...made, copied }
}

describe("dates in the search field", () => {
    it("adds to a date and takes off", () => {
        const cases = {
            "today + 30 days": [2027, 1, 31], "Today+30d": [2027, 1, 31], "tomorrow - 1 week": [2026, 12, 26], "2027-01-31 + 1 month": [2027, 2, 28],
            "29 feb 2028 + 1 year": [2029, 2, 28], "1.3.2027 - 1 day": [2027, 2, 28], "march 1, 2028 - 1 day =": [2028, 2, 29], "friday + 2 weeks": [2027, 1, 22],
            "today + 1 month - 3 days": [2027, 1, 29], "25 december + 1 day": [2027, 12, 26],
        }
        for (const [text, [year, month, date]] of Object.entries(cases)) assert.deepEqual(ask(text), { day: day(year, month, date) }, text)
        assert.deepEqual(ask("now + 90 min"), { moment: noon + 90 * 60_000 })
        assert.deepEqual(ask("now - 2 hours"), { moment: noon - 120 * 60_000 })
    })

    it("counts days by the calendar, to the next or from the last day of a name", () => {
        const days = (text, now) => /** @type {any} */ (ask(text, now))?.days
        assert.equal(days("days until 24 december"), 357)
        assert.equal(days("days until 2027-01-01"), 0)
        assert.equal(days("days to 31 dec", new Date(2027, 0, 1, 23, 59).getTime()), 364)
        assert.equal(days("days since 24 dec"), 8)
        assert.equal(days("days since 2026-01-01"), 365)
        // With 29 February 2028 in between.
        assert.equal(days("days until 3 march", day(2027, 3, 4)), 365)
        assert.equal(days("days until friday"), 7)
        assert.equal(days("2027-03-01 - 2027-01-01"), 59)
        assert.equal(days("1.1.2026 - 1.1.2027"), -365)
        // Clocks change in between, in most zones.
        assert.equal(days("2027-07-01 - today"), 181)
    })

    it("knows the week by ISO 8601, both ways", () => {
        // The ends of these years are the examples of the standard.
        for (const [date, year, week] of [["2005-01-01", 2004, 53], ["2007-12-31", 2008, 1], ["2008-12-29", 2009, 1], ["2010-01-03", 2009, 53], ["2026-12-31", 2026, 53], ["2027-01-04", 2027, 1]]) {
            const [y, m, d] = date.split("-").map(Number)
            assert.deepEqual(weekOf(new Date(y, m - 1, d)), { year, week }, date)
            assert.deepEqual(/** @type {any} */ (ask(`week of ${date}`)).week, week, date)
        }
        const now = { week: 53, year: 2026, monday: day(2026, 12, 28) }
        for (const text of ["week number", "iso week", "week of today", "kw today"]) assert.deepEqual(ask(text), now, text)
        assert.deepEqual(ask("cw 12 2027"), { week: 12, year: 2027, monday: day(2027, 3, 22) })
        assert.deepEqual(ask("kw12/2027"), { week: 12, year: 2027, monday: day(2027, 3, 22) })
        assert.deepEqual(ask("cw 12"), { week: 12, year: 2027, monday: day(2027, 3, 22) })
        assert.deepEqual(ask("cw 53"), now)
        assert.deepEqual(ask("cw 1", day(2027, 2, 1)), { week: 1, year: 2027, monday: day(2027, 1, 4) })
        // 2027 has 52 weeks.
        for (const text of ["cw 53 2027", "cw 0", "cw 60"]) assert.equal(ask(text), null, text)
    })

    it("turns Unix time into a date and back", () => {
        assert.deepEqual(ask("unix 1700000000"), { moment: Date.UTC(2023, 10, 14, 22, 13, 20), inUTC: true })
        assert.deepEqual(ask("epoch 1700000000000"), { moment: Date.UTC(2023, 10, 14, 22, 13, 20), inUTC: true })
        assert.deepEqual(ask("unix"), { unix: noon / 1000, at: noon })
        assert.deepEqual(ask("unix time now"), { unix: noon / 1000, at: noon })
        assert.deepEqual(ask("unix 2027-01-01 12:00"), { unix: noon / 1000, at: noon })
        assert.equal(ask("unix 2027-01-01 25:00"), null)
    })

    it("tells the time in a city and changes one from a city to another", () => {
        assert.deepEqual(ask("time in Tokyo"), { moment: noon, zone: "Asia/Tokyo" })
        assert.deepEqual(ask("now in san francisco"), { moment: noon, zone: "America/Los_Angeles" })
        assert.deepEqual(ask("15:30 in new york"), { moment: new Date(2027, 0, 1, 15, 30).getTime(), zone: "America/New_York" })
        assert.deepEqual(ask("9:00 new york in zurich", Date.UTC(2027, 0, 1, 12)), { moment: Date.UTC(2027, 0, 1, 14), zone: "Europe/Zurich", fromZone: "America/New_York" })
        // In summer New York is four hours behind UTC, and between the two changes of March too.
        assert.deepEqual(ask("9am new york to zurich", Date.UTC(2027, 6, 1, 12)), { moment: Date.UTC(2027, 6, 1, 13), zone: "Europe/Zurich", fromZone: "America/New_York" })
        assert.deepEqual(ask("9am new york to zurich", Date.UTC(2027, 2, 20, 12)), { moment: Date.UTC(2027, 2, 20, 13), zone: "Europe/Zurich", fromZone: "America/New_York" })
        // The day is that of the other city: in Tokyo it is the 2nd already.
        assert.deepEqual(ask("1:00 tokyo in utc", Date.UTC(2027, 0, 1, 20)), { moment: Date.UTC(2027, 0, 1, 16), zone: "UTC", fromZone: "Asia/Tokyo" })
    })

    it("leaves every other text alone", () => {
        const texts = [
            "", "today", "now", "now playing", "week", "week 12", "weekly review", "days", "days of thunder", "days until", "days until we meet", "may", "may 5", "march", "friday",
            "monday - friday", "1 may - 5 may", "time", "time in", "time in motion", "screen time", "time machine", "now in theaters", "5 in to cm", "3 in tokyo", "25:00 in tokyo", "13pm in tokyo",
            "unix shell", "unix permissions", "epoch times", "unixodbc", "kw", "cw", "iso", "iso week plan", "today + 3", "today + 3 hours", "today + x days", "30 feb 2027 + 1 day", "2027-13-01 + 1 day",
            "2027-01-15", "1700000000", "report - 2027-01-15", "+ 30 days", "safari", "meeting today - 2 days", "x".repeat(5000), `${"1 day + ".repeat(500)}`,
        ]
        for (const text of texts) assert.equal(ask(text), null, text.slice(0, 40))
    })

    it("does not let bc take a date for a sum", () => {
        for (const text of ["2027-03-01 - 2027-01-01", "1.3.2027 - 1.1.2027"]) assert.equal(parseExpression(text), null, text)
        assert.equal(parseExpression("2027-3-1"), "2027-3-1")
    })

    it("shows one row at once, and copies what it says", async () => {
        const { kernel, host, problems, copied } = launcher()
        assert.deepEqual(problems, [])
        kernel.enter({ query: "" })
        const shown = async (text) => { await host.type(text); return host.view.rows.filter((row) => row.kind === "number").map((row) => [row.label, row.description]) }
        assert.deepEqual((await shown("days since 2026-12-24")).map(([label]) => label), ["8 days"])
        assert.deepEqual((await shown("weeks until 2027-01-10")).map(([label]) => label), ["1 week 2 days"])
        assert.deepEqual((await shown("week number")).map(([label]) => label), ["Week 53, 2026"])
        assert.deepEqual((await shown("unix 2027-01-01")).map(([label]) => label), [String(day(2027, 1, 1) / 1000)])
        assert.match((await shown("today + 30 days"))[0].join(" "), /31.*In 30 days · week 4|January 31.*In 30 days · week 4/)
        assert.match((await shown("12:00 utc in kathmandu"))[0].join(" "), /(?:05|17):45.*Kathmandu.*UTC\+5:45.*12:00.*in UTC/)
        assert.deepEqual(await shown("wiki"), [])
        await shown("days since 2026-12-24")
        await host.pick("8 days")
        await tick()
        assert.deepEqual(copied, ["8 days"])
    })
})
