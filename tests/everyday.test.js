"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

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

describe("run without history", () => {
    const start = () => {
        const told = []
        const ran = []
        const birds = () => ({
            name: "birds", commands: [{ id: "birds.sing", title: "Sing", category: "Birds", args: { bird: { kind: "bird" } }, run: ({ bird }) => { ran.push(bird.label) } }], picked: (pick) => told.push(pick.command),
            sources: { birds: { mode: "list", pickers: ["root"], rows: () => ["Heron", "Wren"].map((name) => ({ kind: "bird", id: name, label: name, command: "birds.sing" })) } },
        })
        const made = setup([plugin("workbench"), plugin("ranking"), birds], { keybindings: '[{ "key": "cmd+k", "command": "quickOpen.showActions" }, { "key": "alt+enter", "command": "quickOpen.acceptWithoutHistory" }]' })
        const open = async (text) => { made.kernel.enter(); await tick(); await made.host.type(text) }
        return { ...made, told, ran, open, kept: () => JSON.stringify(made.host.saved ?? {}) }
    }

    it("runs the row from its actions and keeps nothing of it", async () => {
        const made = start()
        await made.open("wren")
        made.kernel.press("cmd+k")
        await tick()
        await made.host.pick("Run without History")
        await tick()
        assert.deepEqual([made.ran, made.told], [["Wren"], []])
        assert.doesNotMatch(made.kept(), /wren|Without/i)
        await made.open("wren")
        await made.host.pick("Wren")
        assert.deepEqual(made.told, ["birds.sing"])
        assert.match(made.kept(), /Wren/)
    })

    it("can have a key", async () => {
        const made = start()
        await made.open("heron")
        made.kernel.press("alt+enter")
        await tick()
        await tick()
        assert.deepEqual([made.ran, made.told, made.host.visible], [["Heron"], [], false])
        assert.doesNotMatch(made.kept(), /heron/i)
    })
})

describe("the right arrow", () => {
    it("adds the grey letters first, and opens the commands on a row when there are none", async () => {
        const paths = () => ({ name: "paths", commands: [{ id: "paths.open", title: "Open Path", args: { path: { kind: "path" } }, run: () => {} }], sources: { paths: { mode: "search", pickers: ["root"],
            rows: (query) => query ? [{ kind: "path", id: "1", label: "Documents", completion: "~/Documents/" }] : [] } } })
        const { host, kernel } = setup([plugin("workbench"), paths])
        kernel.enter()
        await host.type("~/Doc")
        const right = async (text) => { const isTaken = kernel.pressInField("right", { text, from: text.length, length: 0 }); await tick(); return isTaken }
        assert.deepEqual([await right("~/Doc"), host.view.query], [true, "~/Documents/"])
        assert.deepEqual([await right("~/Documents/"), host.view.placeholder], [true, "Commands for Documents"])
    })
})

describe("aliases", () => {
    it("offers Add Search Words on a row, and not for a text that finds nothing", async () => {
        const { host, kernel } = setup([plugin("workbench"), plugin("aliases"), demo([])])
        kernel.enter()
        await tick()
        await host.type("zzqqy")
        assert.equal(host.labels().some((label) => label.includes("Add Search Words")), false)
        await host.type("mail")
        kernel.press("cmd+k")
        await tick()
        assert.equal(host.labels().some((label) => label.includes("Add Search Words…")), true)
    })

    it("adds words that a row is found by, to those it has", async () => {
        const written = []
        const window = () => ({ name: "settingswindow", commands: [{ id: "settingswindow.set", run: (args) => { written.push(args) } }] })
        const made = setup([plugin("workbench"), plugin("aliases"), window, demo([])], { settings: '{ "quickOpen.synonyms": ["bill, invoice", "Speed Meter, stats"] }' })
        await made.kernel.executeCommand("aliases.addSearchWords", { row: { label: "Speed Meter", command: "x" }, words: "cpu,  stats " })
        await made.kernel.executeCommand("aliases.addSearchWords", { row: { label: "Paint", command: "x" }, words: "draw" })
        assert.deepEqual(written.map(({ key, value }) => [key, value]), [
            ["quickOpen.synonyms", ["bill, invoice", "Speed Meter, stats, cpu"]], ["quickOpen.synonyms", ["bill, invoice", "Speed Meter, stats", "Paint, draw"]],
        ])
    })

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

    it("finds an app as the row it is, once, and opens it", async () => {
        const app = { kind: "app", id: "x.mail", label: "Mail", path: "/A/Mail.app" }
        const { kernel, host, ran } = start([{ alias: "post", command: "demo.open", args: { app } }])
        kernel.enter({ query: "" })
        host.presenter.onQuery("post")
        await tick()
        assert.deepEqual([host.view.rows[0].label, host.view.rows[0].kind, host.view.rows[0].description], ["Mail", "app", "Alias post"])
        assert.equal(host.view.rows.filter((row) => row.label === "Mail").length, 1)
        host.presenter.onPick(0, [])
        await tick()
        assert.deepEqual(ran, [["open", "/A/Mail.app"]])
    })

    it("gives the text after an alias to the command", async () => {
        const { kernel, host, ran } = start([{ alias: "sx", command: "demo.ask" }, { alias: "lh", command: "demo.left" }, { alias: "c", command: "quickOpen", args: { picker: "commands" } }])
        kernel.enter()
        await host.type("SX Hello World")
        assert.deepEqual([host.view.rows[0].label, host.view.rows[0].description], ["Ask Hello World", "Alias sx"])
        // One that takes no text, and a word that only begins with an alias, are no alias.
        await host.type("lh hello")
        assert.equal(host.view.rows.some(({ description }) => description === "Alias lh"), false)
        await host.type("sxhello")
        assert.equal(host.view.rows.some(({ description }) => description === "Alias sx"), false)
        await host.type("c left")
        await host.pick(host.view.rows[0].label)
        assert.deepEqual([host.view.query, host.labels()], [">left", ["Window: Left Half"]])
        kernel.hide()
        kernel.enter()
        await host.type("sx Hello World")
        host.presenter.onPick(0, [])
        await tick()
        assert.deepEqual(ran, [["ask", "Hello World"]])
    })

    it("finds a row by the beginning of its alias, and shows it only while something is typed", async () => {
        const { kernel, host } = start([{ alias: "zqx", command: "demo.left" }, { alias: "zqy", command: "demo.ask", args: { query: "fixed" } }])
        kernel.enter()
        await tick()
        assert.equal(host.view.rows.some(({ description }) => /^Alias/.test(description ?? "")), false)
        await host.type("zq")
        assert.deepEqual(host.labels(), ["Window: Left Half", "Ask …"])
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

describe("moving a favorite", () => {
    const FILE = `{
    // Mine, from top to bottom.
    "favorites.commands": [
        "demo.left", // the first place
        "gone.command",
        { "command": "demo.open", "args": { "app": { "kind": "app", "id": "x.mail", "label": "Mail", "path": "/A/Mail.app" } } },
        "demo.more"
    ],
    "quickOpen.compact": false
}
`
    const more = () => ({ name: "demo.more", commands: [{ id: "demo.more", title: "More", run: () => {} }] })
    // The person's file is a text here, and the real settings window writes it.
    function start() {
        const timers = []
        const files = { "settings.json": FILE }
        const made = setup([plugin("workbench"), plugin("favorites"), plugin("settingswindow"), demo([]), more], {
            settings: FILE, keybindings: '[{ "key": "cmd+k", "command": "quickOpen.showActions" }, { "key": "alt+up", "command": "favorites.moveUp" }]',
            services: {
                after: (seconds, fn) => { timers.push(fn) }, userDir: () => "/u", readUserFile: (name) => files[name] ?? null, writeUserFile: (name, text) => { files[name] = text; return true },
                settingsWindow: { connect: () => {}, disconnect: () => {}, open: () => true },
            },
        })
        const act = async (label, action) => {
            made.host.highlight(label)
            made.kernel.press("cmd+k")
            await tick()
            await made.host.pick(action)
            await tick()
        }
        return {
            ...made, files, act, open: async () => { made.kernel.enter({ query: "" }); await tick() },
            pass: async () => { for (const fn of timers.splice(0)) fn(); await tick() },
            favorites: () => made.host.view.rows.filter((row) => row.section === "Favorites").map((row) => row.label),
            highlighted: () => made.host.view.rows[made.host.view.selected].label,
            order: () => JSON.parse(files["settings.json"].replace(/\/\/.*/g, ""))["favorites.commands"].map((each) => each.command ?? each),
        }
    }
    it("keeps the list open on the same row, and writes the file once it has closed", async () => {
        const made = start()
        await made.open()
        assert.deepEqual(made.favorites(), ["Window: Left Half", "Mail", "More"])
        await made.act("More", "Move Favorite Up")
        assert.deepEqual([made.favorites(), made.highlighted(), made.kernel.isOpen()], [["Window: Left Half", "More", "Mail"], "More", true])
        await made.act("More", "Move Favorite Up")
        assert.deepEqual([made.favorites(), made.highlighted()], [["More", "Window: Left Half", "Mail"], "More"])
        await made.pass()
        assert.equal(made.files["settings.json"], FILE)
        await made.host.escape()
        await made.pass()
        assert.deepEqual(made.order(), ["demo.more", "demo.left", "gone.command", "demo.open"])
        for (const kept of ["// Mine, from top to bottom.", "// the first place", '"quickOpen.compact": false']) assert.ok(made.files["settings.json"].includes(kept), kept)
    })

    it("moves down, and past one that has no row", async () => {
        const made = start()
        await made.open()
        await made.act("Window: Left Half", "Move Favorite Down")
        assert.deepEqual([made.favorites(), made.highlighted()], [["Mail", "Window: Left Half", "More"], "Window: Left Half"])
        await made.host.escape()
        await made.pass()
        assert.deepEqual(made.order(), ["gone.command", "demo.open", "demo.left", "demo.more"])
    })

    it("does nothing at the ends", async () => {
        const made = start()
        await made.open()
        await made.act("Window: Left Half", "Move Favorite Up")
        await made.act("More", "Move Favorite Down")
        assert.deepEqual([made.favorites(), made.highlighted(), made.kernel.isOpen()], [["Window: Left Half", "Mail", "More"], "More", true])
        await made.host.escape()
        await made.pass()
        assert.equal(made.files["settings.json"], FILE)
    })

    it("is offered on a favorite only", async () => {
        const made = start()
        await made.open()
        const moves = async (label) => {
            made.host.highlight(label)
            made.kernel.press("cmd+k")
            await tick()
            const found = made.host.labels().filter((each) => each.startsWith("Move Favorite"))
            await made.host.escape()
            return found
        }
        assert.deepEqual(await moves("Mail"), ["Move Favorite Up", "Move Favorite Down"])
        const other = made.host.labels().find((label) => !made.favorites().includes(label))
        assert.deepEqual(await moves(other), [])
    })

    it("keeps the new order when a favorite is removed next", async () => {
        const made = start()
        await made.open()
        await made.act("More", "Move Favorite Up")
        await made.act("Mail", "Remove from Favorites")
        await made.pass()
        assert.deepEqual(made.order(), ["demo.left", "gone.command", "demo.more"])
    })

    it("writes the order when the launcher loads again before it has closed", async () => {
        const made = start()
        await made.open()
        await made.act("More", "Move Favorite Up")
        made.kernel.stop()
        await tick()
        assert.deepEqual(made.order(), ["demo.left", "gone.command", "demo.more", "demo.open"])
    })

    it("moves one step by a key, which closes the launcher", async () => {
        const made = start()
        await made.open()
        made.host.highlight("More")
        made.kernel.press("alt+up")
        await tick()
        await made.pass()
        assert.deepEqual([made.kernel.isOpen(), made.order()], [false, ["demo.left", "gone.command", "demo.more", "demo.open"]])
    })
})

describe("submenus as favorites", () => {
    const submenus = () => ({
        name: "sub", commands: [{ id: "sub.go", title: "Go", run() {} }, { id: "sub.ask", title: "Ask", prefix: "ask ", args: { text: { text: true } }, run() {} }],
        pickers: [{ name: "sub.menu", title: "Menu" }, { name: "sub.other", title: "Other" }, { name: "sub.list", title: "List", prefix: "list " }],
        sources: {
            "sub.entries": { mode: "list", pickers: ["root"], rows: () => ["menu", "other"].map((name) => ({ key: `picker:sub.${name}`, label: name, picker: `sub.${name}`, icon: { symbol: "play" } })) },
            "sub.rows": { mode: "list", pickers: ["sub.menu", "sub.other", "sub.list"], rows: () => [{ label: "Inside", command: "sub.go" }] },
        },
        keybindings: [{ key: "ctrl+alt+k m", command: "sub.go", global: true }],
    })
    const made = (settings, written = []) => setup([plugin("workbench"), plugin("ranking"), plugin("favorites"), plugin("keypanel"), submenus, writer(written)], { settings: JSON.stringify(settings) })

    it("keep their name and icon, and escape leads back", async () => {
        const written = []
        const { kernel } = made({}, written)
        const add = async (row) => { await kernel.executeCommand("favorites.add", { row }); return written.at(-1).value }
        const menu = await add({ label: "Menu", picker: "sub.menu", icon: { symbol: "play" } })
        const group = await add({ kind: "command", label: "Tools", keys: "ctrl+alt+k", icon: { symbol: "ellipsis" } })
        assert.deepEqual(menu, [{ command: "quickOpen", args: { picker: "sub.menu" }, icon: { symbol: "play" } }])
        assert.deepEqual(await add({ kind: "picker", id: "sub.ask", label: "Ask", command: "quickOpen", args: { query: "ask " } }), ["sub.ask"])

        const { host, kernel: next } = made({ "favorites.commands": [...menu, ...group, { command: "quickOpen", args: { picker: "sub.list" } }] })
        next.enter()
        await tick()
        assert.deepEqual(host.view.rows.slice(0, 3).map((row) => [row.label, row.icon.symbol]), [["Menu", "play"], ["Tools", "ellipsis"], ["List", "magnifyingglass"]])
        assert.equal(host.view.rows.filter((row) => /^menu$/i.test(row.label)).length, 1)
        host.presenter.onPick(0, [])
        await tick()
        assert.deepEqual(host.view.rows.map((row) => row.label), ["Inside"])
        host.presenter.onDismiss("escape")
        await tick()
        assert.equal(host.view.rows[0].label, "Menu")
        host.presenter.onPick(2, [])
        await tick()
        assert.equal(host.view.query, "list ")
    })

    it("open the keys of a group", async () => {
        const { host, kernel } = made({ "favorites.commands": [{ command: "quickOpen", args: { keys: "ctrl+alt+k" }, title: "Tools" }] })
        kernel.enter()
        await tick()
        host.presenter.onPick(0, [])
        await tick()
        assert.deepEqual(host.presenters.keyPanel.view.rows.map((row) => row.label), ["Go"])
    })

    it("are not offered for a submenu of one entry", async () => {
        const { whatRuns } = require("../CommandLayer.spoon2/lib/whatruns.js")
        const cl = { getPickers: () => [{ name: "sub.menu" }], getCommands: () => [] }
        assert.deepEqual(whatRuns(cl, { picker: "sub.menu" }), { name: "sub.menu" })
        assert.equal(whatRuns(cl, { picker: "sub.menu", args: { entry: "a" } }), null)
    })

    it("move up with use, like commands", async () => {
        const { host, kernel } = made({ "quickOpen.preserveInput": 0 })
        const order = async () => {
            kernel.enter()
            await tick()
            return host.view.rows.map((row) => row.label).filter((label) => ["menu", "other"].includes(label))
        }
        assert.deepEqual(await order(), ["menu", "other"])
        host.presenter.onPick(host.view.rows.findIndex((row) => row.label === "other"), [])
        await tick()
        kernel.hide()
        await tick()
        assert.deepEqual(await order(), ["other", "menu"])
    })
})

describe("things as favorites", () => {
    it("keep a settings pane as the row it is, with its icon and its actions", async () => {
        const { parsePanes } = plugin("systemsettings")
        const written = []
        const id = "com.apple.Displays-Settings.extension"
        const exec = async () => ({ code: 0, stdout: JSON.stringify([{ id, localisedName: "Displays" }]), stderr: "" })
        assert.equal(parsePanes((await exec()).stdout)[0].name, "Displays")
        const plugins = [plugin("workbench"), plugin("favorites"), plugin("systemsettings"), writer(written)]
        const keybindings = '[{ "key": "cmd+k", "command": "quickOpen.showActions" }]'
        const show = async (settings) => {
            const made = setup(plugins, { settings: JSON.stringify(settings), keybindings, services: { exec } })
            made.kernel.enter({ query: "" })
            made.host.presenter.onQuery("displ")
            await tick()
            await tick()
            return made
        }
        const { kernel, host } = await show({})
        assert.equal(host.view.rows[0].label, "Displays")
        kernel.press("cmd+k")
        await tick()
        const at = host.view.rows.findIndex((row) => row.label.includes("Add to Favorites"))
        assert.ok(at >= 0)
        host.presenter.onPick(at, [])
        await tick()
        const pane = { kind: "systemSettingsPane", id, url: `x-apple.systempreferences:${id}`, label: "Displays" }
        assert.deepEqual(written[0].value, [{ command: "systemsettings.openPane", args: { pane }, icon: { symbol: "display" } }])

        const next = await show({ "favorites.commands": written[0].value })
        assert.deepEqual(next.host.view.rows.filter((row) => row.label === "Displays").map((row) => row.icon), [{ symbol: "display" }])
        const plain = await show({ "favorites.commands": [{ command: "systemsettings.openPane", args: { pane } }] })
        plain.host.presenter.onQuery("")
        await tick()
        assert.deepEqual(plain.host.view.rows[0].icon, { symbol: "gear" })
        next.kernel.press("cmd+k")
        await tick()
        const labels = next.host.view.rows.map((row) => row.label)
        assert.ok(labels.some((label) => label.includes("Remove from Favorites")) && labels.some((label) => label.includes("Copy URL")))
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

describe("the reminders", () => {
    const noon = new Date(2026, 11, 29, 12, 0).getTime()
    const at = (day, hour = 0) => new Date(2026, 11, day, hour).getTime()

    async function start({ granted = true, complete = undefined } = {}) {
        const asked = []
        const completed = []
        let open = [
            { id: "someday", title: "Someday", list: "Home", allDay: false, repeats: false },
            { id: "later", title: "Later", list: "Home", due: at(31, 9), allDay: false, repeats: true },
            { id: "allday", title: "All day", list: "Work", due: at(29), allDay: true, repeats: false },
            { id: "evening", title: "Evening", list: "Work", due: at(29, 18), allDay: false, repeats: false },
            { id: "morning", title: "Morning", list: "Work", due: at(29, 8), allDay: false, repeats: false },
            { id: "old", title: "Old", list: "Work", due: at(20), allDay: true, repeats: false },
        ]
        const made = setup([plugin("workbench"), plugin("calendar")], { services: {
            calendar: {
                reminders: async () => { if (!granted) throw new Error("no access"); return open },
                complete: complete ?? ((id) => { completed.push(id); open = open.filter((each) => each.id !== id); return true }),
            },
            permissions: { granted: () => granted, request: async (id) => { asked.push(id) } },
        } })
        made.host.time = noon
        made.kernel.enter({ query: "reminders " })
        await tick()
        return { ...made, asked, completed }
    }

    it("are listed with their date, what is overdue first and what has no date last", async () => {
        const { host, problems } = await start()
        assert.deepEqual(problems, [])
        assert.deepEqual(host.view.rows.map((row) => [row.section, row.label]), [
            ["Overdue", "Old"], ["Overdue", "Morning"], ["Today", "All day"], ["Today", "Evening"], ["Later", "Later"], ["No Date", "Someday"],
        ])
        const said = Object.fromEntries(host.view.rows.map((row) => [row.label, row.description]))
        assert.deepEqual([said["All day"], said.Someday], ["Today · Work", "Home"])
        assert.match(said.Later, /31.*09:00.* · Repeats · Home/)
        assert.match(said.Old, /20.*2026 · Work/)
    })

    it("are completed by their action only, and the list goes on without it", async () => {
        const { host, completed } = await start()
        await host.pick("Morning")
        assert.deepEqual([completed, host.labels()[0]], [[], "Complete Reminder"])
        await host.pick("Complete Reminder")
        await tick()
        assert.deepEqual([completed, host.alerts], [["morning"], ["Completed: Morning"]])
        assert.deepEqual(host.labels(), ["Old", "All day", "Evening", "Later", "Someday"])
    })

    it("say when one could not be completed", async () => {
        for (const complete of [() => false, () => { throw new Error("read only") }]) {
            const { host } = await start({ complete })
            await host.pick("Evening")
            await host.pick("Complete Reminder")
            assert.deepEqual(host.alerts, ["Not completed: Evening"])
        }
    })

    it("ask for access by a pick only", async () => {
        const { host, asked } = await start({ granted: false })
        assert.deepEqual([host.labels(), asked], [["Allow Access to Reminders…"], []])
        await host.pick(0)
        assert.deepEqual(asked, ["reminders"])
    })

    it("are read and completed through hs.eventkit", async () => {
        const before = globalThis.hs
        const changes = []
        const reminder = { id: "a", title: "Tea", listTitle: "Home", dueDate: new Date(noon), isAllDay: false, isRecurring: false, notes: "x", update(change) { changes.push(change); return this } }
        globalThis.hs = /** @type {any} */ ({ eventkit: { incompleteReminders: async () => [reminder, { ...reminder, id: "b", dueDate: null }], reminder: (id) => id === "a" ? reminder : null } })
        try {
            const { calendar } = require("../CommandLayer.spoon2/host/services/calendar.js")()
            assert.deepEqual(await calendar.reminders(), [
                { id: "a", title: "Tea", list: "Home", due: noon, allDay: false, repeats: false }, { id: "b", title: "Tea", list: "Home", due: undefined, allDay: false, repeats: false },
            ])
            assert.deepEqual([calendar.complete("gone"), calendar.complete("a"), changes], [false, true, [{ isCompleted: true }]])
        } finally { globalThis.hs = before }
    })
})

describe("the system actions", () => {
    function start(menus = []) {
        const ran = []
        const scripts = () => ({ name: "applescript", commands: [{ id: "applescript.run", run: ({ title }) => { ran.push(title) } }] })
        const menusOf = () => ({ name: "appmenus", commands: [{ id: "appmenus.select", run: ({ path }) => { ran.push(path) } }] })
        const context = () => ({ name: "front", context: { frontmostAppID: () => "x.app", frontmostAppName: () => "X" } })
        const keys = []
        const services = { menus: { items: () => menus }, after: (seconds, fn) => { fn() }, heldModifiers: () => [], keyStroke: (modifiers, key) => { keys.push([...modifiers, key]) } }
        return { ran, keys, ...setup([plugin("workbench"), plugin("system"), scripts, menusOf, context], { services }) }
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

    it("opens Emoji & Symbols from the menu of the app in front, and with the key where there is no such item", async () => {
        const menu = (...titles) => [{ title: "Edit", items: titles.map((title) => ({ title })) }]
        for (const title of ["Emoji & Symbols", "Emoji und Symbole", "Emoji y símbolos"]) {
            const { kernel, ran, keys } = start(menu("Copy", "Insert Emoji…", title))
            await kernel.executeCommand("system.emojiAndSymbols")
            assert.deepEqual([ran, keys], [[["Edit", title]], []])
        }
        const none = start(menu("Copy"))
        await none.kernel.executeCommand("system.emojiAndSymbols")
        assert.deepEqual([none.ran, none.keys], [[], [["ctrl", "cmd", "space"]]])
    })

    it("starts dictation from the menu of the app in front, and says when there is none", async () => {
        const { kernel, ran } = start([{ title: "Edit", items: [{ title: "Copy" }, { title: "Start Dictation…" }] }])
        await kernel.executeCommand("system.startDictation")
        assert.deepEqual(ran, [["Edit", "Start Dictation…"]])
        const none = start([{ title: "Edit", items: [{ title: "Copy" }] }])
        await none.kernel.executeCommand("system.startDictation")
        assert.match(none.host.alerts.at(-1), /X has no dictation/)
    })
})
