"use strict"

const { afterEach, describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const ON = '{ "urlhandler.enabled": true, "urlhandler.commands": ["demo.run"] }'

/**
 * A launcher with two commands that record their args. `open` opens a URL as macOS would.
 * The timers run when `settle` is called, as Hammerspoon runs them after the load.
 */
function launcher(settings, { settled = true } = {}) {
    const ran = []
    const bindings = new Map()
    const binds = []
    const timers = []
    const demo = () => ({
        name: "demo",
        commands: [
            { id: "demo.run", run: (args) => { ran.push(["demo.run", args]) } },
            { id: "demo.danger", run: (args) => { ran.push(["demo.danger", args]) } },
        ],
    })
    const made = setup([plugin("urlhandler"), demo], {
        settings,
        services: {
            after: (seconds, fn) => { timers.push(fn) },
            urlEvents: { bind: (name, fn) => { binds.push(name); bindings.set(name, fn) }, unbind: (name) => { bindings.delete(name) } },
        },
    })
    const settle = () => { for (const fn of timers.splice(0)) fn() }
    if (settled) settle()
    const open = async (url) => {
        const { protocol, host, searchParams } = new URL(url)
        assert.equal(protocol, "hammerspoon2:")
        bindings.get(host)?.(Object.fromEntries(searchParams))
        await tick()
    }
    return Object.assign(made, { ran, bindings, binds, settle, open })
}

const url = (command, args) => `hammerspoon2://commandlayer?command=${encodeURIComponent(command)}`
    + (args === undefined ? "" : `&args=${encodeURIComponent(args)}`)

describe("urlhandler", () => {
    it("loads without problems and handles no URL as shipped", async () => {
        const { problems, kernel, bindings, open, ran } = launcher(null)
        assert.deepEqual(problems, [])
        assert.equal(kernel.setting("urlhandler.enabled"), false)
        assert.deepEqual(kernel.setting("urlhandler.commands"), [])
        assert.equal(bindings.size, 0)
        await open(url("demo.run"))
        assert.deepEqual(ran, [])
    })

    it("stays off when only the commands are listed, or when it is switched off", () => {
        assert.equal(launcher('{ "urlhandler.commands": ["demo.run"] }').bindings.size, 0)
        assert.equal(launcher('{ "urlhandler.enabled": false, "urlhandler.commands": ["demo.run"] }').bindings.size, 0)
    })

    it("runs a listed command with the args of the URL", async () => {
        const { open, ran, host, kernel } = launcher(ON)
        await open(url("demo.run", '{ "name": "a & b", "count": 2 }'))
        await open(url("demo.run"))
        assert.deepEqual(ran, [["demo.run", { name: "a & b", count: 2 }], ["demo.run", {}]])
        assert.deepEqual(host.alerts, [])
        assert.deepEqual(kernel.getProblems(), [])
    })

    it("refuses a URL that names no command", async () => {
        const { open, ran, host } = launcher(ON)
        await open("hammerspoon2://commandlayer")
        await open("hammerspoon2://commandlayer?command=%20")
        assert.deepEqual(host.alerts, Array(2).fill("URL refused: it names no command"))
        assert.deepEqual(ran, [])
    })

    it("refuses a command that is not listed and names it", async () => {
        const { open, ran, host } = launcher(ON)
        await open(url("demo.danger", "{}"))
        // Only the exact id counts.
        await open(url("demo.run "))
        await open(url("demo"))
        assert.deepEqual(host.alerts, [
            'URL refused: "demo.danger" is not in urlhandler.commands',
            'URL refused: "demo.run" is not in urlhandler.commands',
            'URL refused: "demo" is not in urlhandler.commands',
        ])
        assert.deepEqual(ran, [])
    })

    it("refuses every command while the list is empty", async () => {
        const { open, ran, host } = launcher('{ "urlhandler.enabled": true }')
        await open(url("demo.run"))
        assert.equal(host.alerts.length, 1)
        assert.deepEqual(ran, [])
    })

    it("shows one short line of a refused id", async () => {
        const { open, host } = launcher(ON)
        await open(url(`a\n\nb${"x".repeat(500)}`))
        assert.deepEqual(host.alerts, [`URL refused: "a b${"x".repeat(57)}…" is not in urlhandler.commands`])
    })

    for (const args of ["", "{", "{ name: 1 }", "[1]", "[]", "null", "3", '"text"']) {
        it(`refuses the args ${JSON.stringify(args)}`, async () => {
            const { open, ran, host } = launcher(ON)
            await open(url("demo.run", args))
            assert.deepEqual(host.alerts, ['URL refused: the args for "demo.run" are not a JSON object'])
            assert.deepEqual(ran, [])
        })
    }

    it("reports each wrong entry of the setting once and keeps the others", async () => {
        const { open, ran, kernel } = launcher('{ "urlhandler.enabled": true, "urlhandler.commands": [3, "demo.gone", "demo.run"] }')
        await open(url("demo.run"))
        await open(url("demo.run"))
        assert.deepEqual(kernel.getProblems().map((problem) => problem.message), [
            "urlhandler.commands, entry 1: must be string, not number",
            'urlhandler.commands, entry 2: there is no command "demo.gone"',
        ])
        assert.equal(ran.length, 2)
    })

    it("removes the handler when it is unloaded", async () => {
        const { kernel, bindings, ran } = launcher(ON)
        const handler = bindings.get("commandlayer")
        kernel.stop()
        assert.equal(bindings.size, 0)
        handler({ command: "demo.run" })
        await tick()
        assert.deepEqual(ran, [])
    })

    it("adds one handler when it is loaded again before the settings were read", () => {
        const { kernel, binds, settle } = launcher(ON, { settled: false })
        kernel.start({ settings: ON })
        settle()
        assert.deepEqual(binds, ["commandlayer"])
    })

    it("is gone after a reload that switches it off", () => {
        const { kernel, bindings, settle } = launcher(ON)
        kernel.start({ settings: '{ "urlhandler.enabled": false }' })
        settle()
        assert.equal(bindings.size, 0)
    })
})

describe("Copy Link", () => {
    /** A launcher whose settings are a text here; `reload` reads it again, as after a save. */
    function world(settings, { writes = true } = {}) {
        const ran = []
        const copied = []
        const handlers = new Map()
        const timers = []
        const texts = { "settings.json": settings }
        const demo = () => ({
            name: "demo",
            commands: [{ id: "demo.run", title: "Run", run: (args) => { ran.push(args) } }, { id: "demo.other", title: "Other", run() {} }],
            sources: { "demo.rows": { mode: "list", pickers: ["root"], rows: () => [
                { kind: "command", id: "demo.run", key: "with", label: "With Arguments", command: "demo.run", args: { name: "a & b=c?#+%", list: [1, "ü"] } },
                { kind: "command", id: "shell.run", key: "line", label: "A Command Line", command: "shell.run", args: { cmd: "date" } },
                { kind: "command", id: "demo:own", label: "No Command", command: "demo.run" },
                { kind: "folder", id: "/a", path: "/a", label: "Folder", command: "demo.run", args: { n: 1 } },
            ] } },
        })
        const made = setup(["workbench", "settingswindow", "urlhandler"].map(plugin).concat(demo, () => ({ name: "shell", commands: [{ id: "shell.run", run: (args) => { ran.push(args) } }] })), {
            settings,
            services: {
                after: (seconds, fn) => { timers.push(fn) },
                urlEvents: { bind: (name, fn) => { handlers.set(name, fn) }, unbind: (name) => { handlers.delete(name) } },
                clipboard: { write: (text) => { copied.push(text) } },
                readUserFile: (name) => texts[name] ?? null, writeUserFile: (name, text) => { if (writes) texts[name] = text; return writes },
                settingsWindow: { connect() {}, disconnect() {}, open: () => true },
            },
        })
        const settle = () => { for (const fn of timers.splice(0)) fn() }
        settle()
        const actions = async (label, query = "") => {
            made.kernel.hide()
            made.kernel.enter({ query })
            await tick()
            made.host.highlight(label)
            made.kernel.press("cmd+k")
            await tick()
            return made.host.labels()
        }
        const open = async (url) => {
            const { host, searchParams } = new URL(url)
            handlers.get(host)(Object.fromEntries(searchParams))
            await tick()
        }
        return { ...made, ran, copied, texts, actions, open, reload: () => { made.kernel.start({ settings: texts["settings.json"] }); settle() } }
    }

    it("copies a URL that runs the command with the arguments of its row", async () => {
        const { host, actions, copied, open, ran } = world(ON)
        assert.ok((await actions("With Arguments")).includes("Copy Link"))
        await host.pick("Copy Link")
        assert.deepEqual(copied, ["hammerspoon2://commandlayer?command=demo.run&args=%7B%22name%22%3A%22a%20%26%20b%3Dc%3F%23%2B%25%22%2C%22list%22%3A%5B1%2C%22%C3%BC%22%5D%7D"])
        await open(copied[0])
        assert.deepEqual(ran, [{ name: "a & b=c?#+%", list: [1, "ü"] }])
    })

    it("leaves the arguments out when the row has none", async () => {
        const { host, actions, copied } = world(ON)
        await actions("Run", ">")
        await host.pick("Copy Link")
        assert.deepEqual(copied, ["hammerspoon2://commandlayer?command=demo.run"])
    })

    it("is offered for a command only, and not while the plugin is off", async () => {
        const { actions } = world(ON)
        assert.ok(!(await actions("No Command")).includes("Copy Link"))
        assert.ok(!(await actions("Folder")).includes("Copy Link"))
        assert.ok(!(await world(null).actions("With Arguments")).includes("Copy Link"))
    })

    it("asks before it allows a command, and changes nothing on No", async () => {
        const { host, actions, copied, texts } = world(ON)
        await actions("Other", ">")
        await host.pick("Copy Link")
        assert.equal(host.view.placeholder, 'Links may not run "demo.other" yet. Allow it? Any web page can then run it, with any arguments.')
        await host.pick("No")
        assert.deepEqual(copied, [])
        assert.equal(texts["settings.json"], ON)
    })

    it("allows the command on Yes, and the link then works", async () => {
        const { host, actions, copied, texts, reload, open, ran } = world('{ "urlhandler.enabled": true }')
        await actions("With Arguments")
        await host.pick("Copy Link")
        await host.pick("Yes")
        assert.deepEqual(JSON.parse(texts["settings.json"]), { "urlhandler.enabled": true, "urlhandler.commands": ["demo.run"] })
        assert.equal(copied.length, 1)
        reload()
        await open(copied[0])
        assert.equal(ran.length, 1)
    })

    // One yes for one command line would be a yes for any other, from any web page.
    it("does not allow a command that runs what its arguments say, unless the person wrote it into the setting", async () => {
        const made = world(ON)
        await made.actions("A Command Line")
        await made.host.pick("Copy Link")
        await tick()
        assert.match(made.host.alerts.at(-1), /^No link: "shell\.run" runs what its arguments say/)
        assert.deepEqual([made.copied, made.texts["settings.json"]], [[], ON])
        const own = world('{ "urlhandler.enabled": true, "urlhandler.commands": ["shell.run"] }')
        await own.actions("A Command Line")
        await own.host.pick("Copy Link")
        assert.equal(own.copied.length, 1)
    })

    it("knows commands that exist", () => {
        const { RUN_ARGUMENTS } = require("../CommandLayer.spoon2/plugins/urlhandler.js")
        const { kernel } = setup(["shell", "terminal", "applescript", "spoons", "settingswindow", "system", "raycast", "scriptcommands", "vscodebridge"].map(plugin), { settings: '{ "vscodebridge.enabled": true }' })
        const ids = kernel.getCommands().map(({ id }) => id)
        assert.deepEqual(RUN_ARGUMENTS.filter((id) => !ids.includes(id)), [])
    })

    it("copies nothing when the command could not be allowed", async () => {
        const { host, actions, copied } = world('{ "urlhandler.enabled": true }', { writes: false })
        await actions("With Arguments")
        await host.pick("Copy Link")
        await host.pick("Yes")
        assert.deepEqual(copied, [])
        assert.match(host.alerts.at(-1), /settings\.json could not be written/)
    })
})

describe("the urlEvents service", () => {
    afterEach(() => { delete globalThis.hs })

    it("binds by name, hands on the fields alone, and unbinds with null", () => {
        const calls = []
        globalThis.hs = { urlevent: { bind: (...args) => { calls.push(args) } } }
        const { urlEvents } = require("../CommandLayer.spoon2/host/services/urlhandler.js")()
        const given = []
        urlEvents.bind("commandlayer", (...args) => { given.push(args) })
        calls[0][1]("commandlayer", { command: "demo.run" }, 501, "hammerspoon2://commandlayer?command=demo.run")
        urlEvents.unbind("commandlayer")
        assert.deepEqual(given, [[{ command: "demo.run" }]])
        assert.equal(calls[0][0], "commandlayer")
        assert.deepEqual(calls[1], ["commandlayer", null])
    })
})

describe("Create Apple Shortcut", () => {
    const row = { kind: "command", id: "demo.run", label: "Demo: Run / now", command: "demo.run" }

    it("signs and opens a shortcut with the link, under the command's name", async () => {
        const { kernel, host } = launcher(ON)
        const done = kernel.executeCommand("urlhandler.createShortcut", { row: { ...row, args: { name: "a & b" } } })
        await tick(); await tick()
        assert.match(JSON.stringify(host.labels()), /Yes/)
        assert.equal(host.execs.length, 0)
        await host.pick("Yes")
        await done
        assert.equal(host.execs.length, 1)
        const [{ command, args, options }] = host.execs
        assert.equal(command, "/bin/sh")
        assert.equal(args.at(-1), "Demo Run now")
        assert.match(args[1], /shortcuts sign .*&& \/usr\/bin\/open/s)
        assert.ok(options.input.includes("<string>hammerspoon2://commandlayer?command=demo.run&amp;args=%7B%22name%22%3A%22a%20%26%20b%22%7D</string>"))
    })

    it("says why when it cannot be signed", async () => {
        const { kernel, host } = launcher(ON)
        host.exec = async () => ({ code: 1, stdout: "", stderr: "no account\n" })
        const done = kernel.executeCommand("urlhandler.createShortcut", { row })
        await tick(); await tick()
        await host.pick("Yes")
        await done
        assert.deepEqual(host.alerts, ["The shortcut could not be made: no account"])
    })
})
