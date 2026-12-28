"use strict"

const { describe, it } = require("node:test")
const assert = require("node:assert/strict")
const { setup, tick, plugin } = require("./fakehost.js")

const LIST = "~/.vscode/extensions/extensions.json"
const ON = '{ "vscodebridge.enabled": true }'

function launcher({ settings = ON, list = "[]", folders = ["saemeon.command-layer-0.1.2"] } = {}) {
    const opened = []
    const system = () => ({ name: "system", commands: [{ id: "system.open", run: ({ target }) => { opened.push(target) } }], context: { word: () => "a & b" } })
    const made = setup([plugin("workbench"), system, plugin("vscodebridge")], {
        settings, services: { fs: { read: (path) => path === LIST ? list : null, list: () => folders } },
    })
    return Object.assign(made, { opened })
}

// What the extension reads: VS Code decodes the query once, and the extension each argument once more.
function received(url) {
    const { protocol, host, searchParams } = new URL(url)
    assert.deepEqual([protocol, host], ["vscode:", "saemeon.command-layer"])
    const { command, ...args } = Object.fromEntries(searchParams)
    return [command, ...Object.values(args).map((value) => JSON.parse(decodeURIComponent(value)))]
}

const paletteRows = async ({ kernel, host }) => {
    kernel.enter({ query: ">vs code" })
    await tick()
    return host.labels()
}

describe("vscodebridge", () => {
    it("offers nothing until it is switched on", async () => {
        assert.deepEqual(await paletteRows(launcher({ settings: null })), ["No matching commands"])
        assert.deepEqual((await paletteRows(launcher())).filter((label) => label.endsWith("…")).sort(),
            ["VS Code: Run Command by Id…", "VS Code: Run Task by Name…"])
    })

    it("sends each command with its arguments, whatever they hold", async () => {
        const made = launcher()
        const text = "50% \"off\" & (more) ${x}? é"
        await made.kernel.executeCommand("vscodebridge.findInFiles", { query: text })
        await made.kernel.executeCommand("vscodebridge.quickOpen", { query: text })
        await made.kernel.executeCommand("vscodebridge.runTask", { task: "npm: test" })
        await made.kernel.executeCommand("vscodebridge.runCommand", { command: " workbench.action.toggleZenMode " })
        assert.deepEqual(made.opened.map(received), [
            ["workbench.action.findInFiles", { query: text, triggerSearch: true }],
            ["workbench.action.quickOpen", text],
            ["workbench.action.tasks.runTask", "npm: test"],
            ["workbench.action.toggleZenMode"],
        ])
        assert.ok(made.opened.every((url) => /^vscode:\/\/saemeon\.command-layer\?[\w.~%&=-]+$/.test(url)))
    })

    it("offers typed text that matches nothing to VS Code", async () => {
        const made = launcher()
        made.kernel.enter()
        await tick()
        await made.host.type("zzqq")
        await made.host.pick("VS Code: Find in Files for “zzqq”")
        assert.deepEqual(received(made.opened[0]), ["workbench.action.findInFiles", { query: "zzqq", triggerSearch: true }])
    })

    it("runs any command for a keybinding, with context keys filled in its args", async () => {
        const made = launcher()
        await made.kernel.executeCommand("vscodebridge.run", { command: "some.command", args: [{ text: "${word}!", deep: ["${word}", 3, null] }] })
        assert.deepEqual(received(made.opened[0]), ["some.command", { text: "a & b!", deep: ["a & b", 3, null] }])
        await made.kernel.executeCommand("vscodebridge.run", { command: "no id" })
        await made.kernel.executeCommand("vscodebridge.run", {})
        assert.equal(made.opened.length, 1)
        assert.deepEqual(made.host.alerts, Array(2).fill("VS Code: there is no command to run"))
    })

    it("finds the extension in VS Code's list or as a folder, and else sends nothing", async () => {
        const listed = '[{ "identifier": { "id": "Saemeon.command-layer" } }]'
        for (const [made, sent] of [
            [launcher({ list: listed, folders: [] }), 1], [launcher({ list: "not json" }), 1], [launcher({ list: null }), 1],
            [launcher({ list: '[{ "identifier": { "id": "other.one" } }, null]', folders: ["other.one-1", "saemeon.command-layers-1"] }), 0],
        ]) {
            await made.kernel.executeCommand("vscodebridge.quickOpen", { query: "a" })
            assert.equal(made.opened.length, sent)
            assert.equal(made.host.alerts.length, 1 - sent)
        }
    })
})
