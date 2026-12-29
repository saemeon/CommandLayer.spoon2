"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

// Stands for the settings window, which alone writes the person's file.
function writer(written) {
    return () => ({ name: "settingswindow", commands: [{ id: "settingswindow.set", run: (args) => { written.push(args) } }] })
}
const demo = (ran) => () => ({
    name: "demo",
    commands: [
        { id: "demo.left", title: "Left Half", category: "Window", run: (args) => { ran.push(["left", args]) } },
        { id: "demo.open", title: "Open", args: { app: { kind: "app" } }, palette: false, run: ({ app }) => { ran.push(["open", app.path]) } },
        { id: "demo.ask", title: "Ask ${query}", args: { query: { text: true } }, run: ({ query }) => { ran.push(["ask", query]) } },
        { id: "demo.find", title: "Find ${query}", args: { query: { text: true } }, run: ({ query }) => { ran.push(["find", query]) } },
    ],
    sources: { "demo.apps": { mode: "list", kinds: ["app"], pickers: ["root"], rows: () => [{ kind: "app", id: "x.mail", path: "/A/Mail.app", label: "Mail", command: "demo.open" }] } },
})

describe("aliases", () => {
    const start = (commands, ran = []) => ({ ran, ...setup([plugin("workbench"), plugin("aliases"), demo(ran)], { settings: JSON.stringify({ "aliases.commands": commands }) }) })

    it("puts the command first for its alias only, and once", async () => {
        const { kernel, host, ran } = start([{ alias: "zq", command: "demo.left" }])
        kernel.enter({ query: "" })
        host.presenter.onQuery("ZQ")
        await tick()
        assert.equal(host.view.rows[0].label, "Window: Left Half")
        host.presenter.onQuery("left")
        await tick()
        assert.equal(host.view.rows.filter((row) => row.label === "Window: Left Half").length, 1)
        host.presenter.onQuery("zq")
        await tick()
        host.presenter.onPick(0, [])
        await tick()
        assert.equal(ran[0][0], "left")
    })

    it("goes before a row that matches the text better", async () => {
        const { kernel, host } = start([{ alias: "mail", command: "demo.left" }])
        kernel.enter({ query: "" })
        host.presenter.onQuery("mail")
        await tick()
        assert.deepEqual(host.view.rows.slice(0, 2).map((row) => row.label), ["Window: Left Half", "Mail"])
    })

    it("names an alias for a command that does not exist", async () => {
        const { kernel, host } = start([{ alias: "zq", command: "demo.gone" }])
        kernel.enter({ query: "" })
        host.presenter.onQuery("zq")
        await tick()
        assert.ok(kernel.getProblems().some(({ message }) => message.includes('"zq": there is no command "demo.gone"')))
    })
})

describe("favorites", () => {
    it("adds a row, shows it first with its title, and removes it", async () => {
        const written = []
        const ran = []
        const plugins = [plugin("workbench"), plugin("favorites"), demo(ran), writer(written)]
        const first = setup(plugins)
        const mail = { kind: "app", id: "x.mail", path: "/A/Mail.app", label: "Mail", command: "demo.open" }
        await first.kernel.executeCommand("favorites.add", { row: mail })
        await first.kernel.executeCommand("favorites.add", { row: { kind: "picker", id: "commands", label: "Commands" } })
        assert.deepEqual(written[0], { key: "favorites.commands", value: [{ command: "demo.open", args: { app: { kind: "app", id: "x.mail", label: "Mail", path: "/A/Mail.app" } } }] })
        assert.deepEqual(written[1].value, [{ command: "quickOpen", args: { picker: "commands" } }])

        const { kernel, host } = setup(plugins, { settings: JSON.stringify({ "favorites.commands": [...written[0].value, "demo.left"] }) })
        kernel.enter({ query: "" })
        await tick()
        assert.deepEqual(host.view.rows.slice(0, 2).map((row) => row.label), ["Mail", "Window: Left Half"])
        assert.equal(host.view.rows.filter((row) => row.label === "Mail").length, 1)
        host.presenter.onPick(0, [])
        await tick()
        assert.deepEqual(ran.at(-1), ["open", "/A/Mail.app"])
        const offered = async (query) => {
            const made = setup(plugins, { settings: JSON.stringify({ "favorites.commands": written[0].value }), keybindings: '[{ "key": "cmd+k", "command": "quickOpen.showActions" }]' })
            made.kernel.enter({ query: "" })
            made.host.presenter.onQuery(query)
            await tick()
            made.kernel.press("cmd+k")
            await tick()
            return made.host.view.rows.map((row) => row.label).filter((label) => label.includes("Favorites"))
        }
        assert.deepEqual(await offered("mail"), ["Remove from Favorites"])
        assert.deepEqual(await offered("left"), ["Add to Favorites"])
        await kernel.executeCommand("favorites.remove", { row: mail })
        assert.deepEqual(written.at(-1).value, ["demo.left"])
    })
})

describe("the fallbacks", () => {
    const labels = async (settings) => {
        const { kernel, host, problems } = setup([plugin("workbench"), demo([])], { settings: JSON.stringify(settings) })
        kernel.enter({ query: "" })
        host.presenter.onQuery("qqzz")
        await tick()
        return { shown: host.view.rows.map((row) => row.label), problems }
    }

    it("offers the chosen commands in their order, and all without a choice", async () => {
        assert.deepEqual((await labels({})).shown, ["Ask qqzz", "Find qqzz"])
        assert.deepEqual((await labels({ "quickOpen.fallbacks": ["demo.find", "demo.ask"] })).shown, ["Find qqzz", "Ask qqzz"])
        assert.deepEqual((await labels({ "quickOpen.fallbacks": ["demo.find"] })).shown, ["Find qqzz"])
    })

    it("names a chosen command that takes no text", async () => {
        const { shown, problems } = await labels({ "quickOpen.fallbacks": ["demo.left", "demo.find"] })
        assert.ok(problems.some(({ message }) => message.includes('"demo.left" takes no text')))
        assert.deepEqual(shown, ["Find qqzz"])
    })
})

describe("a command that is off", () => {
    const open = async (query, settings) => {
        const { kernel, host, problems } = setup([plugin("workbench"), demo([])], { settings: JSON.stringify(settings) })
        kernel.enter({ query: "" })
        host.presenter.onQuery(query)
        await tick()
        return { labels: host.view.rows.map((row) => row.label), problems, kernel }
    }

    it("is in no list, and still runs by its id", async () => {
        const off = { "quickOpen.without": ["demo.left", "demo.ask", "demo.open"] }
        assert.ok((await open("left", {})).labels.includes("Window: Left Half"))
        assert.ok(!(await open("left", off)).labels.includes("Window: Left Half"))
        assert.ok(!(await open(">left", off)).labels.includes("Window: Left Half"))
        assert.deepEqual((await open("qqzz", off)).labels, ["Find qqzz"])
        // What a command opens is not the command.
        assert.ok((await open("mail", off)).labels.includes("Mail"))
        const ran = []
        await setup([plugin("workbench"), demo(ran)], { settings: JSON.stringify(off) }).kernel.executeCommand("demo.left")
        assert.equal(ran.length, 1)
    })

    it("is a mistake only when no plugin has it", async () => {
        const messages = async (settings) => (await open("", settings)).problems.map(({ message }) => message)
        assert.deepEqual(await messages({ "demo.enabled": false, "quickOpen.without": ["demo.left"] }), [])
        assert.ok((await messages({ "quickOpen.without": ["demo.gone"] })).some((message) => message.includes('there is no command "demo.gone"')))
    })
})

describe("the calendar", () => {
    const { meetingOf, readReminder } = plugin("calendar")
    const noon = new Date(2026, 11, 29, 12, 0).getTime()
    const minutes = (count) => noon + count * 60_000
    const event = (id, start, more = {}) => ({ id, title: id, start: minutes(start), end: minutes(start + 60), allDay: false, calendar: "Work", ...more })

    function start(events, granted = true) {
        const opened = []
        const asked = []
        const reminded = []
        const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { opened.push(target) } }] })
        const made = setup([plugin("workbench"), system, plugin("calendar")], {
            services: {
                calendar: { events: () => events, remind: (title, due) => { reminded.push([title, due]); return true } },
                permissions: { granted: () => granted, request: async (id) => { asked.push(id) } },
            },
        })
        made.host.time = noon
        return { ...made, opened, asked, reminded }
    }

    it("reads the time off the end of a reminder", () => {
        const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
        assert.deepEqual(readReminder("Tea in 20 min", noon), { title: "Tea", due: minutes(20) })
        assert.deepEqual(readReminder("Call Anna at 15:30", noon), { title: "Call Anna", due: at(29, 15, 30) })
        assert.deepEqual(readReminder("Call Anna at 3pm", noon), { title: "Call Anna", due: at(29, 15) })
        assert.deepEqual(readReminder("Post at 9", noon), { title: "Post", due: at(30, 9) })
        assert.deepEqual(readReminder("Post tomorrow", noon), { title: "Post", due: at(30, 9) })
        assert.deepEqual(readReminder("Post tomorrow at 14", noon), { title: "Post", due: at(30, 14) })
        assert.deepEqual(readReminder("Look at 10 houses", noon), { title: "Look at 10 houses" })
        assert.deepEqual(readReminder("Meet at 25:00", noon), { title: "Meet at 25:00" })
    })

    it("finds the address of a call in the place, the notes or the address", () => {
        assert.equal(meetingOf({ notes: "Join <https://us02web.zoom.us/j/1?pwd=a>" }), "https://us02web.zoom.us/j/1?pwd=a")
        assert.equal(meetingOf({ location: "https://meet.google.com/abc" }), "https://meet.google.com/abc")
        assert.equal(meetingOf({ notes: "https://example.com/zoom.us/", location: "Room 1" }), undefined)
    })

    it("lists what is not over, and joins the meeting whose start is nearest", async () => {
        const call = { url: "https://zoom.us/j/" }
        const { kernel, host, opened } = start([
            event("over", -120), event("running", -40, { url: "https://zoom.us/j/1" }), event("soon", 5, { url: "https://zoom.us/j/2" }),
            event("later", 12, { url: "https://zoom.us/j/3" }), event("evening", 300, call),
        ])
        kernel.enter({ query: "calendar " })
        await tick()
        assert.deepEqual(host.view.rows.map((row) => row.label), ["running", "soon", "later", "evening"])
        await kernel.executeCommand("calendar.joinNext")
        assert.deepEqual(opened, ["https://zoom.us/j/2"])
    })

    it("asks for access by a pick only, and adds no reminder without it", async () => {
        const { kernel, host, asked, reminded } = start([], false)
        kernel.enter({ query: "calendar " })
        await tick()
        assert.deepEqual([host.view.rows.map((row) => row.label), asked], [["Allow Access to Calendars…"], []])
        await kernel.executeCommand("calendar.addReminder", { text: "Tea in 20 min" })
        assert.deepEqual([asked, reminded], [["reminders"], []])
        assert.match(host.alerts.at(-1), /no access to Reminders/)
    })

    it("adds a reminder", async () => {
        const { kernel, reminded } = start([])
        await kernel.executeCommand("calendar.addReminder", { text: "Tea in 20 min" })
        assert.deepEqual(reminded, [["Tea", minutes(20)]])
    })
})

describe("the system actions", () => {
    function start(menus = []) {
        const ran = []
        const scripts = () => ({ name: "applescript", commands: [{ id: "applescript.run", run: ({ title }) => { ran.push(title) } }] })
        const menusOf = () => ({ name: "appmenus", commands: [{ id: "appmenus.select", run: ({ path }) => { ran.push(path) } }] })
        const context = () => ({ name: "front", context: { frontmostAppID: () => "x.app", frontmostAppName: () => "X" } })
        return { ran, ...setup([plugin("workbench"), plugin("system"), scripts, menusOf, context], { services: { menus: { items: () => menus } } }) }
    }

    for (const [id, title] of [["restart", "Restart"], ["shutDown", "Shut Down"], ["logOut", "Log Out"], ["emptyTrash", "Empty Trash"]]) {
        it(`asks before ${title}`, async () => {
            for (const [answer, expected] of [[1, []], [0, [title]]]) {
                const { kernel, host, ran } = start()
                const done = kernel.executeCommand(`system.${id}`)
                await tick()
                assert.deepEqual([host.view.rows.map((row) => row.label), ran], [["Yes", "No"], []])
                host.presenter.onPick(answer, [])
                await done
                assert.deepEqual(ran, expected)
            }
        })
    }

    it("starts dictation from the menu of the app in front, and says when there is none", async () => {
        const { kernel, ran } = start([{ title: "Edit", items: [{ title: "Copy" }, { title: "Start Dictation…" }] }])
        await kernel.executeCommand("system.startDictation")
        assert.deepEqual(ran, [["Edit", "Start Dictation…"]])
        const none = start([{ title: "Edit", items: [{ title: "Copy" }] }])
        await none.kernel.executeCommand("system.startDictation")
        assert.match(none.host.alerts.at(-1), /X has no dictation/)
    })
})
