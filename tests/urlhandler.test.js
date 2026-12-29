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
