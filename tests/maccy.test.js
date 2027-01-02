"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { execFile, execFileSync } = require("node:child_process")
const { setup, tick } = require("./fakehost.js")
const { prefixed: plugin } = require("./prefixed.js")

const LABEL = "Maccy: Clipboard History"
const OPEN = ["/usr/bin/open", ["-g", "/Applications/Maccy.app"]]

// Loads the plugin on a host whose timers wait for `later`, with Maccy there or not.
function launcher({ installed = true, running = true, code = 0 } = {}) {
    const timers = []
    const made = setup([plugin("workbench"), plugin("system"), plugin("maccy")], {
        services: {
            fs: { exists: (path) => installed && path === "/Applications/Maccy.app" },
            after: (seconds, fn) => { timers.push({ seconds, fn }) },
        },
    })
    made.host.answers = (command) => ({ code: command === "/usr/bin/pgrep" ? (running ? 0 : 1) : code })
    const later = async () => { for (const { fn } of timers.splice(0)) await fn() }
    const opened = () => made.host.execs.filter((each) => each.command === "/usr/bin/open").map((each) => [each.command, each.args])
    return Object.assign(made, { timers, later, opened })
}

async function openPalette({ kernel }) {
    kernel.enter({ query: ">" })
    await tick()
}

describe("maccy", () => {
    it("shows in the palette with its title and icon, and a pick opens Maccy's window in the background", async () => {
        const made = launcher()
        assert.deepEqual(made.problems, [])
        await openPalette(made)
        assert.deepEqual(made.host.view.rows.find((row) => row.label === LABEL)?.icon, { symbol: "doc.on.clipboard" })
        await made.host.pick(LABEL)
        await made.later()
        assert.deepEqual(made.opened(), [OPEN])
        assert.deepEqual(made.host.alerts, [])
    })

    it("waits until the launcher has closed", async () => {
        const made = launcher()
        await openPalette(made)
        await made.host.pick(LABEL)
        assert.equal(made.host.visible, false)
        assert.deepEqual(made.timers.map((timer) => timer.seconds), [0.1])
        // The palette reads which switches of macOS are on.
        assert.deepEqual(made.host.execs.filter(({ command, args }) => command !== "/usr/bin/defaults" || args[0] !== "read"), [])
    })

    it("is found from the root by typing", async () => {
        const { kernel, host } = launcher()
        kernel.enter({ query: "" })
        await tick()
        await host.type("clipboard")
        assert.equal(host.labels()[0], LABEL)
    })

    it("is not in the palette without Maccy", async () => {
        const made = launcher({ installed: false })
        await openPalette(made)
        assert.equal(made.host.labels().includes(LABEL), false)
        assert.equal(made.host.labels().includes("System: Lock Screen"), true)
    })

    it("says so when it runs by id without Maccy, and opens nothing", async () => {
        const made = launcher({ installed: false })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.host.alerts, ["This needs Maccy: brew install --cask maccy"])
        assert.deepEqual(made.opened(), [])
    })

    it("starts Maccy when it does not run, and says that its window needs a second run", async () => {
        const made = launcher({ running: false })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.opened(), [OPEN])
        assert.deepEqual(made.host.alerts, ["Maccy was not running and starts now; run Clipboard History again"])
    })

    it("says so when Maccy does not open", async () => {
        const made = launcher({ code: 1 })
        await made.kernel.executeCommand("maccy.open")
        await made.later()
        assert.deepEqual(made.host.alerts, ["Could not open Maccy"])
    })
})

// 2027-01-01 12:00 UTC, in milliseconds, and the same moment in the seconds since 2001 that Core Data counts.
const NOON = 1_798_804_800_000
const COPIED = 820_497_600
const SECRET = "hunter2 correct horse"
const copy = (id, more) => ({ id, title: "", pinned: 0, copied: COPIED - id, text: null, picture: null, files: "[]", ...more })
const COPIES = [
    copy(1, { title: SECRET, text: `${SECRET}\nsecond line` }),
    copy(2, { title: "https://example.org/a", text: "https://example.org/a\n" }),
    copy(3, { title: "file:///Users/me/My plan.pdf", files: '["file:///Users/me/My%20plan.pdf"]' }),
    copy(4, { title: "Words in the picture", picture: 1_250_000 }),
    copy(5, { title: "Zürich", text: "Zürich", pinned: 1, copied: COPIED - 40 * 86_400 }),
]
const WRITTEN = { 1: [["public.utf8-plain-text", `${SECRET}\nsecond line`], ["public.html", "<b>x</b>"], ["public.rtf", "\ufffd"]], 4: [["public.png", "iVBO\nRw0K"]] }

// The launcher with the history that sqlite3 prints, or with what it answers in place of it.
function withHistory({ copies = COPIES, answer = null, settings = null, installed = true, plugins = [], exists = () => true } = {}) {
    const done = []
    const clipboard = {
        write: (text) => { done.push(["write", text]); return true }, writeFiles: (paths) => { done.push(["files", paths]); return true },
        writeForms: (forms) => { done.push(["forms", forms]); return true }, writeData: (data, type) => { done.push(["data", data, type]); return true },
    }
    const made = setup([...["workbench", "system", "selection", "browser", "files", "maccy"], ...plugins].map(plugin), {
        settings,
        services: {
            now: () => NOON, home: "/Users/me", expand: (file) => file.replace(/^~/, "/Users/me"), env: () => "/tmp", clipboard, secureInput: () => null,
            fs: { exists: (file) => file === "/Applications/Maccy.app" ? installed : exists(file), isDirectory: () => false, list: () => [], read: () => null, modified: () => 0 },
            applications: { running: () => [], frontmost: () => null }, defaultBrowser: () => "com.apple.Safari",
            after: (seconds, fn) => { fn() }, keyStroke: (modifiers, key) => done.push(["key", [...modifiers, key].join("+")]),
        },
    })
    made.host.answers = (command, args) => {
        if (command !== "/bin/sh" || !args[1].includes("sqlite3")) return {}
        if (answer) return answer
        const [, id] = /ZITEM = (\d+) and/.exec(args[5]) ?? []
        return { stdout: JSON.stringify(id ? (WRITTEN[id] ?? []).map(([type, value]) => ({ type, value })) : copies) }
    }
    const reads = () => made.host.execs.filter(({ command, args }) => command === "/bin/sh" && args[1].includes("sqlite3"))
    const settle = async () => { for (let i = 0; i < 8; i++) await tick() }
    const open = async (query = "clipboard ") => { made.kernel.enter({ query }); await settle() }
    const pick = async (label) => { await made.host.pick(label); await settle() }
    return Object.assign(made, { done, reads, settle, open, pick })
}

describe("maccy's history", () => {
    it("lists the copies, the latest first, each with what it is, and marks the pinned one", async () => {
        const made = withHistory()
        assert.deepEqual(made.problems, [])
        await made.open()
        const time = (id) => new Date(NOON - id * 1000).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
        const day = new Date(NOON - 40 * 86_400_000).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
        assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.description, row.kind, row.icon]), [
            [`${SECRET} second line`, `Text · ${time(1)}`, "text", { symbol: "text.quote" }],
            ["https://example.org/a", `Link · ${time(2)}`, "url", { symbol: "link" }],
            ["My plan.pdf", `/Users/me · ${time(3)}`, "file", { file: "/Users/me/My plan.pdf" }],
            ["Words in the picture", `Picture, 1.3 MB · ${time(4)}`, "maccyCopy", { symbol: "photo" }],
            ["Zürich", `Pinned · Text · ${day}`, "text", { symbol: "text.quote" }],
        ])
    })

    it("finds a copy by words of its text that the label need not show, and without accents", async () => {
        const made = withHistory({ copies: [copy(1, { text: `${"a ".repeat(300)}needle` }), copy(2, { text: "Zürich" })] })
        await made.open()
        await made.host.type("clipboard needle a")
        assert.equal(made.host.view.rows.length, 1)
        assert.match(made.host.labels()[0], /^a a a/)
        await made.host.type("clipboard zurich")
        assert.deepEqual(made.host.labels(), ["Zürich"])
        await made.host.type("clipboard nowhere")
        assert.deepEqual(made.host.labels(), ["No such copy in Maccy's history"])
    })

    it("reads once for each opening, however much is typed, and as many as the setting says", async () => {
        const made = withHistory({ settings: '{ "maccy.limit": 7 }' })
        await made.open()
        await made.host.type("clipboard z")
        await made.host.type("clipboard zu")
        assert.equal(made.reads().length, 1)
        assert.match(made.reads()[0].args[5], / limit 7\)/)
        await made.host.escape()
        await made.open()
        assert.equal(made.reads().length, 2)
    })

    it("pastes a text with its formatting, and leaves out a form that it cannot read", async () => {
        const made = withHistory()
        await made.open()
        await made.pick(`${SECRET} second line`)
        assert.equal(made.host.visible, false)
        assert.deepEqual(made.done, [["forms", { "public.utf8-plain-text": `${SECRET}\nsecond line`, "public.html": "<b>x</b>" }], ["key", "cmd+v"]])
    })

    it("pastes a file as a file and a picture as a picture", async () => {
        const made = withHistory()
        await made.open()
        await made.pick("My plan.pdf")
        await made.open()
        await made.pick("Words in the picture")
        assert.deepEqual(made.done, [["files", ["/Users/me/My plan.pdf"]], ["key", "cmd+v"], ["data", "iVBORw0K", "public.png"], ["key", "cmd+v"]])
    })

    it("says so and pastes nothing when the file or the copy is gone", async () => {
        const made = withHistory({ exists: () => false })
        await made.open()
        await made.pick("My plan.pdf")
        await made.open()
        await made.pick("https://example.org/a")
        assert.deepEqual(made.host.alerts, ["The file is no longer there", "This copy is no longer in Maccy's history"])
        assert.deepEqual(made.done, [])
    })

    it("offers Paste and Copy first, then the commands for a link or a text", async () => {
        const made = withHistory()
        await made.open()
        made.host.highlight("https://example.org/a")
        made.kernel.press("cmd+k")
        await made.settle()
        assert.deepEqual(made.host.labels().slice(0, 2), ["Paste", "Copy"])
        assert.ok(made.host.labels().includes("Copy as Markdown Link"), made.host.labels().join())
        await made.host.escape()
        made.host.highlight("Words in the picture")
        made.kernel.press("cmd+k")
        await made.settle()
        await made.pick("Copy")
        assert.deepEqual([made.done, made.host.alerts], [[["data", "iVBORw0K", "public.png"]], ["Copied"]])
    })

    it("keeps nothing of a copy, nor of what was typed to find it", async () => {
        const made = withHistory({ plugins: ["ranking", "rerun", "favorites", "settingswindow", "aliases"] })
        const kept = () => JSON.stringify([made.host.saved, made.host.logs, made.reads().map(({ args }) => args)])
        await made.open()
        await made.host.type("clipboard hunter2")
        await made.pick(`${SECRET} second line`)
        assert.equal(made.done.length, 2)
        assert.doesNotMatch(kept(), /hunter2|maccy:1/)
        // An action of its own, and one of another plugin.
        for (const action of ["Copy", "Search the Web"]) {
            await made.open()
            await made.host.type("clipboard hunter2")
            made.kernel.press("cmd+k")
            await made.settle()
            const label = made.host.labels().find((each) => each.startsWith(action))
            assert.ok(label, made.host.labels().join())
            assert.deepEqual(made.host.labels().filter((each) => /Favorites|Keybinding|Alias/.test(each)), [])
            await made.pick(label)
        }
        assert.doesNotMatch(kept(), /hunter2/)
        await made.open(">")
        await made.pick("Command: Run Recent Command…")
        assert.deepEqual(made.host.labels(), ["Nothing has been run yet"])
    })

    it("is not in the first list, in recent or in a question, and does not read for them", async () => {
        const made = withHistory()
        for (const query of ["hunter2", "recent hunter2"]) {
            await made.open("")
            await made.host.type(query)
            await made.settle()
            assert.equal(made.host.labels().some((label) => label.includes(SECRET)), false)
            await made.host.escape()
        }
        made.kernel.use(() => ({ name: "probe", commands: [{ id: "probe.ask", title: "Ask", args: { item: { kind: ["text", "url", "file"] } }, run: () => {} }] }))
        made.kernel.start({ settings: null, keybindings: null })
        made.kernel.executeCommand("probe.ask")
        await made.settle()
        assert.equal(made.host.visible, true)
        assert.equal(made.host.labels().includes("https://example.org/a"), false)
        assert.equal(made.reads().length, 0)
    })

    it("joins the first list when the person says so, from three letters on", async () => {
        const made = withHistory({ settings: '{ "maccy.showInFirstList": true }' })
        await made.open("")
        await made.host.type("hu")
        await made.settle()
        assert.equal(made.reads().length, 0)
        await made.host.type("hunter")
        await made.settle()
        assert.ok(made.host.labels().includes(`${SECRET} second line`))
        await made.pick(`${SECRET} second line`)
        assert.doesNotMatch(JSON.stringify(made.host.saved), /hunter/)
    })

    it("says what is wrong in place of an empty list, and never what sqlite3 said", async () => {
        const cases = [
            [{ installed: false }, "Maccy is not installed"],
            [{ answer: { code: 3 } }, "Maccy has no history yet"],
            [{ answer: { code: 1, stderr: "Error: in prepare, no such column: i.ZPIN" } }, "This version of Maccy keeps its history in another form"],
            [{ answer: { code: 1, stderr: SECRET } }, "Maccy's history could not be read"],
            [{ answer: { stdout: SECRET } }, "Maccy's history could not be read"],
        ]
        for (const [options, label] of cases) {
            const made = withHistory(options)
            await made.open()
            assert.deepEqual(made.host.view.rows.map((row) => [row.label, row.enabled]), [[label, false]])
            assert.ok(made.host.view.rows[0].description)
            assert.deepEqual(made.host.logs, [])
        }
    })

    it("offers Maccy's own window and Full Disk Access when macOS refuses the history", async () => {
        const made = withHistory({ answer: { code: 1, stderr: "stat: Operation not permitted" } })
        await made.open()
        assert.deepEqual(made.host.view.rows.map(({ label, enabled }) => [label, enabled]), [["Open Maccy's Own Window", true], ["macOS does not let Hammerspoon 2 read Maccy's history", true]])
        await made.host.pick(0)
        await made.settle()
        assert.ok(made.host.execs.some(({ args }) => args.includes("/Applications/Maccy.app")))
    })
    it("names a file that Finder gave by number from Maccy's title", () => {
        const { pathsOf } = plugin("maccy")
        const number = "file:///.file/id=6571367.51154700"
        assert.deepEqual(pathsOf([number], "file:///Users/me/a b.txt"), ["/Users/me/a b.txt"])
        assert.deepEqual(pathsOf([number, number], "file:///Users/me/a⏎file:///Users/me/b/"), ["/Users/me/a", "/Users/me/b"])
        assert.deepEqual(pathsOf(["file:///Users/me/100%25.txt"], ""), ["/Users/me/100%.txt"])
        assert.equal(pathsOf([number], "Something"), null)
    })
})

const noTools = process.platform === "darwin" && fs.existsSync("/usr/bin/sqlite3") ? false : "needs macOS with /usr/bin/sqlite3"
describe("maccy's database", { skip: noTools }, () => {
    // The tables as SwiftData made them on macOS 27 from the two models of Maccy 2.8.0.
    const TABLES = `CREATE TABLE ZHISTORYITEM ( Z_PK INTEGER PRIMARY KEY, Z_ENT INTEGER, Z_OPT INTEGER, ZNUMBEROFCOPIES INTEGER, ZFIRSTCOPIEDAT TIMESTAMP, ZLASTCOPIEDAT TIMESTAMP, ZAPPLICATION VARCHAR, ZPIN VARCHAR, ZTITLE VARCHAR );
        CREATE TABLE ZHISTORYITEMCONTENT ( Z_PK INTEGER PRIMARY KEY, Z_ENT INTEGER, Z_OPT INTEGER, ZITEM INTEGER, ZTYPE VARCHAR, ZVALUE BLOB );
        CREATE INDEX ZHISTORYITEMCONTENT_ZITEM_INDEX ON ZHISTORYITEMCONTENT (ZITEM);`
    const item = (id, title, pin = null) => `insert into ZHISTORYITEM values (${id}, 1, 1, 1, ${COPIED - id}, ${COPIED - id}, 'com.apple.Safari', ${pin ? `'${pin}'` : "null"}, '${title}');`
    const content = (id, type, value) => `insert into ZHISTORYITEMCONTENT (Z_ENT, Z_OPT, ZITEM, ZTYPE, ZVALUE) values (2, 1, ${id}, '${type}', ${value});`
    const text = (value) => `cast('${value}' as blob)`

    // Runs the plugin's own script on a database in a temporary folder.
    function onDatabase(t, settings = null) {
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "maccy 100% "))
        t.after(() => fs.rmSync(folder, { recursive: true }))
        const file = path.join(folder, "Storage.sqlite")
        const made = withHistory({ settings })
        made.host.expand = () => file
        made.host.exec = (command, args) => new Promise((resolve) => {
            execFile(command, args, (error, stdout, stderr) => resolve({ code: error ? Number(error.code) : 0, stdout, stderr }))
        })
        const until = async () => { for (let i = 0; i < 300 && made.host.labels()[0] === "Searching…"; i++) await new Promise((resolve) => setTimeout(resolve, 10)) }
        const list = async () => { await made.open(); await until(); return made.host.labels() }
        const files = () => fs.readdirSync(folder).sort().map((name) => [name, fs.readFileSync(path.join(folder, name)).toString("base64")])
        return { ...made, file, folder, list, files }
    }

    function writer(file) {
        const { DatabaseSync } = require("node:sqlite")
        const database = new DatabaseSync(file)
        database.exec(`pragma journal_mode = wal; ${TABLES}`)
        return database
    }

    it("reads what Maccy has just written while it has the database open, and changes no file", async (t) => {
        const made = onDatabase(t, '{ "maccy.limit": 2 }')
        const database = writer(made.file)
        t.after(() => database.close())
        database.exec([
            item(1, "one"), content(1, "public.utf8-plain-text", text("one ü")), content(1, "public.html", text("<i>one</i>")),
            item(2, ""), content(2, "public.png", "x'00ff10'"),
            item(3, "left out"), content(3, "public.utf8-plain-text", text("left out")),
            item(4, "file:///Users/me/a.txt", "b"), content(4, "public.file-url", text("file:///Users/me/a.txt")),
        ].join(""))
        const before = made.files()
        assert.deepEqual(before.map(([name]) => name), ["Storage.sqlite", "Storage.sqlite-shm", "Storage.sqlite-wal"])
        assert.deepEqual(await made.list(), ["one ü", "Picture", "a.txt"])
        await made.host.pick("one ü")
        for (let i = 0; i < 300 && made.done.length < 2; i++) await new Promise((resolve) => setTimeout(resolve, 10))
        await made.list()
        await made.host.pick("Picture")
        for (let i = 0; i < 300 && made.done.length < 4; i++) await new Promise((resolve) => setTimeout(resolve, 10))
        assert.deepEqual(made.done, [
            ["forms", { "public.utf8-plain-text": "one ü", "public.html": "<i>one</i>" }], ["key", "cmd+v"],
            // 00 ff 10 in Base64, by hand.
            ["data", "AP8Q", "public.png"], ["key", "cmd+v"],
        ])
        assert.deepEqual(made.files(), before)
    })

    it("reads it after Maccy has quit, and makes no file beside it", async (t) => {
        const made = onDatabase(t)
        const database = writer(made.file)
        database.exec(item(1, "one") + content(1, "public.utf8-plain-text", text("one")))
        database.close()
        const before = made.files()
        assert.equal(before.length, 1)
        assert.deepEqual(await made.list(), ["one"])
        assert.deepEqual(made.files(), before)
    })

    it("tells a missing database, one that may not be read and one with other tables apart", async (t) => {
        assert.deepEqual(await onDatabase(t).list(), ["Maccy has no history yet"])
        const other = onDatabase(t)
        execFileSync("/usr/bin/sqlite3", [other.file, "create table ZCLIP (Z_PK integer primary key)"])
        assert.deepEqual(await other.list(), ["This version of Maccy keeps its history in another form"])
        const closed = onDatabase(t)
        execFileSync("/usr/bin/sqlite3", [closed.file, TABLES])
        fs.chmodSync(closed.file, 0)
        assert.deepEqual(await closed.list(), ["Open Maccy's Own Window", "macOS does not let Hammerspoon 2 read Maccy's history"])
    })
})

describe("the clipboard of the host", () => {
    it("writes the forms of one copy together, and bytes under their type", () => {
        const before = globalThis.hs
        const written = []
        globalThis.hs = /** @type {any} */ ({ pasteboard: { writeObjects: (forms) => written.push(forms) > 0, writeData: (data, type) => written.push([data, type]) > 0 } })
        try {
            const { clipboard } = require("../CommandLayer.spoon2/host/services/system.js")({})
            assert.equal(clipboard.writeForms({ "public.html": "<b>x</b>" }), true)
            assert.equal(clipboard.writeData("AP8Q", "public.png"), true)
            assert.deepEqual(written, [{ "public.html": "<b>x</b>" }, ["AP8Q", "public.png"]])
        } finally {
            globalThis.hs = before
        }
    })
})
