"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, plugin, tick } = require("./fakehost.js")
const jsonc = require("../CommandLayer.spoon2/lib/jsonc.js")

const source = (name, pickers = []) => ({ [name]: { mode: "list", pickers, rows: () => [] } })
const demo = () => ({
    name: "demo",
    configuration: {
        size: { type: "number", default: 3 }, way: { type: "string", default: "a", enum: ["a", "b"] }, names: { type: "array", default: [] },
    },
    sources: { ...source("demo.one", ["root", "demo"]), ...source("demo.two") },
    pickers: [{ name: "demo", title: "Demo", prefix: "demo ", placeholder: "Demo rows" }],
    keybindings: [{ key: "cmd+d", command: "quickOpen", args: { query: "demo " } }],
})

/** A launcher whose files are texts here; a write loads them again, as a save does. */
function launcher(files = {}) {
    const texts = { "settings.json": null, "keybindings.json": null, ...files }
    const timers = []
    const page = { handler: null, connected: 0 }
    let kernel = null
    const settle = () => { for (const fn of timers.splice(0)) fn() }
    const load = () => { const problems = kernel.start({ settings: texts["settings.json"], keybindings: texts["keybindings.json"] }); settle(); return problems }
    const made = setup(["workbench", "settingswindow"].map(plugin).concat(demo), {
        services: {
            after: (seconds, fn) => { timers.push(fn) }, open: async () => ({ code: 0 }), userDir: () => "/u",
            readUserFile: (name) => texts[name], writeUserFile: (name, text) => { texts[name] = text; return true },
            settingsWindow: {
                connect: (handler) => { page.handler = handler; page.connected++ },
                disconnect: (handler) => { if (page.handler === handler) page.handler = null }, open: () => true,
            },
        },
    })
    kernel = made.kernel
    timers.length = 0
    load()
    const send = (message) => { const answer = page.handler(JSON.stringify(message)); if (answer.done) load(); return answer }
    const state = () => JSON.parse(page.handler(JSON.stringify({ do: "state" })).state)
    return { ...made, texts, page, send, state, list: (name) => state().lists.find((each) => each.name === name), settings: () => jsonc.parse(texts["settings.json"] ?? "").value, keys: () => jsonc.parse(texts["keybindings.json"] ?? "").value }
}

describe("settings window", () => {
    it("shows each list with its prefix, keys and sources", () => {
        const { list, state } = launcher()
        assert.deepEqual(state().problems, [])
        const demoList = list("demo")
        assert.equal(demoList.prefix, "demo ")
        assert.deepEqual(demoList.joined, ["demo.one"])
        assert.deepEqual(demoList.keys, [{ key: "cmd+d", global: false, own: false }])
        assert.equal(list("home").panel, true)
        assert.ok(state().sources.includes("commands") && state().sources.includes("demo.two"))
        assert.deepEqual(state().settings.find((entry) => entry.key === "demo.way").values, ["a", "b"])
    })

    it("changes one field of a list and keeps the comments, then takes it back", () => {
        const { send, list, texts, settings } = launcher({ "settings.json": '// mine\n{\n    "demo.size": 4, // four\n}\n' })
        assert.deepEqual(send({ do: "list", name: "demo", field: "order", value: "given" }), { done: true, name: null })
        assert.equal(list("demo").order, "given")
        assert.deepEqual(list("demo").changed, ["order"])
        assert.match(texts["settings.json"], /^\/\/ mine\n\{\n {4}"demo\.size": 4, \/\/ four\n/)
        send({ do: "list", name: "demo", field: "order", value: null })
        assert.deepEqual(settings(), { "demo.size": 4 })
    })

    it("keeps the keys of a list whose prefix changes", async () => {
        const { send, list, kernel, host } = launcher({ "keybindings.json": '[{ "key": "cmd+e", "command": "quickOpen", "args": { "query": "demo " } }]' })
        assert.deepEqual(send({ do: "list", name: "demo", field: "prefix", value: "d " }), { done: true, name: null })
        assert.deepEqual(list("demo").keys.map((entry) => entry.key).sort(), ["cmd+d", "cmd+e"])
        kernel.enter()
        kernel.press("cmd+d")
        await tick()
        assert.equal(host.view.placeholder, "Demo rows")
    })

    it("puts sources first in a list", () => {
        const { send, list, state } = launcher()
        send({ do: "list", name: "root", field: "sections", value: [{ source: "demo.one", limit: 2 }] })
        assert.deepEqual(list("root").sections, [{ source: "demo.one", limit: 2 }])
        assert.deepEqual(state().problems, [])
    })

    it("refuses a prefix that is taken, an unknown list and a field it does not know", () => {
        const { send, texts } = launcher()
        assert.match(send({ do: "list", name: "recent", field: "prefix", value: "demo " }).error, /already opens Demo/)
        assert.match(send({ do: "list", name: "nope", field: "order", value: "given" }).error, /no list/)
        assert.match(send({ do: "list", name: "demo", field: "commands", value: [] }).error, /cannot be changed/)
        assert.ok(send({ do: "constructor" }).error)
        assert.equal(texts["settings.json"], null)
    })

    it("makes, switches off, switches on and deletes a list", () => {
        const { send, list, settings } = launcher()
        const { name } = send({ do: "create", title: "Demo", prefix: "my ", sources: ["demo.two"] })
        assert.equal(name, "demo-2")
        assert.deepEqual([list(name).own, list(name).sources], [true, ["demo.two"]])
        send({ do: "list", name: "demo", field: "enabled", value: false })
        assert.equal(list("demo").enabled, false)
        send({ do: "list", name: "demo", field: "enabled", value: null })
        assert.equal(list("demo").enabled, true)
        send({ do: "reset", name })
        assert.equal(list(name), undefined)
        assert.deepEqual(settings(), {})
    })

    it("adds a key for a list and removes it again", () => {
        const { send, list, keys } = launcher({ "keybindings.json": '[\n    // first\n    { "key": "cmd+j", "command": "workbench.reload" }\n]\n' })
        send({ do: "addKey", name: "demo", key: "Shift+Cmd+L", global: true })
        assert.deepEqual(keys()[1], { key: "shift+cmd+l", command: "quickOpen", args: { picker: "demo" }, global: true })
        assert.deepEqual(list("demo").keys.map((entry) => [entry.key, entry.global, entry.own]), [["cmd+d", false, false], ["shift+cmd+l", true, true]])
        send({ do: "removeKey", name: "demo", key: "shift+cmd+l" })
        assert.deepEqual(keys(), [{ key: "cmd+j", command: "workbench.reload" }])
        send({ do: "removeKey", name: "demo", key: "cmd+d" })
        assert.deepEqual(list("demo").keys, [])
    })

    it("gives a command a key, and takes a shipped one away", () => {
        const { send, state, keys } = launcher()
        const of = (id) => state().commands.find((command) => command.id === id).keys.map((entry) => entry.key)
        send({ do: "addKey", command: "workbench.reload", key: "f5" })
        assert.deepEqual(keys(), [{ key: "f5", command: "workbench.reload" }])
        assert.deepEqual(of("workbench.reload"), ["f5"])
        send({ do: "removeKey", command: "workbench.reload", key: "f5" })
        assert.deepEqual([of("workbench.reload"), keys()], [[], []])
        assert.match(send({ do: "addKey", command: "no.such", key: "f6" }).error, /no command/)
    })

    it("refuses a key that is taken, needed for typing, or no key", () => {
        const { send, texts } = launcher()
        assert.match(send({ do: "addKey", name: "demo", key: "cmd+k" }).error, /already runs quickOpen\.showActions/)
        assert.match(send({ do: "addKey", name: "demo", key: "a" }).error, /search field/)
        assert.match(send({ do: "addKey", name: "demo", key: "cmd+" }).error, /not a key/)
        assert.equal(texts["keybindings.json"], null)
    })

    it("sets a setting of the right kind, and puts it back", () => {
        const { send, settings } = launcher()
        send({ do: "set", key: "demo.way", value: "b" })
        assert.deepEqual(settings(), { "demo.way": "b" })
        assert.match(send({ do: "set", key: "demo.way", value: "z" }).error, /does not take/)
        assert.match(send({ do: "set", key: "demo.size", value: "3" }).error, /must be number/)
        assert.match(send({ do: "set", key: "no.such", value: 1 }).error, /no setting/)
        send({ do: "set", key: "demo.way", value: null })
        assert.deepEqual(settings(), {})
    })

    it("does not write a file with a mistake, and says so", () => {
        const broken = '{ "demo.size": 1 "x": 2 }'
        const { send, state, texts } = launcher({ "settings.json": broken })
        assert.deepEqual(state().unreadable, ["settings.json"])
        assert.match(send({ do: "set", key: "demo.size", value: 2 }).error, /settings\.json was not changed/)
        assert.equal(texts["settings.json"], broken)
    })

    it("leaves the page without an answer when it is off", () => {
        assert.equal(launcher({ "settings.json": '{ "settingswindow.enabled": false }' }).page.handler, null)
    })
})
