"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const NAMES = ["workbench", "media", "windows", "context", "keepawake", "shortcuts", "processes", "systemsettings"]

function launcher({ settings = "{}", isList = false } = {}) {
    const given = JSON.parse(settings)
    // Home is a list; a person can have its tiles.
    if (!isList) given.pickers = { ...given.pickers, home: { presenter: "keyPanel", ...given.pickers?.home } }
    const pressed = []
    const services = {
        systemKeyStroke: (key) => { pressed.push(key) }, after: (seconds, fn) => fn(), home: "/Users/me", expand: (path) => path,
        fs: { isDirectory: () => false, modified: () => 0, read: () => null, exists: () => false, list: () => [] },
    }
    const made = setup(NAMES.map(plugin), { services, settings: JSON.stringify(given) })
    const panel = made.host.presenters.keyPanel
    const press = async (letter) => { panel.onPick(panel.view.rows.findIndex((row) => row.mnemonic === letter), []); await tick() }
    return Object.assign(made, { panel, press, pressed })
}

describe("Home", () => {
    it("as tiles has a key and an icon for each view", async () => {
        const { kernel, panel, problems } = launcher()
        assert.deepEqual(problems, [])
        kernel.executeCommand("workbench.showHome")
        await tick()
        assert.deepEqual(panel.view.rows.map((row) => `${row.mnemonic} ${row.label}`),
            ["m Media", "w Window", "c Context", "r Recent", "k Keep Awake", "s Shortcuts", "p Processes", "y System Settings", "a All Commands"])
        assert.ok(panel.view.rows.every((row) => row.icon))
    })

    it("goes down to a panel or a list with one key, and up again a level at a time", async () => {
        const { kernel, host, panel, press, pressed } = launcher()
        kernel.executeCommand("workbench.showHome")
        await tick()
        await press("m")
        assert.equal(panel.view.placeholder, "Media")
        await press("k")
        assert.deepEqual(pressed, ["SOUND_UP"])
        panel.onDismiss("escape")
        await tick()
        assert.equal(panel.view.placeholder, "Home")
        await press("a")
        assert.deepEqual([panel.view, host.visible], [null, true])
        await host.escape()
        await tick()
        assert.deepEqual([panel.view.placeholder, host.visible], ["Home", false])
        kernel.escape()
        await tick()
        assert.equal(kernel.isOpen(), false)
    })

    it("is a list with the same hierarchy as shipped", async () => {
        const { kernel, host, panel, problems } = launcher({ isList: true })
        assert.deepEqual(problems, [])
        kernel.executeCommand("workbench.showHome")
        await tick()
        assert.deepEqual([panel.view, host.visible, host.labels().at(-1)], [null, true, "All Commands"])
        await host.pick("All Commands")
        assert.equal(host.view.placeholder, "Run a command")
        await host.escape()
        await tick()
        assert.equal(host.labels().at(-1), "All Commands")
    })

    it("leaves out a view whose plugin is off, and shows the person's own list", async () => {
        const off = launcher({ settings: '{ "media.enabled": false }' })
        assert.deepEqual(off.problems, [])
        off.kernel.enter({ picker: "home" })
        await tick()
        assert.equal(off.panel.view.rows[0].label, "Window")
        const own = launcher({ settings: '{ "pickers": { "home": { "commands": [{ "picker": "recent", "title": "Lately" }, "media.mute", { "picker": "gone" }] } } }' })
        assert.deepEqual(own.problems.map((entry) => entry.message), ['there is no picker "gone"'])
        own.kernel.enter({ picker: "home" })
        await tick()
        assert.deepEqual(own.panel.view.rows.map((row) => row.label), ["Lately", "Mute"])
    })
})

describe("the next event in the empty launcher", () => {
    const noon = new Date(2026, 11, 29, 12, 0).getTime()
    const minutes = (count) => noon + count * 60_000
    const event = (id, start, more = {}) => ({ id, title: id, start: minutes(start), end: minutes(start + 60), allDay: false, calendar: "Work", ...more })
    const call = { url: "https://zoom.us/j/1" }

    function start(events, { granted = true, settings = "{}" } = {}) {
        const opened = []
        const scripts = []
        const waiting = []
        const made = setup([
            plugin("workbench"), plugin("calendar"), plugin("favorites"),
            () => ({ name: "system", commands: [{ id: "system.open", title: "Open", run: ({ target }) => { opened.push(target) } }] }),
            () => ({ name: "applescript", commands: [{ id: "applescript.run", run: ({ title }) => { scripts.push(title) } }] }),
        ], { settings, services: {
            calendar: { reads: 0, events() { this.reads++; if (!granted) throw new Error("no access"); return events } },
            permissions: { granted: () => granted, request: () => { throw new Error("not to be asked for") } },
            after: (seconds, fn) => { waiting.push(fn) },
        } })
        made.host.time = noon
        const open = async () => { made.kernel.enter({ query: "" }); await tick() }
        const read = async () => { for (const fn of waiting.splice(0)) fn(); await tick() }
        const first = () => { const [row] = made.host.view.rows; return row.section === "Next Event" ? [row.label, row.description.split(" · ")[0]] : null }
        return { ...made, opened, scripts, waiting, open, read, first }
    }

    it("is drawn without waiting for the calendar, and at once from the second time", async () => {
        const { host, kernel, problems, open, read, first, waiting } = start([event("Standup", 5, call)])
        assert.deepEqual(problems, [])
        await open()
        assert.deepEqual([first(), host.calendar.reads, host.visible], [null, 0, true])
        await read()
        assert.deepEqual([first(), host.calendar.reads], [["Standup", "In 5 min"], 1])
        kernel.hide()
        host.time = minutes(6)
        await open()
        assert.deepEqual([first(), host.calendar.reads, waiting.length], [["Standup", "Now"], 1, 1])
        // What is read and the same asks for nothing more.
        await read()
        assert.deepEqual([first(), host.calendar.reads, waiting.length], [["Standup", "Now"], 2, 0])
    })

    it("leads the favorites, joins the call, and shows an event without one in the calendar", async () => {
        const made = start([event("Standup", 5, call)], { settings: '{ "favorites.commands": ["system.open"] }' })
        await made.open()
        await made.read()
        assert.deepEqual(made.host.view.rows.slice(0, 2).map((row) => row.section), ["Next Event", "Favorites"])
        await made.host.pick("Standup")
        assert.deepEqual([made.opened, made.scripts], [["https://zoom.us/j/1"], []])
        const lunch = start([event("Lunch", -10)])
        await lunch.open()
        await lunch.read()
        await lunch.host.pick("Lunch")
        assert.deepEqual([lunch.opened, lunch.scripts], [[], ["Show in Calendar"]])
    })

    it("is the one whose start is nearest, and no other", async () => {
        const shown = async (...events) => { const made = start(events); await made.open(); await made.read(); return made.first()?.[0] ?? null }
        assert.equal(await shown(event("Long", -50), event("Soon", 5), event("Later", 14)), "Soon")
        assert.equal(await shown(event("Room", 5), event("Call", 5, call)), "Call")
        assert.equal(await shown(event("Over", -60), event("Far", 16), event("Holiday", -720, { allDay: true, end: minutes(720) })), null)
    })

    it("goes when something is typed", async () => {
        const { host, open, read } = start([event("Standup", 5, call)])
        await open()
        await read()
        await host.type("stand")
        assert.equal(host.labels().includes("Standup"), false)
        await host.type("")
        assert.equal(host.labels()[0], "Standup")
    })

    it("says nothing without the permission, and reads nothing when it is off", async () => {
        const denied = start([event("Standup", 5)], { granted: false })
        await denied.open()
        await denied.read()
        assert.deepEqual([denied.first(), denied.host.calendar.reads, denied.host.alerts, denied.host.labels().some((label) => label.includes("Allow"))], [null, 0, [], false])
        const off = start([event("Standup", 5)], { settings: '{ "calendar.showNext": false }' })
        await off.open()
        assert.deepEqual([off.first(), off.waiting.length], [null, 0])
    })
})
